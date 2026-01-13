<?php
// functions/messages/mark-as-read.php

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

if (!isset($data['conversation_id'])) {
    echo json_encode(['success' => false, 'error' => 'Conversation ID required']);
    exit;
}

$userId = $_SESSION['user_id'];
$userRole = $_SESSION['user_role'];
$conversationId = $data['conversation_id'];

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
    
    // Mark as read
    $senderTypeToMarkRead = ($userRole === 'landlord') ? 'tenant' : 'landlord';
    
    $updateSql = "UPDATE messages 
                  SET is_read = 1 
                  WHERE conversation_id = ? 
                  AND sender_type = ? 
                  AND is_read = 0";
    $updateStmt = $conn->prepare($updateSql);
    $updateStmt->bind_param("ss", $conversationId, $senderTypeToMarkRead);
    
    if ($updateStmt->execute()) {
        $affectedRows = $updateStmt->affected_rows;
        $updateStmt->close();
        $conn->close();
        
        echo json_encode(['success' => true, 'marked_read' => $affectedRows]);
    } else {
        throw new Exception('Failed to mark as read');
    }
    
} catch (Exception $e) {
    echo json_encode(['success' => false, 'error' => $e->getMessage()]);
}