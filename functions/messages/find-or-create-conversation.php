<?php
// functions/messages/find-or-create-conversation.php

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

header('Content-Type: application/json');
require_once __DIR__ . '/../config.php';

// Check if user is logged in
if (!isset($_SESSION['user_id']) || !isset($_SESSION['user_role'])) {
    echo json_encode(['success' => false, 'error' => 'Unauthorized']);
    exit;
}

// Get POST data
$data = json_decode(file_get_contents('php://input'), true);

$userId = $_SESSION['user_id'];
$userRole = $_SESSION['user_role'];

// Validate based on user role
if ($userRole === 'tenant') {
    if (!isset($data['landlord_id']) || !isset($data['property_id'])) {
        echo json_encode(['success' => false, 'error' => 'Missing landlord_id or property_id']);
        exit;
    }
    $tenantId = $userId;
    $landlordId = (int)$data['landlord_id'];
    $propertyId = (int)$data['property_id'];
    
} elseif ($userRole === 'landlord') {
    if (!isset($data['tenant_id']) || !isset($data['property_id'])) {
        echo json_encode(['success' => false, 'error' => 'Missing tenant_id or property_id']);
        exit;
    }
    $landlordId = $userId;
    $tenantId = (int)$data['tenant_id'];
    $propertyId = (int)$data['property_id'];
    
} else {
    echo json_encode(['success' => false, 'error' => 'Invalid user role']);
    exit;
}

try {
    $conn = getDBConnection();
    
    if (!$conn) {
        throw new Exception('Database connection failed');
    }
    
    // Check if conversation already exists
    $checkSql = "SELECT conversation_id FROM conversations 
                 WHERE tenant_id = ? AND landlord_id = ? AND property_id = ?";
    $checkStmt = $conn->prepare($checkSql);
    $checkStmt->bind_param("iii", $tenantId, $landlordId, $propertyId);
    $checkStmt->execute();
    $checkResult = $checkStmt->get_result();
    
    if ($checkResult->num_rows > 0) {
        $row = $checkResult->fetch_assoc();
        $conversationId = $row['conversation_id'];
        $checkStmt->close();
        $conn->close();
        
        echo json_encode([
            'success' => true,
            'conversation_id' => $conversationId,
            'is_new' => false
        ]);
        exit;
    }
    $checkStmt->close();
    
    // Create new conversation
    $conversationId = 'conv_' . $tenantId . '_' . $landlordId . '_' . $propertyId . '_' . time();
    
    $insertSql = "INSERT INTO conversations (conversation_id, tenant_id, landlord_id, property_id) 
                  VALUES (?, ?, ?, ?)";
    $insertStmt = $conn->prepare($insertSql);
    $insertStmt->bind_param("siii", $conversationId, $tenantId, $landlordId, $propertyId);
    
    if ($insertStmt->execute()) {
        // Send automatic welcome message only if tenant initiated
        if ($userRole === 'tenant') {
            $welcomeMessage = "Hi! I'm interested in your property. Can you provide more information?";
            $msgSql = "INSERT INTO messages (conversation_id, sender_id, sender_type, message) 
                       VALUES (?, ?, 'tenant', ?)";
            $msgStmt = $conn->prepare($msgSql);
            $msgStmt->bind_param("sis", $conversationId, $tenantId, $welcomeMessage);
            $msgStmt->execute();
            $msgStmt->close();
        }
        
        $insertStmt->close();
        $conn->close();
        
        echo json_encode([
            'success' => true,
            'conversation_id' => $conversationId,
            'is_new' => true
        ]);
    } else {
        throw new Exception('Failed to create conversation: ' . $insertStmt->error);
    }
    
} catch (Exception $e) {
    echo json_encode([
        'success' => false,
        'error' => 'Failed to create conversation: ' . $e->getMessage()
    ]);
}