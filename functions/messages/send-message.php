<?php
// functions/messages/send-message.php

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

header('Content-Type: application/json');
require_once __DIR__ . '/../config.php';

if (!isset($_SESSION['user_id']) || !isset($_SESSION['user_role'])) {
    echo json_encode(['success' => false, 'error' => 'Unauthorized']);
    exit;
}

$data = json_decode(file_get_contents('php://input'), true);

if (!isset($data['conversation_id']) || !isset($data['message'])) {
    echo json_encode(['success' => false, 'error' => 'Missing fields']);
    exit;
}

$userId = $_SESSION['user_id'];
$userRole = $_SESSION['user_role'];
$conversationId = $data['conversation_id'];
$message = trim($data['message']);

if (empty($message)) {
    echo json_encode(['success' => false, 'error' => 'Message cannot be empty']);
    exit;
}

try {
    $conn = getDBConnection();
    
    if (!$conn) {
        throw new Exception('Database connection failed');
    }
    
    // Verify access
    $checkSql = "SELECT conversation_id FROM conversations 
                 WHERE conversation_id = ? AND (landlord_id = ? OR tenant_id = ?)";
    $checkStmt = $conn->prepare($checkSql);
    $checkStmt->bind_param("sii", $conversationId, $userId, $userId);
    $checkStmt->execute();
    $checkResult = $checkStmt->get_result();
    
    if ($checkResult->num_rows === 0) {
        echo json_encode(['success' => false, 'error' => 'Unauthorized']);
        $checkStmt->close();
        $conn->close();
        exit;
    }
    $checkStmt->close();
    
    // Insert message
    $senderType = $userRole;
    $insertSql = "INSERT INTO messages (conversation_id, sender_id, sender_type, message) 
                  VALUES (?, ?, ?, ?)";
    $insertStmt = $conn->prepare($insertSql);
    $insertStmt->bind_param("siss", $conversationId, $userId, $senderType, $message);
    
    if ($insertStmt->execute()) {
        $messageId = $insertStmt->insert_id;
        
        // Update conversation timestamp
        $updateSql = "UPDATE conversations SET updated_at = CURRENT_TIMESTAMP 
                      WHERE conversation_id = ?";
        $updateStmt = $conn->prepare($updateSql);
        $updateStmt->bind_param("s", $conversationId);
        $updateStmt->execute();
        $updateStmt->close();
        
        $insertStmt->close();
        $conn->close();
        
        echo json_encode(['success' => true, 'message_id' => $messageId]);
    } else {
        throw new Exception('Failed to send message');
    }
    
} catch (Exception $e) {
    echo json_encode(['success' => false, 'error' => $e->getMessage()]);
}