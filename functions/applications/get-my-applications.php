<?php
session_start();
header('Content-Type: application/json');

require_once '../config.php';

// Check if tenant
if (!isset($_SESSION['user_id']) || $_SESSION['user_role'] !== 'tenant') {
    echo json_encode(['success' => false, 'error' => 'Unauthorized']);
    exit;
}

$tenantId = $_SESSION['user_id'];

try {
    $conn = getDBConnection();
    
    $sql = "SELECT 
                a.*,
                p.title as property_title,
                p.address as property_address,
                p.rent as property_rent,
                CONCAT(u.first_name, ' ', u.last_name) as landlord_name
            FROM rental_applications a
            LEFT JOIN properties p ON a.property_id = p.id
            LEFT JOIN users u ON a.landlord_id = u.id
            WHERE a.tenant_id = ?
            ORDER BY a.applied_at DESC";
    
    $stmt = $conn->prepare($sql);
    $stmt->bind_param("i", $tenantId);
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