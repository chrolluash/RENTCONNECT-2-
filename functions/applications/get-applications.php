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

try {
    $conn = getDBConnection();
    
    $sql = "SELECT 
                a.*,
                p.title as property_title,
                p.address as property_address,
                p.rent as property_rent,
                CONCAT(u.first_name, ' ', u.last_name) as tenant_name
            FROM rental_applications a
            LEFT JOIN properties p ON a.property_id = p.id
            LEFT JOIN users u ON a.tenant_id = u.id
            WHERE a.landlord_id = ?
            ORDER BY 
                CASE a.status
                    WHEN 'pending' THEN 1
                    WHEN 'approved' THEN 2
                    WHEN 'rejected' THEN 3
                END,
                a.applied_at DESC";
    
    $stmt = $conn->prepare($sql);
    $stmt->bind_param("i", $landlordId);
    $stmt->execute();
    $result = $stmt->get_result();
    
    $applications = [];
    while ($row = $result->fetch_assoc()) {
        $applications[] = $row;
    }
    
    $stmt->close();
    $conn->close();
    
    echo json_encode(['success' => true, 'applications' => $applications]);
    
} catch (Exception $e) {
    echo json_encode(['success' => false, 'error' => $e->getMessage()]);
}
?>