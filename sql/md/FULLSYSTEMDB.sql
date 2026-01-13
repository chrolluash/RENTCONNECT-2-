-- Table for users
CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    contact_number VARCHAR(20) NOT NULL,
    role ENUM('tenant', 'landlord') NOT NULL,
    password VARCHAR(255) DEFAULT NULL,
    last_login TIMESTAMP NULL DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_email (email),
    INDEX idx_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table for properties
CREATE TABLE IF NOT EXISTS properties (
    id INT AUTO_INCREMENT PRIMARY KEY,
    landlord_id INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    type ENUM('apartment', 'compound', 'house') NOT NULL,
    rent DECIMAL(10, 2) NOT NULL,
    bedrooms INT NOT NULL,
    bathrooms INT NOT NULL,
    area DECIMAL(10, 2) NOT NULL,
    address VARCHAR(500) NOT NULL,
    latitude DECIMAL(10, 8) DEFAULT NULL,
    longitude DECIMAL(11, 8) DEFAULT NULL,
    description TEXT NOT NULL,
    status ENUM('available', 'rented', 'unavailable') DEFAULT 'available',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (landlord_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Table for property photos
CREATE TABLE IF NOT EXISTS property_photos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    property_id INT NOT NULL,
    photo_path VARCHAR(255) NOT NULL,
    photo_order INT DEFAULT 0,
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Create rental_applications table
CREATE TABLE rental_applications (
    id INT(11) NOT NULL AUTO_INCREMENT,
    tenant_id INT(11) NOT NULL,
    landlord_id INT(11) NOT NULL,
    property_id INT(11) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    current_address TEXT NULL,
    employment_status ENUM('employed', 'self-employed', 'student', 'retired', 'unemployed') NOT NULL,
    employer_name VARCHAR(255) NULL,
    occupation VARCHAR(255) NULL,
    monthly_income DECIMAL(10,2) NULL,
    reference_name VARCHAR(255) NULL,
    reference_phone VARCHAR(50) NULL,
    reference_relationship VARCHAR(100) NULL,
    move_in_date DATE NULL,
    message TEXT NULL,
    id_document_path VARCHAR(500) NULL,
    status ENUM('pending', 'approved', 'rejected') NULL DEFAULT 'pending',
    applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reviewed_at TIMESTAMP NULL,
    landlord_notes TEXT NULL,
    PRIMARY KEY (id),
    KEY tenant_id (tenant_id),
    KEY landlord_id (landlord_id),
    KEY property_id (property_id),
    KEY status (status)
);

-- Create conversations table
CREATE TABLE conversations (
    conversation_id VARCHAR(50) NOT NULL,
    tenant_id INT(11) NOT NULL,
    landlord_id INT(11) NOT NULL,
    property_id INT(11) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (conversation_id),
    KEY tenant_id (tenant_id),
    KEY landlord_id (landlord_id),
    KEY property_id (property_id),
    KEY updated_at (updated_at)
);

-- Create messages table
CREATE TABLE messages (
    message_id INT(11) NOT NULL AUTO_INCREMENT,
    conversation_id VARCHAR(50) NOT NULL,
    sender_id INT(11) NOT NULL,
    sender_type ENUM('tenant', 'landlord') NOT NULL,
    message TEXT NULL,
    attachment_path VARCHAR(500) NULL,
    attachment_name VARCHAR(255) NULL,
    attachment_type VARCHAR(50) NULL,
    attachment_size INT(11) NULL,
    is_read TINYINT(1) NULL DEFAULT 0,
    sent_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (message_id),
    KEY conversation_id (conversation_id),
    KEY sender_id (sender_id),
    KEY is_read (is_read),
    KEY sent_at (sent_at)
);


    