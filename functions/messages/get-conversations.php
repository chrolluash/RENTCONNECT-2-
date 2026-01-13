<?php
// functions/messages/get-conversations.php
session_start();
header('Content-Type: application/json');

require_once '../config.php';

// Check if user is logged in
if (!isset($_SESSION['user_id']) || !isset($_SESSION['user_role'])) {
    echo json_encode(['success' => false, 'error' => 'Unauthorized']);
    exit;
}

$userId = $_SESSION['user_id'];
$userRole = $_SESSION['user_role'];

try {
    $conn = getDBConnection();
    
    if ($userRole === 'landlord') {
        // Landlord: Get conversations with tenants
        $sql = "SELECT 
                    c.conversation_id,
                    c.tenant_id,
                    c.landlord_id,
                    c.property_id,
                    c.updated_at,
                    CONCAT(u.first_name, ' ', u.last_name) as tenant_name,
                    u.email as tenant_email,
                    u.contact_number as tenant_contact,
                    p.title as property_title,
                    p.address as property_address,
                    (SELECT message 
                     FROM messages 
                     WHERE conversation_id = c.conversation_id 
                     ORDER BY sent_at DESC 
                     LIMIT 1) as last_message,
                    (SELECT attachment_name 
                     FROM messages 
                     WHERE conversation_id = c.conversation_id 
                     AND attachment_name IS NOT NULL
                     ORDER BY sent_at DESC 
                     LIMIT 1) as last_attachment_name,
                    (SELECT attachment_type 
                     FROM messages 
                     WHERE conversation_id = c.conversation_id 
                     AND attachment_type IS NOT NULL
                     ORDER BY sent_at DESC 
                     LIMIT 1) as last_attachment_type,
                    (SELECT sent_at 
                     FROM messages 
                     WHERE conversation_id = c.conversation_id 
                     ORDER BY sent_at DESC 
                     LIMIT 1) as last_message_time,
                    (SELECT COUNT(*) 
                     FROM messages 
                     WHERE conversation_id = c.conversation_id 
                     AND sender_type = 'tenant' 
                     AND is_read = 0) as unread_count
                FROM conversations c
                LEFT JOIN users u ON c.tenant_id = u.id
                LEFT JOIN properties p ON c.property_id = p.id
                WHERE c.landlord_id = ?
                ORDER BY c.updated_at DESC";
        
        $stmt = $conn->prepare($sql);
        $stmt->bind_param("i", $userId);
        $stmt->execute();
        $result = $stmt->get_result();
        
        $conversations = [];
        while ($row = $result->fetch_assoc()) {
            // Build last message preview
            $lastMessage = '';
            if (!empty($row['last_message'])) {
                // If there's text, show it
                $lastMessage = $row['last_message'];
            } else if (!empty($row['last_attachment_name'])) {
                // If there's an attachment but no text, show attachment name
                $icon = $row['last_attachment_type'] === 'image' ? '📷' : '📎';
                $lastMessage = $icon . ' ' . $row['last_attachment_name'];
            } else {
                $lastMessage = 'No messages yet';
            }
            
            $conversations[] = [
                'conversation_id' => $row['conversation_id'],
                'tenant_id' => $row['tenant_id'],
                'landlord_id' => $row['landlord_id'],
                'property_id' => $row['property_id'],
                'tenant_name' => $row['tenant_name'] ?? 'Unknown Tenant',
                'tenant_email' => $row['tenant_email'] ?? '',
                'tenant_contact' => $row['tenant_contact'] ?? '',
                'property_title' => $row['property_title'] ?? 'Unknown Property',
                'property_address' => $row['property_address'] ?? '',
                'last_message' => $lastMessage,
                'last_message_time' => $row['last_message_time'],
                'unread_count' => (int)$row['unread_count']
            ];
        }
        
    } else {
        // Tenant: Get conversations with landlords
        $sql = "SELECT 
                    c.conversation_id,
                    c.tenant_id,
                    c.landlord_id,
                    c.property_id,
                    c.updated_at,
                    CONCAT(u.first_name, ' ', u.last_name) as landlord_name,
                    u.email as landlord_email,
                    u.contact_number as landlord_contact,
                    p.title as property_title,
                    p.address as property_address,
                    (SELECT message 
                     FROM messages 
                     WHERE conversation_id = c.conversation_id 
                     ORDER BY sent_at DESC 
                     LIMIT 1) as last_message,
                    (SELECT attachment_name 
                     FROM messages 
                     WHERE conversation_id = c.conversation_id 
                     AND attachment_name IS NOT NULL
                     ORDER BY sent_at DESC 
                     LIMIT 1) as last_attachment_name,
                    (SELECT attachment_type 
                     FROM messages 
                     WHERE conversation_id = c.conversation_id 
                     AND attachment_type IS NOT NULL
                     ORDER BY sent_at DESC 
                     LIMIT 1) as last_attachment_type,
                    (SELECT sent_at 
                     FROM messages 
                     WHERE conversation_id = c.conversation_id 
                     ORDER BY sent_at DESC 
                     LIMIT 1) as last_message_time,
                    (SELECT COUNT(*) 
                     FROM messages 
                     WHERE conversation_id = c.conversation_id 
                     AND sender_type = 'landlord' 
                     AND is_read = 0) as unread_count
                FROM conversations c
                LEFT JOIN users u ON c.landlord_id = u.id
                LEFT JOIN properties p ON c.property_id = p.id
                WHERE c.tenant_id = ?
                ORDER BY c.updated_at DESC";
        
        $stmt = $conn->prepare($sql);
        $stmt->bind_param("i", $userId);
        $stmt->execute();
        $result = $stmt->get_result();
        
        $conversations = [];
        while ($row = $result->fetch_assoc()) {
            // Build last message preview
            $lastMessage = '';
            if (!empty($row['last_message'])) {
                // If there's text, show it
                $lastMessage = $row['last_message'];
            } else if (!empty($row['last_attachment_name'])) {
                // If there's an attachment but no text, show attachment name
                $icon = $row['last_attachment_type'] === 'image' ? '📷' : '📎';
                $lastMessage = $icon . ' ' . $row['last_attachment_name'];
            } else {
                $lastMessage = 'No messages yet';
            }
            
            $conversations[] = [
                'conversation_id' => $row['conversation_id'],
                'tenant_id' => $row['tenant_id'],
                'landlord_id' => $row['landlord_id'],
                'property_id' => $row['property_id'],
                'landlord_name' => $row['landlord_name'] ?? 'Property Owner',
                'landlord_email' => $row['landlord_email'] ?? '',
                'landlord_contact' => $row['landlord_contact'] ?? '',
                'property_title' => $row['property_title'] ?? 'Unknown Property',
                'property_address' => $row['property_address'] ?? '',
                'last_message' => $lastMessage,
                'last_message_time' => $row['last_message_time'],
                'unread_count' => (int)$row['unread_count']
            ];
        }
    }
    
    $stmt->close();
    $conn->close();
    
    echo json_encode([
        'success' => true,
        'conversations' => $conversations
    ]);
    
} catch (Exception $e) {
    echo json_encode([
        'success' => false,
        'error' => 'Failed to load conversations: ' . $e->getMessage()
    ]);
}
?>