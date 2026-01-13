<?php
// functions/messages/get-conversation-media.php
session_start();
header('Content-Type: application/json');

require_once '../config.php';

// Check if user is logged in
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
    
    // Verify user has access to this conversation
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
    
    // Get all media from this conversation
    $sql = "SELECT 
                m.message_id,
                m.attachment_path,
                m.attachment_name,
                m.attachment_type,
                m.attachment_size,
                m.sent_at,
                m.sender_id,
                m.sender_type,
                CONCAT(u.first_name, ' ', u.last_name) as sender_name
            FROM messages m
            LEFT JOIN users u ON m.sender_id = u.id
            WHERE m.conversation_id = ?
            AND m.attachment_path IS NOT NULL
            ORDER BY m.sent_at DESC";
    
    $stmt = $conn->prepare($sql);
    $stmt->bind_param("s", $conversationId);
    $stmt->execute();
    $result = $stmt->get_result();
    
    $media = [
        'photos' => [],
        'documents' => [],
        'all' => []
    ];
    
    while ($row = $result->fetch_assoc()) {
        $item = [
            'message_id' => $row['message_id'],
            'attachment_path' => $row['attachment_path'],
            'attachment_name' => $row['attachment_name'],
            'attachment_type' => $row['attachment_type'],
            'attachment_size' => $row['attachment_size'],
            'sent_at' => $row['sent_at'],
            'sender_id' => $row['sender_id'],
            'sender_type' => $row['sender_type'],
            'sender_name' => $row['sender_name']
        ];
        
        // Categorize by type
        if ($row['attachment_type'] === 'image') {
            $media['photos'][] = $item;
        } else {
            $media['documents'][] = $item;
        }
        
        $media['all'][] = $item;
    }
    
    $stmt->close();
    $conn->close();
    
    echo json_encode([
        'success' => true,
        'media' => $media,
        'counts' => [
            'photos' => count($media['photos']),
            'documents' => count($media['documents']),
            'total' => count($media['all'])
        ]
    ]);
    
} catch (Exception $e) {
    echo json_encode(['success' => false, 'error' => $e->getMessage()]);
}
?>