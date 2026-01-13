<?php
session_start();
header('Content-Type: application/json');

require_once '../config.php';

// Check if landlord
if (!isset($_SESSION['user_id']) || $_SESSION['user_role'] !== 'landlord') {
    echo json_encode(['success' => false, 'error' => 'Unauthorized']);
    exit;
}

$landlordId = $_SESSION['user_id'];

// Get JSON input
$input = json_decode(file_get_contents('php://input'), true);
$applicationId = intval($input['application_id'] ?? 0);
$status = $input['status'] ?? ''; // 'approved' or 'rejected'
$landlordNotes = trim($input['landlord_notes'] ?? '');

// Validate
if (!$applicationId || !in_array($status, ['approved', 'rejected'])) {
    echo json_encode(['success' => false, 'error' => 'Invalid data']);
    exit;
}

try {
    $conn = getDBConnection();
    
    // Verify this application belongs to this landlord
    $checkSql = "SELECT id FROM rental_applications WHERE id = ? AND landlord_id = ?";
    $checkStmt = $conn->prepare($checkSql);
    $checkStmt->bind_param("ii", $applicationId, $landlordId);
    $checkStmt->execute();
    $checkResult = $checkStmt->get_result();
    
    if ($checkResult->num_rows === 0) {
        echo json_encode(['success' => false, 'error' => 'Application not found']);
        $checkStmt->close();
        exit;
    }
    $checkStmt->close();
    
    // Update application status
    $sql = "UPDATE rental_applications 
            SET status = ?, 
                landlord_notes = ?, 
                reviewed_at = CURRENT_TIMESTAMP 
            WHERE id = ?";
    
    $stmt = $conn->prepare($sql);
    $stmt->bind_param("ssi", $status, $landlordNotes, $applicationId);
    
    if ($stmt->execute()) {
        echo json_encode([
            'success' => true,
            'message' => 'Application ' . $status . ' successfully'
        ]);
    } else {
        throw new Exception('Failed to update application');
    }
    
    $stmt->close();
    $conn->close();
    
} catch (Exception $e) {
    echo json_encode(['success' => false, 'error' => $e->getMessage()]);
}
?>