<?php
// functions/messages/get-messages.php

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

header('Content-Type: application/json');
require_once __DIR__ . '/../config.php';

if (!isset($_SESSION['user_id']) || !isset($_SESSION['user_role'])) {
    echo json_encode(['success' => false, 'error' => 'Unauthorized']);
    exit;
}

if (!isset($_GET['conversation_id'])) {
    echo json_encode(['success' => false, 'error' => 'Conversation ID required']);
    exit;
}

$userId = $_SESSION['user_id'];
$conversationId = $_GET['conversation_id'];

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
    
    // Get messages with attachment info
    $sql = "SELECT 
                m.message_id,
                m.conversation_id,
                m.sender_id,
                m.sender_type,
                m.message,
                m.attachment_path,
                m.attachment_name,
                m.attachment_type,
                m.attachment_size,
                m.is_read,
                m.sent_at,
                CONCAT(u.first_name, ' ', u.last_name) as sender_name
            FROM messages m
            LEFT JOIN users u ON m.sender_id = u.id
            WHERE m.conversation_id = ?
            ORDER BY m.sent_at ASC";
    
    $stmt = $conn->prepare($sql);
    $stmt->bind_param("s", $conversationId);
    $stmt->execute();
    $result = $stmt->get_result();
    
    $messages = [];
    while ($row = $result->fetch_assoc()) {
        $messages[] = [
            'message_id' => $row['message_id'],
            'conversation_id' => $row['conversation_id'],
            'sender_id' => $row['sender_id'],
            'sender_type' => $row['sender_type'],
            'sender_name' => $row['sender_name'] ?? 'Unknown',
            'message' => $row['message'],
            'attachment_path' => $row['attachment_path'],
            'attachment_name' => $row['attachment_name'],
            'attachment_type' => $row['attachment_type'],
            'attachment_size' => $row['attachment_size'],
            'is_read' => (bool)$row['is_read'],
            'sent_at' => $row['sent_at']
        ];
    }
    
    $stmt->close();
    $conn->close();
    
    echo json_encode(['success' => true, 'messages' => $messages]);
    
} catch (Exception $e) {
    echo json_encode(['success' => false, 'error' => $e->getMessage()]);
}
?>