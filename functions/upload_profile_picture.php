<?php
// functions/messages/upload-attachment.php
session_start();

header('Content-Type: application/json');

// Check if user is logged in
if (!isset($_SESSION['user_id'])) {
    echo json_encode(['success' => false, 'message' => 'Not authenticated']);
    exit;
}

// Check if file was uploaded
if (!isset($_FILES['attachment']) || $_FILES['attachment']['error'] !== UPLOAD_ERR_OK) {
    echo json_encode(['success' => false, 'message' => 'No file uploaded or upload error']);
    exit;
}

$file = $_FILES['attachment'];
$userId = $_SESSION['user_id'];
$conversationId = $_POST['conversation_id'] ?? null;

if (!$conversationId) {
    echo json_encode(['success' => false, 'message' => 'Conversation ID required']);
    exit;
}

// Validate file size (10MB max)
$maxSize = 10 * 1024 * 1024; // 10MB
if ($file['size'] > $maxSize) {
    echo json_encode(['success' => false, 'message' => 'File too large. Maximum size is 10MB']);
    exit;
}

// Allowed file types
$allowedTypes = [
    // Images
    'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp',
    // Documents
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain',
    // Archives
    'application/zip',
    'application/x-rar-compressed',
    'application/x-7z-compressed'
];

$mimeType = mime_content_type($file['tmp_name']);
if (!in_array($mimeType, $allowedTypes)) {
    echo json_encode(['success' => false, 'message' => 'File type not allowed']);
    exit;
}

// Create upload directory if it doesn't exist
// Use absolute path based on document root
$projectRoot = $_SERVER['DOCUMENT_ROOT'] . '/RENTCONNECT(2)';
$uploadDir = $projectRoot . '/uploads/messages/' . date('Y/m/');

// Debug logging
error_log("Project Root: " . $projectRoot);
error_log("Upload Dir: " . $uploadDir);
error_log("Upload Dir Exists: " . (file_exists($uploadDir) ? 'YES' : 'NO'));

if (!file_exists($uploadDir)) {
    if (!mkdir($uploadDir, 0777, true)) {
        echo json_encode(['success' => false, 'message' => 'Failed to create upload directory: ' . $uploadDir]);
        exit;
    }
    chmod($uploadDir, 0777); // Ensure writable
}

// Generate unique filename
$fileExtension = pathinfo($file['name'], PATHINFO_EXTENSION);
$fileName = uniqid() . '_' . time() . '.' . $fileExtension;
$filePath = $uploadDir . $fileName;

error_log("Temp file: " . $file['tmp_name']);
error_log("Destination: " . $filePath);
error_log("Temp file exists: " . (file_exists($file['tmp_name']) ? 'YES' : 'NO'));

// Move uploaded file
if (!move_uploaded_file($file['tmp_name'], $filePath)) {
    $error = error_get_last();
    error_log("Move failed: " . print_r($error, true));
    echo json_encode([
        'success' => false, 
        'message' => 'Failed to save file',
        'debug' => [
            'upload_dir' => $uploadDir,
            'file_path' => $filePath,
            'tmp_name' => $file['tmp_name'],
            'tmp_exists' => file_exists($file['tmp_name']),
            'dir_writable' => is_writable($uploadDir),
            'error' => $error
        ]
    ]);
    exit;
}

error_log("File uploaded successfully to: " . $filePath);

// Store relative path for database (for web access)
$relativeFilePath = 'RENTCONNECT(2)/uploads/messages/' . date('Y/m/') . $fileName;

// Determine file type category
$fileTypeCategory = 'file';
if (strpos($mimeType, 'image/') === 0) {
    $fileTypeCategory = 'image';
} elseif ($mimeType === 'application/pdf') {
    $fileTypeCategory = 'pdf';
} elseif (in_array($mimeType, ['application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])) {
    $fileTypeCategory = 'document';
} elseif (in_array($mimeType, ['application/zip', 'application/x-rar-compressed', 'application/x-7z-compressed'])) {
    $fileTypeCategory = 'archive';
}

// Connect to database
require_once '../config.php';

try {
    $conn = new PDO("mysql:host=" . DB_HOST . ";dbname=" . DB_NAME, DB_USER, DB_PASS);
    $conn->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    
    // Get sender info - FIXED: Use first_name and last_name instead of name
    $stmt = $conn->prepare("SELECT first_name, last_name, role FROM users WHERE id = ?");
    $stmt->execute([$userId]);
    $user = $stmt->fetch(PDO::FETCH_ASSOC);
    
    if (!$user) {
        throw new Exception('User not found');
    }
    
    // Combine first_name and last_name for sender_name
    $senderName = trim($user['first_name'] . ' ' . $user['last_name']);
    
    // Insert message with attachment
    $stmt = $conn->prepare("
        INSERT INTO messages 
        (conversation_id, sender_id, sender_type, message, attachment_path, attachment_name, attachment_type, attachment_size, sent_at) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())
    ");
    
    $message = $_POST['message'] ?? ''; // Optional text message with attachment
    
    $stmt->execute([
        $conversationId,
        $userId,
        $user['role'],
        $message,
        $relativeFilePath,
        $file['name'],
        $fileTypeCategory,
        $file['size']
    ]);
    
    $messageId = $conn->lastInsertId();
    
    // Update conversation last message time (using conversation_id not id)
    $stmt = $conn->prepare("UPDATE conversations SET updated_at = NOW() WHERE conversation_id = ?");
    $stmt->execute([$conversationId]);
    
    // Get the complete message data
    $stmt = $conn->prepare("
        SELECT m.*, 
               CONCAT(u.first_name, ' ', u.last_name) as sender_name 
        FROM messages m
        JOIN users u ON m.sender_id = u.id
        WHERE m.message_id = ?
    ");
    $stmt->execute([$messageId]);
    $messageData = $stmt->fetch(PDO::FETCH_ASSOC);
    
    echo json_encode([
        'success' => true, 
        'message' => 'File uploaded successfully',
        'file_path' => $relativeFilePath,
        'file_name' => $file['name'],
        'file_type' => $fileTypeCategory,
        'file_size' => $file['size'],
        'message_id' => $messageId,
        'message_data' => $messageData
    ]);
    
} catch (PDOException $e) {
    // Delete uploaded file if database insert fails
    if (file_exists($filePath)) {
        unlink($filePath);
    }
    
    error_log("Upload error: " . $e->getMessage());
    echo json_encode(['success' => false, 'message' => 'Database error: ' . $e->getMessage()]);
} catch (Exception $e) {
    // Delete uploaded file if any error occurs
    if (file_exists($filePath)) {
        unlink($filePath);
    }
    
    error_log("Upload error: " . $e->getMessage());
    echo json_encode(['success' => false, 'message' => $e->getMessage()]);
}
?>