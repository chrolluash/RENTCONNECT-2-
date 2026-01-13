<?php
session_start();
header('Content-Type: application/json');

require_once '../config.php';

// Check if user is logged in as tenant
if (!isset($_SESSION['user_id']) || $_SESSION['user_role'] !== 'tenant') {
    echo json_encode(['success' => false, 'error' => 'Unauthorized']);
    exit;
}

$tenantId = $_SESSION['user_id'];

try {
    $conn = getDBConnection();
    
    // Get form data
    $propertyId = intval($_POST['property_id'] ?? 0);
    $fullName = trim($_POST['full_name'] ?? '');
    $email = trim($_POST['email'] ?? '');
    $phone = trim($_POST['phone'] ?? '');
    $currentAddress = trim($_POST['current_address'] ?? '');
    $employmentStatus = $_POST['employment_status'] ?? '';
    $employerName = trim($_POST['employer_name'] ?? '');
    $occupation = trim($_POST['occupation'] ?? '');
    $monthlyIncome = floatval($_POST['monthly_income'] ?? 0);
    $referenceName = trim($_POST['reference_name'] ?? '');
    $referencePhone = trim($_POST['reference_phone'] ?? '');
    $referenceRelationship = trim($_POST['reference_relationship'] ?? '');
    $moveInDate = $_POST['move_in_date'] ?? null;
    $message = trim($_POST['message'] ?? '');
    
    // Validate required fields
    if (!$propertyId || !$fullName || !$email || !$phone || !$employmentStatus) {
        echo json_encode(['success' => false, 'error' => 'Missing required fields']);
        exit;
    }
    
    // Get landlord_id from property
    $propSql = "SELECT landlord_id FROM properties WHERE id = ?";
    $propStmt = $conn->prepare($propSql);
    $propStmt->bind_param("i", $propertyId);
    $propStmt->execute();
    $propResult = $propStmt->get_result();
    
    if ($propResult->num_rows === 0) {
        echo json_encode(['success' => false, 'error' => 'Property not found']);
        exit;
    }
    
    $property = $propResult->fetch_assoc();
    $landlordId = $property['landlord_id'];
    $propStmt->close();
    
    // Check if already applied
    $checkSql = "SELECT id FROM rental_applications WHERE tenant_id = ? AND property_id = ? AND status = 'pending'";
    $checkStmt = $conn->prepare($checkSql);
    $checkStmt->bind_param("ii", $tenantId, $propertyId);
    $checkStmt->execute();
    $checkResult = $checkStmt->get_result();
    
    if ($checkResult->num_rows > 0) {
        echo json_encode(['success' => false, 'error' => 'You already have a pending application for this property']);
        $checkStmt->close();
        exit;
    }
    $checkStmt->close();
    
    // Handle ID document upload
    $idDocumentPath = null;
    if (isset($_FILES['id_document']) && $_FILES['id_document']['error'] === UPLOAD_ERR_OK) {
        $uploadDir = '../../uploads/applications/';
        if (!is_dir($uploadDir)) {
            mkdir($uploadDir, 0755, true);
        }
        
        $fileExt = strtolower(pathinfo($_FILES['id_document']['name'], PATHINFO_EXTENSION));
        $allowedExts = ['jpg', 'jpeg', 'png', 'pdf'];
        
        if (in_array($fileExt, $allowedExts) && $_FILES['id_document']['size'] <= 5 * 1024 * 1024) {
            $fileName = 'app_' . $tenantId . '_' . time() . '.' . $fileExt;
            $targetPath = $uploadDir . $fileName;
            
            if (move_uploaded_file($_FILES['id_document']['tmp_name'], $targetPath)) {
                $idDocumentPath = 'uploads/applications/' . $fileName;
            }
        }
    }
    
    // Insert application
    $sql = "INSERT INTO rental_applications (
                tenant_id, landlord_id, property_id, full_name, email, phone,
                current_address, employment_status, employer_name, occupation,
                monthly_income, reference_name, reference_phone, reference_relationship,
                move_in_date, message, id_document_path
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
    
    $stmt = $conn->prepare($sql);
    $stmt->bind_param(
        "iiisssssssdssssss",
        $tenantId, $landlordId, $propertyId, $fullName, $email, $phone,
        $currentAddress, $employmentStatus, $employerName, $occupation,
        $monthlyIncome, $referenceName, $referencePhone, $referenceRelationship,
        $moveInDate, $message, $idDocumentPath
    );
    
    if ($stmt->execute()) {
        $applicationId = $conn->insert_id;
        echo json_encode([
            'success' => true,
            'message' => 'Application submitted successfully!',
            'application_id' => $applicationId
        ]);
    } else {
        throw new Exception('Failed to submit application');
    }
    
    $stmt->close();
    $conn->close();
    
} catch (Exception $e) {
    echo json_encode(['success' => false, 'error' => $e->getMessage()]);
}
?>