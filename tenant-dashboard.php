<?php
// tenant-dashboard.php - Tenant Dashboard with Messaging
session_start();

// Check if user is logged in and is a tenant
if (!isset($_SESSION['user_id']) || $_SESSION['user_role'] !== 'tenant') {
    header("Location: index.php");
    exit;
}

// Get user info
$userName = $_SESSION['user_name'] ?? 'Tenant';
$userEmail = $_SESSION['user_email'] ?? '';
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Available Properties - RentConnect</title>
    <link rel="stylesheet" href="assets/styles/tenant-dashboard.css">
    <!-- Leaflet CSS -->
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
    <!-- Leaflet JS -->
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
</head>
<body>
    <!-- Top Navigation Bar -->
    <nav class="topnav">
        <div class="nav-left">
            <div class="logo">
                <div class="logo-icon">🏠</div>
                <span class="logo-text">RENTCONNECT</span>
            </div>
        </div>
        
        <div class="nav-center">
            <div class="search-bar">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="11" cy="11" r="8"></circle>
                    <path d="m21 21-4.35-4.35"></path>
                </svg>
                <input type="text" id="searchInput" placeholder="Search properties by location, type, or price...">
            </div>
        </div>
        
        <div class="nav-right">
            <!-- My Applications Icon -->   
<button class="nav-icon-btn" onclick="showMyApplications()" title="My Applications">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
            <polyline points="14 2 14 8 20 8"></polyline>
        </svg>
        <span class="notification-badge" id="applicationsBadge" style="display: none;">0</span>
    </button>
           <!-- Messages Icon with Badge -->
            <button class="nav-icon-btn" onclick="openMessagesPanel()" title="Messages">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                </svg>
                <span class="notification-badge" id="messageBadge" style="display: none;">0</span>
            </button>
            
            <div class="user-menu">
                <div class="user-avatar">
                    <span><?php echo strtoupper(substr($userName, 0, 1)); ?></span>
                </div>
                <div class="user-dropdown">
                    <div class="dropdown-header">
                        <h3><?php echo htmlspecialchars($userName); ?></h3>
                        <p><?php echo htmlspecialchars($userEmail); ?></p>
                    </div>
                    <div class="dropdown-menu">
                        <a href="#" class="dropdown-item">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                                <circle cx="12" cy="7" r="4"></circle>
                            </svg>
                            My Profile
                        </a>    
                        <div class="dropdown-divider"></div>
                        <a href="logout.php" class="dropdown-item logout">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                                <polyline points="16 17 21 12 16 7"></polyline>
                                <line x1="21" y1="12" x2="9" y2="12"></line>
                            </svg>
                            Logout
                        </a>
                    </div>
                </div>
            </div>
        </div>
    </nav>

    <!-- Main Content -->
    <main class="main-content">
        <div class="content-wrapper">
            <!-- Header Section -->
            <div class="page-header">
                <div>
                    <h1>Find Your Perfect Home</h1>
                    <p>Browse available properties and find your next place to call home</p>
                </div>
                <div class="filter-controls">
                    <button class="filter-btn" onclick="toggleFilters()">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
                        </svg>
                        Filters
                    </button>
                </div>
            </div>

            <!-- Filters Panel -->
            <div id="filtersPanel" class="filters-panel">
                <div class="filters-grid">
                    <div class="filter-group">
                        <label>Property Type</label>
                        <select id="filterType">
                            <option value="">All Types</option>
                            <option value="apartment">Apartment</option>
                            <option value="compound">Compound</option>
                            <option value="house">House</option>
                        </select>
                    </div>
                    <div class="filter-group">
                        <label>Min Price (₱)</label>
                        <input type="number" id="filterMinPrice" placeholder="e.g., 5000">
                    </div>
                    <div class="filter-group">
                        <label>Max Price (₱)</label>
                        <input type="number" id="filterMaxPrice" placeholder="e.g., 20000">
                    </div>
                    <div class="filter-group">
                        <label>Bedrooms</label>
                        <select id="filterBedrooms">
                            <option value="">Any</option>
                            <option value="1">1+</option>
                            <option value="2">2+</option>
                            <option value="3">3+</option>
                            <option value="4">4+</option>
                        </select>
                    </div>
                    <div class="filter-group">
                        <button class="btn-apply-filters" onclick="applyFilters()">Apply Filters</button>
                    </div>
                </div>
            </div>

            <!-- Properties Grid -->
            <div id="propertiesContainer" class="properties-container">
                <div class="loading-state">
                    <div class="spinner"></div>
                    <p>Loading properties...</p>
                </div>
            </div>

            <!-- Empty State -->
            <div id="emptyState" class="empty-state" style="display: none;">
                <div class="empty-icon">🏘️</div>
                <h3>No properties found</h3>
                <p>Try adjusting your filters or search criteria</p>
            </div>
        </div>
    </main>

    <!-- Property Details Modal -->
    <div id="propertyModal" class="property-modal">
        <div class="modal-content">
            <button class="modal-close" onclick="closePropertyModal()">&times;</button>
            
            <div class="modal-container">
                <!-- Gallery Section -->
                <div class="modal-gallery">
                    <div class="gallery-main">
                        <img id="modalMainImg" src="" alt="Property">
                        <div class="gallery-nav">
                            <button class="gallery-nav-btn prev" onclick="prevModalPhoto()">‹</button>
                            <button class="gallery-nav-btn next" onclick="nextModalPhoto()">›</button>
                        </div>
                        <div class="gallery-counter">
                            <span id="modalPhotoIndex">1</span> / <span id="modalPhotoTotal">1</span>
                        </div>
                    </div>
                    <div class="gallery-thumbnails" id="modalThumbnails"></div>
                </div>

                <!-- Details Section -->
                <div class="modal-details">
                    <div class="modal-header">
    <div>
        <h2 id="modalTitle">Property Title</h2>
        <span class="modal-type" id="modalType">Apartment</span>
    </div>
</div>
                    
                    <div class="modal-price" id="modalPrice">₱15,000/mo</div>
                    
                    <div class="modal-specs">
                        <div class="spec-item">
                            <span class="spec-icon">🛏️</span>
                            <span id="modalBeds">2</span> Bedroom<span id="modalBedsPlural">s</span>
                        </div>
                        <div class="spec-item">
                            <span class="spec-icon">🚿</span>
                            <span id="modalBaths">1</span> Bathroom<span id="modalBathsPlural">s</span>
                        </div>
                        <div class="spec-item">
                            <span class="spec-icon">📐</span>
                            <span id="modalArea">50</span> sqm
                        </div>
                    </div>
                    
                    <div class="modal-section">
                        <h3>📍 Location</h3>
                        <p id="modalAddress">Address will appear here</p>
                        <div id="modalMapContainer" class="modal-map"></div>
                    </div>
                    
                    <div class="modal-section">
                        <h3>Description</h3>
                        <p id="modalDescription">Property description will appear here</p>
                    </div>
                    
                    <div class="modal-section landlord-info-section">
                        <h3>Property Owner</h3>
                        <div id="modalLandlordInfo" class="landlord-info-box">
                            <p>Loading landlord information...</p>
                        </div>
                    </div>
                    
                    <div class="modal-actions">
                        <button class="btn-contact-landlord" onclick="openMessageFromProperty()">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                            </svg>
                            Contact Landlord
                        </button>
                        <button class="btn-apply" onclick="openApplicationModal()">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                                <polyline points="22 4 12 14.01 9 11.01"></polyline>
                            </svg>
                            Apply Now
                        </button>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <!-- Messages Panel -->
    <div id="messagesPanel" class="messages-panel">
        <div class="messages-container">
            <!-- Messages Header -->
            <div class="messages-header">
                <h2>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                    </svg>
                    Messages
                </h2>
                <button class="close-messages-btn" onclick="closeMessagesPanel()">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <line x1="18" y1="6" x2="6" y2="18"></line>
                        <line x1="6" y1="6" x2="18" y2="18"></line>
                    </svg>
                </button>
            </div>

            <div class="messages-content">
                <!-- Conversations List -->
                <div class="conversations-list" id="conversationsList">
                    <div class="conversations-search">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="11" cy="11" r="8"></circle>
                            <path d="m21 21-4.35-4.35"></path>
                        </svg>
                        <input type="text" id="conversationsSearch" placeholder="Search conversations...">
                    </div>
                    <div id="conversationsContainer" class="conversations-container">
                        <div class="loading-conversations">
                            <div class="spinner"></div>
                            <p>Loading conversations...</p>
                        </div>
                    </div>
                </div>

                <!-- Chat Area -->
                <div class="chat-area" id="chatArea">
                    <div class="chat-empty">
                        <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                        </svg>
                        <h3>Select a conversation</h3>
                        <p>Choose a conversation from the list to start messaging</p>
                    </div>
                </div>

                <!-- Active Chat -->
                <div class="active-chat" id="activeChat" style="display: none;">
                    <div class="chat-header">
                        <button class="back-to-list-btn" onclick="backToConversationsList()">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <polyline points="15 18 9 12 15 6"></polyline>
                            </svg>
                        </button>
                        <div class="chat-user-info">
                            <div class="chat-user-avatar" id="chatUserAvatar">L</div>
                            <div>
                                <h3 id="chatUserName">Landlord Name</h3>
                                <p id="chatPropertyInfo">Property Information</p>
                            </div>
                        </div>

                        <button class="media-storage-btn" onclick="openMediaStorage()">
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
        <circle cx="8.5" cy="8.5" r="1.5"></circle>
        <polyline points="21 15 16 10 5 21"></polyline>
    </svg>
    Media
</button>
</div>

                    <div class="chat-messages" id="chatMessages">
                        <!-- Messages will be loaded here -->
                    </div>

                    <!-- Attachment Preview Area -->
                    <div id="attachmentPreview" class="attachment-preview" style="display: none;">
                        <!-- Attachment preview will be shown here -->
                    </div>

                    <!-- Chat Input Area with Attachment Support -->
                    <div class="chat-input-area">
                        <!-- Hidden File Input -->
                        <input 
                            type="file" 
                            id="attachmentInput" 
                            accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip,.rar,.7z"
                            style="display: none;"
                            onchange="handleAttachmentSelect(event)"
                        >
                        
                        <!-- Attach Button -->
                        <button class="attach-file-btn" onclick="document.getElementById('attachmentInput').click()" title="Attach file">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path>
                            </svg>
                        </button>
                        
                        <!-- Message Input -->
                        <textarea 
                            id="messageInput" 
                            placeholder="Type your message..."
                            rows="1"
                            onkeydown="handleMessageKeydown(event)"
                        ></textarea>
                        
                        <!-- Send Button (checks for attachment) -->
                        <button class="send-message-btn" onclick="document.getElementById('attachmentInput').files.length > 0 ? sendAttachment() : sendMessage()">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <line x1="22" y1="2" x2="11" y2="13"></line>
                                <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                            </svg>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <!-- Media Storage Modal -->
<div id="mediaStorageModal" class="media-storage-modal">
    <div class="media-storage-content">
        <div class="media-storage-header">
            <h2>Shared Media & Files</h2>
            <button class="media-storage-close" onclick="closeMediaStorage()">×</button>
        </div>
        
        <div class="media-storage-tabs">
            <button class="media-tab active" data-tab="all" onclick="switchMediaTab('all')">
                All <span class="media-tab-badge" id="mediaCountAll">0</span>
            </button>
            <button class="media-tab" data-tab="photos" onclick="switchMediaTab('photos')">
                Photos <span class="media-tab-badge" id="mediaCountPhotos">0</span>
            </button>
            <button class="media-tab" data-tab="documents" onclick="switchMediaTab('documents')">
                Files <span class="media-tab-badge" id="mediaCountDocs">0</span>
            </button>
        </div>
        
        <div class="media-storage-body" id="mediaStorageBody">
            <div class="media-empty">
                <div class="media-empty-icon">📁</div>
                <p>No media yet</p>
            </div>
        </div>
    </div>
</div>  

<!-- Rental Application Modal -->
<div id="applicationModal" class="application-modal">
    <div class="application-modal-content">
        <div class="application-modal-header">
            <h2>Rental Application</h2>
            <button class="application-modal-close" onclick="closeApplicationModal()">×</button>
        </div>

        <form id="applicationForm" onsubmit="submitApplication(event)">
            <input type="hidden" id="appPropertyId" name="property_id">

            <div class="form-section">
                <h3>Personal Information</h3>
                
                <div class="form-row">
                    <div class="form-group">
                        <label>Full Name *</label>
                        <input type="text" name="full_name" required placeholder="Juan Dela Cruz">
                    </div>
                    <div class="form-group">
                        <label>Email *</label>
                        <input type="email" name="email" required placeholder="juan@email.com">
                    </div>
                </div>

                <div class="form-row">
                    <div class="form-group">
                        <label>Phone Number *</label>
                        <input type="tel" name="phone" required placeholder="+63 912 345 6789">
                    </div>
                    <div class="form-group">
                        <label>Current Address</label>
                        <input type="text" name="current_address" placeholder="Your current address">
                    </div>
                </div>
            </div>

            <div class="form-section">
                <h3>Employment Information</h3>
                
                <div class="form-row">
                    <div class="form-group">
                        <label>Employment Status *</label>
                        <select name="employment_status" required onchange="toggleEmploymentFields(this)">
                            <option value="">Select status</option>
                            <option value="employed">Employed</option>
                            <option value="self-employed">Self-Employed</option>
                            <option value="student">Student</option>
                            <option value="retired">Retired</option>
                            <option value="unemployed">Unemployed</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Monthly Income (₱)</label>
                        <input type="number" name="monthly_income" placeholder="25000" step="0.01">
                    </div>
                </div>

                <div class="form-row" id="employmentDetailsRow">
                    <div class="form-group">
                        <label>Employer/Company Name</label>
                        <input type="text" name="employer_name" placeholder="Company name">
                    </div>
                    <div class="form-group">
                        <label>Occupation/Position</label>
                        <input type="text" name="occupation" placeholder="Software Engineer">
                    </div>
                </div>
            </div>

            <div class="form-section">
                <h3>Character Reference</h3>
                
                <div class="form-row">
                    <div class="form-group">
                        <label>Reference Name</label>
                        <input type="text" name="reference_name" placeholder="Maria Santos">
                    </div>
                    <div class="form-group">
                        <label>Reference Phone</label>
                        <input type="tel" name="reference_phone" placeholder="+63 912 345 6789">
                    </div>
                </div>

                <div class="form-group">
                    <label>Relationship</label>
                    <input type="text" name="reference_relationship" placeholder="Friend, Colleague, etc.">
                </div>
            </div>

            <div class="form-section">
                <h3>Additional Information</h3>
                
                <div class="form-group">
                    <label>Preferred Move-in Date</label>
                    <input type="date" name="move_in_date">
                </div>

                <div class="form-group">
                    <label>Message to Landlord</label>
                    <textarea name="message" rows="4" placeholder="Tell the landlord about yourself and why you'd be a great tenant..."></textarea>
                </div>

                <div class="form-group">
                    <label>Valid ID (Optional - Max 5MB)</label>
                    <input type="file" name="id_document" accept="image/*,.pdf" onchange="validateIDUpload(this)">
                    <small>Accepted: JPG, PNG, PDF (Max 5MB)</small>
                </div>
            </div>

            <div class="form-actions">
                <button type="button" class="btn-secondary" onclick="closeApplicationModal()">Cancel</button>
                <button type="submit" class="btn-primary">Submit Application</button>
            </div>
        </form>
    </div>
</div>

<!-- My Applications Panel -->
<div id="myApplicationsPanel" class="my-applications-panel">
    <div class="my-applications-container">
        <!-- Header -->
        <div class="my-applications-header">
            <h2>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                    <polyline points="14 2 14 8 20 8"></polyline>
                </svg>
                My Applications
            </h2>
            <button class="close-applications-btn" onclick="closeMyApplications()">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
            </button>
        </div>

        <!-- Filters -->
        <div class="my-applications-filters">
            <select id="myAppStatusFilter" onchange="filterMyApplications()" class="filter-select">
                <option value="">All Status</option>
                <option value="pending">⏳ Pending</option>
                <option value="approved">✅ Approved</option>
                <option value="rejected">❌ Rejected</option>
            </select>
        </div>

        <!-- Applications List -->
        <div class="my-applications-list" id="myApplicationsList">
            <div class="loading-applications">
                <div class="spinner"></div>
                <p>Loading your applications...</p>
            </div>
        </div>

        <!-- Empty State -->
        <div class="empty-applications" id="emptyApplicationsState" style="display: none;">
            <div class="empty-icon">📋</div>
            <h3>No applications yet</h3>
            <p>When you apply for properties, they will appear here.</p>
        </div>
    </div>
</div>

<!-- Application Detail View Modal (for tenant) -->
<div id="myApplicationDetailModal" class="my-application-detail-modal">
    <div class="my-application-detail-content">
        <div class="my-application-detail-header">
            <h2>📋 Application Details</h2>
            <button class="my-application-detail-close" onclick="closeMyApplicationDetail()">×</button>
        </div>

        <div class="my-application-detail-body">
            <!-- Application Status Card -->
            <div class="status-card">
                <div class="status-card-header">
                    <span class="status-icon" id="detailStatusIcon">⏳</span>
                    <div>
                        <h3 id="detailStatusText">Pending Review</h3>
                        <p id="detailStatusSubtext">Your application is being reviewed</p>
                    </div>
                </div>
            </div>

            <!-- Property Info -->
            <div class="detail-section">
                <h3>🏠 Property Information</h3>
                <div class="detail-grid">
                    <div class="detail-item">
                        <span class="detail-label">Property:</span>
                        <span class="detail-value" id="myDetailPropertyTitle">-</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">Address:</span>
                        <span class="detail-value" id="myDetailPropertyAddress">-</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">Monthly Rent:</span>
                        <span class="detail-value" id="myDetailPropertyRent">-</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">Landlord:</span>
                        <span class="detail-value" id="myDetailLandlordName">-</span>
                    </div>
                </div>
            </div>

            <!-- Application Info -->
            <div class="detail-section">
                <h3>📝 Your Application</h3>
                <div class="detail-grid">
                    <div class="detail-item">
                        <span class="detail-label">Applied Date:</span>
                        <span class="detail-value" id="myDetailAppliedDate">-</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">Employment Status:</span>
                        <span class="detail-value" id="myDetailEmployment">-</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">Monthly Income:</span>
                        <span class="detail-value" id="myDetailIncome">-</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">Preferred Move-in:</span>
                        <span class="detail-value" id="myDetailMoveIn">-</span>
                    </div>
                    <div class="detail-item full-width" id="myDetailMessageSection">
                        <span class="detail-label">Your Message:</span>
                        <p class="detail-message" id="myDetailMessage">-</p>
                    </div>
                </div>
            </div>

            <!-- Landlord Feedback (only show if approved/rejected) -->
            <div class="detail-section" id="landlordFeedbackSection" style="display: none;">
                <h3>💬 Landlord Feedback</h3>
                <div class="detail-grid">
                    <div class="detail-item">
                        <span class="detail-label">Reviewed Date:</span>
                        <span class="detail-value" id="myDetailReviewedDate">-</span>
                    </div>
                    <div class="detail-item full-width" id="myDetailNotesSection">
                        <span class="detail-label">Landlord Notes:</span>
                        <p class="detail-message" id="myDetailLandlordNotes">-</p>
                    </div>
                </div>
            </div>
        </div>

        <div class="my-application-detail-actions">
            <button class="btn-close-detail" onclick="closeMyApplicationDetail()">Close</button>
        </div>
    </div>
</div>

<script>
    // Pass PHP session data to JavaScript
    const currentUserEmail = '<?php echo htmlspecialchars($userEmail); ?>';
    const currentUserName = '<?php echo htmlspecialchars($userName); ?>';
</script>

    <script src="assets/scripts/tenant-dashboard.js"></script>
</body>
</html>