<?php
// functions/config.php - Database Configuration

// Database credentials
define('DB_HOST', 'localhost');
define('DB_USER', 'root');
define('DB_PASS', '');
define('DB_NAME', 'rentconnect2');

// Optional: Set timezone
date_default_timezone_set('Asia/Manila');

// Error reporting - disable in production
error_reporting(E_ALL);
ini_set('display_errors', 0);
ini_set('log_errors', 1);
ini_set('error_log', __DIR__ . '/error.log');

// NOTE: Session settings removed - they should be set BEFORE session_start() in each file

/**
 * Get database connection
 * @return mysqli|false Returns mysqli connection object or false on failure
 */
function getDBConnection() {
    try {
        $conn = new mysqli(DB_HOST, DB_USER, DB_PASS, DB_NAME);
        
        // Check connection
        if ($conn->connect_error) {
            error_log("Database connection failed: " . $conn->connect_error);
            return false;
        }
        
        // Set charset to UTF-8
        if (!$conn->set_charset("utf8mb4")) {
            error_log("Error setting charset: " . $conn->error);
        }
        
        return $conn;
        
    } catch (Exception $e) {
        error_log("Database connection exception: " . $e->getMessage());
        return false;
    }
}

/**
 * Close database connection safely
 * @param mysqli $conn Database connection to close
 */
function closeDBConnection($conn) {
    if ($conn && $conn instanceof mysqli) {
        $conn->close();
    }
}

/**
 * Escape string for SQL queries (additional security helper)
 * @param mysqli $conn Database connection
 * @param string $str String to escape
 * @return string Escaped string
 */
function escapeString($conn, $str) {
    return $conn->real_escape_string($str);
}