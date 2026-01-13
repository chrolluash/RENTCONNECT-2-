    // tenant-dashboard.js - Tenant Dashboard JavaScript

    let allProperties = [];
    let filteredProperties = [];
    let currentModalPhotos = [];
    let currentModalIndex = 0;
    let modalMap = null;

    // Messaging State
    let currentConversationId = null;
    let currentLandlordId = null;
    let currentPropertyId = null;
    let conversations = [];
    let messages = [];
    let messageCheckInterval = null;

    let currentMediaTab = 'all';
    let conversationMedia = { photos: [], documents: [], all: [] };

    let savedPropertyIds = [];

    let myApplications = [];
    let currentMyApplicationId = null;

    // ==================== HELPER FUNCTION FOR PHOTO PATHS ====================

    function getPhotoUrl(photoPath) {
        if (!photoPath) {
            return 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22400%22 height=%22300%22%3E%3Crect fill=%22%23E4EFE7%22 width=%22400%22 height=%22300%22/%3E%3Ctext x=%2250%25%22 y=%2250%25%22 font-size=%2248%22 text-anchor=%22middle%22 dy=%22.3em%22%3E🏠%3C/text%3E%3C/svg%3E';
        }
        
        let cleanPath = String(photoPath).trim();
        
        // Remove everything after a colon
        if (cleanPath.includes(':')) {
            cleanPath = cleanPath.split(':')[0];
        }
        
        // If it's already a full HTTP URL, return it
        if (cleanPath.startsWith('http://') || cleanPath.startsWith('https://')) {
            return cleanPath;
        }
        
        // Remove leading slash if present
        if (cleanPath.startsWith('/')) {
            cleanPath = cleanPath.substring(1);
        }
        
        // Build the correct path
        let finalPath;
        if (cleanPath.includes('RENTCONNECT(2)')) {
            finalPath = '/' + cleanPath;
        } else if (cleanPath.startsWith('uploads/')) {
            finalPath = '/RENTCONNECT(2)/' + cleanPath;
        } else {
            finalPath = '/RENTCONNECT(2)/uploads/properties/' + cleanPath;
        }
        
        return finalPath;
    }

    // ==================== LOAD PROPERTIES ====================

    async function loadProperties() {
        const container = document.getElementById('propertiesContainer');
        const emptyState = document.getElementById('emptyState');
        
        try {
            // Show loading
            container.innerHTML = `
                <div class="loading-state">
                    <div class="spinner"></div>
                    <p>Loading properties...</p>
                </div>
            `;
            
            console.log('🔍 Fetching properties from API...');
            
            // Fetch all available properties - using landlord_f folder (we know this exists)
            const response = await fetch('functions/landlord_f/get_all_properties.php');
            
            console.log('📡 Response status:', response.status);
            console.log('📡 Response OK:', response.ok);
            
            if (!response.ok) {
                const errorText = await response.text();
                console.error('❌ Response error:', errorText);
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const responseText = await response.text();
            console.log('📄 Raw response:', responseText);
            
            let result;
            try {
                result = JSON.parse(responseText);
            } catch (parseError) {
                console.error('❌ JSON parse error:', parseError);
                console.error('Response was:', responseText);
                throw new Error('Invalid JSON response from server');
            }
            
            console.log('✅ Parsed result:', result);
            
            if (!result.success) {
                throw new Error(result.message || 'Failed to load properties');
            }
            
            allProperties = result.properties || [];
            console.log('📦 Total available properties loaded:', allProperties.length);
            
            filteredProperties = [...allProperties];
            
            renderProperties();

            const header = document.querySelector('.page-header');
            if (header) {
                header.innerHTML = `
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
                `;
            }
            
        } catch (error) {
            console.error('❌ Error loading properties:', error);
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">❌</div>
                    <h3>Failed to load properties</h3>
                    <p>${error.message}</p>
                    <p style="font-size: 12px; opacity: 0.7; margin-top: 10px;">Check console for details</p>
                </div>
            `;
        }
    }

    // ==================== RENDER PROPERTIES ====================

    function renderProperties() {
        const container = document.getElementById('propertiesContainer');
        const emptyState = document.getElementById('emptyState');
        
        console.log('🎨 renderProperties called with', filteredProperties.length, 'properties');
        
        container.innerHTML = '';
        
        if (filteredProperties.length === 0) {
            emptyState.style.display = 'block';
            return;
        }
        
        emptyState.style.display = 'none';
        
        filteredProperties.forEach((property, index) => {
            console.log(`📝 Creating card ${index + 1}/${filteredProperties.length} for:`, property.title);
            const card = createPropertyCard(property);
            container.appendChild(card);
        });
        
        console.log('✅ All cards rendered');
    }

    function createPropertyCard(property) {
        const card = document.createElement('div');
        card.className = 'property-card';
        card.onclick = () => openPropertyModal(property.id);
        
        // Get first photo or placeholder
        const photoUrl = property.photos && property.photos.length > 0 
            ? getPhotoUrl(property.photos[0])
            : 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22400%22 height=%22300%22%3E%3Crect fill=%22%23E4EFE7%22 width=%22400%22 height=%22300%22/%3E%3Ctext x=%2250%25%22 y=%2250%25%22 font-size=%2248%22 text-anchor=%22middle%22 dy=%22.3em%22%3E🏠%3C/text%3E%3C/svg%3E';
        
        card.innerHTML = `
            <div class="property-image-container">
                <img src="${photoUrl}" alt="${property.title}" class="property-image">
                <span class="property-badge">${capitalizeFirst(property.type)}</span>
            </div>
            <div class="property-content">
                <h3 class="property-title">${property.title}</h3>
                <div class="property-price">₱${parseInt(property.rent).toLocaleString()}/mo</div>
                <div class="property-specs">
                    <span class="spec-item">🛏️ ${property.bedrooms} Bed${property.bedrooms > 1 ? 's' : ''}</span>
                    <span class="spec-item">🚿 ${property.bathrooms} Bath${property.bathrooms > 1 ? 's' : ''}</span>
                    <span class="spec-item">📐 ${property.area} sqm</span>
                </div>
                <div class="property-location">📍 ${property.address}</div>
            </div>
        `;
        
        return card;
    }

    function capitalizeFirst(str) {
        return str.charAt(0).toUpperCase() + str.slice(1);
    }

    // ==================== PROPERTY MODAL ====================

    function openPropertyModal(propertyId) {
        const property = allProperties.find(p => p.id === propertyId);
        if (!property) {
            alert('Property not found');
            return;
        }

        console.log('🏠 Opening property modal for:', property);
        console.log('Landlord ID:', property.landlord_id);
        console.log('Landlord Name:', property.landlord_name);
        
        // Populate modal
        document.getElementById('modalTitle').textContent = property.title;
        document.getElementById('modalType').textContent = capitalizeFirst(property.type);
        document.getElementById('modalPrice').textContent = `₱${parseInt(property.rent).toLocaleString()}/mo`;
        document.getElementById('modalBeds').textContent = property.bedrooms;
        document.getElementById('modalBedsPlural').textContent = property.bedrooms > 1 ? 's' : '';
        document.getElementById('modalBaths').textContent = property.bathrooms;
        document.getElementById('modalBathsPlural').textContent = property.bathrooms > 1 ? 's' : '';
        document.getElementById('modalArea').textContent = property.area;
        document.getElementById('modalAddress').textContent = property.address;
        document.getElementById('modalDescription').textContent = property.description;
        
        // Set landlord info
        const landlordInfo = document.getElementById('modalLandlordInfo');
        const landlordId = property.landlord_id || property.landlordId || property.user_id;
        const landlordName = property.landlord_name || property.landlordName || 'Property Owner';
        const landlordContact = property.landlord_contact || property.landlordContact || '';
        
        console.log('📋 Setting landlord info:');
        console.log('  - ID:', landlordId);
        console.log('  - Name:', landlordName);
        console.log('  - Contact:', landlordContact);

        if (landlordInfo) {
            landlordInfo.innerHTML = `
                <strong>Property Owner:</strong> ${property.landlordName || 'Property Owner'}
                ${property.landlordContact ? `<br><strong>Contact:</strong> ${property.landlordContact}` : ''}
            `;
            // Store landlord ID for messaging
            landlordInfo.dataset.landlordId = property.landlordId || property.landlord_id || '';
        }
        
        // Store property ID for messaging
        document.getElementById('propertyModal').dataset.currentPropertyId = property.id;
        console.log('✅ Property ID stored:', property.id);

        // Load photos
        currentModalPhotos = property.photos || [];
        currentModalIndex = 0;
        
        if (currentModalPhotos.length > 0) {
            loadModalPhoto(0);
            loadModalThumbnails();
        } else {
            document.getElementById('modalMainImg').src = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22800%22 height=%22500%22%3E%3Crect fill=%22%23E4EFE7%22 width=%22800%22 height=%22500%22/%3E%3Ctext x=%2250%25%22 y=%2250%25%22 font-size=%2272%22 text-anchor=%22middle%22 dy=%22.3em%22%3E🏠%3C/text%3E%3C/svg%3E';
            document.getElementById('modalPhotoIndex').textContent = '0';
            document.getElementById('modalPhotoTotal').textContent = '0';
            document.getElementById('modalThumbnails').innerHTML = '';
        }
        
        // Show modal
        document.getElementById('propertyModal').classList.add('active');
        
        // Initialize map
        setTimeout(() => {
            initializeModalMap(property.latitude, property.longitude);
        }, 300);

        // Update save button state
    updateSaveButtonStates();
    }

    function loadModalPhoto(index) {
        if (index < 0 || index >= currentModalPhotos.length) return;
        
        currentModalIndex = index;
        const photoUrl = getPhotoUrl(currentModalPhotos[index]);
        
        document.getElementById('modalMainImg').src = photoUrl;
        document.getElementById('modalPhotoIndex').textContent = index + 1;
        document.getElementById('modalPhotoTotal').textContent = currentModalPhotos.length;
        
        // Update active thumbnail
        document.querySelectorAll('.gallery-thumbnail').forEach((thumb, i) => {
            thumb.classList.toggle('active', i === index);
        });
    }

    function loadModalThumbnails() {
        const container = document.getElementById('modalThumbnails');
        container.innerHTML = '';
        
        currentModalPhotos.forEach((photo, index) => {
            const photoUrl = getPhotoUrl(photo);
            const thumb = document.createElement('div');
            thumb.className = `gallery-thumbnail ${index === 0 ? 'active' : ''}`;
            thumb.innerHTML = `<img src="${photoUrl}" alt="Thumbnail ${index + 1}">`;
            thumb.onclick = () => loadModalPhoto(index);
            container.appendChild(thumb);
        });
    }

    function prevModalPhoto() {
        const newIndex = currentModalIndex - 1;
        if (newIndex >= 0) {
            loadModalPhoto(newIndex);
        } else {
            loadModalPhoto(currentModalPhotos.length - 1);
        }
    }

    function nextModalPhoto() {
        const newIndex = currentModalIndex + 1;
        if (newIndex < currentModalPhotos.length) {
            loadModalPhoto(newIndex);
        } else {
            loadModalPhoto(0);
        }
    }

    function initializeModalMap(latitude, longitude) {
        const mapContainer = document.getElementById('modalMapContainer');
        
        if (!mapContainer) return;
        
        // Remove existing map
        if (modalMap) {
            modalMap.remove();
            modalMap = null;
        }
        
        if (!latitude || !longitude) {
            mapContainer.innerHTML = '<div style="display: flex; align-items: center; justify-content: center; height: 100%; background: var(--border-color); border-radius: 12px;"><p>📍 Location not specified</p></div>';
            return;
        }
        
        try {
            modalMap = L.map('modalMapContainer').setView([latitude, longitude], 15);
            
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '© OpenStreetMap contributors',
                maxZoom: 19
            }).addTo(modalMap);
            
            L.marker([latitude, longitude]).addTo(modalMap);
            
            setTimeout(() => {
                modalMap.invalidateSize();
            }, 100);
        } catch (error) {
            console.error('Modal map error:', error);
        }
    }

    function closePropertyModal() {
        document.getElementById('propertyModal').classList.remove('active');
        
        if (modalMap) {
            modalMap.remove();
            modalMap = null;
        }
    }

    // ==================== FILTERS ====================

    function toggleFilters() {
        const panel = document.getElementById('filtersPanel');
        panel.classList.toggle('active');
    }

    function applyFilters() {
        const searchTerm = document.getElementById('searchInput').value.toLowerCase();
        const type = document.getElementById('filterType').value;
        const minPrice = parseFloat(document.getElementById('filterMinPrice').value) || 0;
        const maxPrice = parseFloat(document.getElementById('filterMaxPrice').value) || Infinity;
        const minBedrooms = parseInt(document.getElementById('filterBedrooms').value) || 0;
        
        filteredProperties = allProperties.filter(property => {
            // Search filter
            const matchesSearch = !searchTerm || 
                property.title.toLowerCase().includes(searchTerm) ||
                property.address.toLowerCase().includes(searchTerm) ||
                property.type.toLowerCase().includes(searchTerm);
            
            // Type filter
            const matchesType = !type || property.type === type;
            
            // Price filter
            const matchesPrice = property.rent >= minPrice && property.rent <= maxPrice;
            
            // Bedrooms filter
            const matchesBedrooms = property.bedrooms >= minBedrooms;
            
            return matchesSearch && matchesType && matchesPrice && matchesBedrooms;
        });
        
        renderProperties();
    }

    // ==================== SEARCH ====================

    document.addEventListener('DOMContentLoaded', () => {
        loadProperties();
        initializeMessaging();
        
        // Search on input
        const searchInput = document.getElementById('searchInput');
        if (searchInput) {
            searchInput.addEventListener('input', applyFilters);
        }
    });

    // ==================== SAVE PROPERTY ====================

    async function saveProperty(propertyId) {
        try {
            const isSaved = savedPropertyIds.includes(propertyId);
            const action = isSaved ? 'unsave' : 'save';
            
            const response = await fetch('/RENTCONNECT(2)/functions/tenant_f/save-property.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    property_id: propertyId,
                    action: action
                })
            });
            
            const data = await response.json();
            
            if (data.success) {
                if (action === 'save') {
                    savedPropertyIds.push(propertyId);
                    showNotification('✓ Property saved!', 'success');
                } else {
                    savedPropertyIds = savedPropertyIds.filter(id => id !== propertyId);
                    showNotification('✓ Property removed', 'success');
                }
                updateSaveButtonStates();
                
                // Update menu count
                const countElement = document.getElementById('savedCountMenu');
                if (countElement) {
                    countElement.textContent = savedPropertyIds.length;
                    countElement.style.display = savedPropertyIds.length > 0 ? 'inline-block' : 'none';
                }
            } else {
                showNotification('❌ ' + data.message, 'error');
            }
        } catch (error) {
            console.error('Error:', error);
            showNotification('❌ An error occurred', 'error');
        }
    }

    // Make functions globally accessible
    window.toggleFilters = toggleFilters;
    window.applyFilters = applyFilters;
    window.openPropertyModal = openPropertyModal;
    window.closePropertyModal = closePropertyModal;
    window.prevModalPhoto = prevModalPhoto;
    window.nextModalPhoto = nextModalPhoto;
    window.saveProperty = saveProperty; 

    // ==================== MESSAGING FUNCTIONS ====================

    // Initialize messaging system
    function initializeMessaging() {
        loadConversations();
        startMessagePolling();
    }

    // Start polling for new messages
    function startMessagePolling() {
        if (messageCheckInterval) {
            clearInterval(messageCheckInterval);
        }
        
        // Check for new messages every 5 seconds
        messageCheckInterval = setInterval(() => {
            if (document.getElementById('messagesPanel').classList.contains('open')) {
                loadConversations();
                if (currentConversationId) {
                    loadMessages(currentConversationId);
                }
            }
            updateMessageBadge();
        }, 5000);
    }

    // Open messages panel
    function openMessagesPanel() {
        const panel = document.getElementById('messagesPanel');
        panel.classList.add('open');
        loadConversations();
        
        // On mobile, show conversations list
        if (window.innerWidth <= 768) {
            document.querySelector('.conversations-list').classList.add('mobile-show');
            document.getElementById('chatArea').classList.remove('mobile-show');
            document.getElementById('activeChat').classList.remove('mobile-show');
        }
    }

    // Close messages panel
    function closeMessagesPanel() {
        const panel = document.getElementById('messagesPanel');
        panel.classList.remove('open');
    }

    // Open message from property modal
    function openMessageFromProperty() {
        const landlordInfo = document.getElementById('modalLandlordInfo');
        const landlordId = landlordInfo ? landlordInfo.dataset.landlordId : null;
        const propertyId = document.getElementById('propertyModal').dataset.currentPropertyId;
        
        console.log('🔍 Opening message from property');
        console.log('Landlord ID:', landlordId);
        console.log('Property ID:', propertyId);
        console.log('Landlord Info Element:', landlordInfo);
        
        if (!landlordId || landlordId === '' || landlordId === 'undefined') {
            alert('Unable to contact landlord. Landlord information is missing. Please try again.');
            console.error('Missing landlord_id');
            return;
        }
        
        if (!propertyId) {
            alert('Property information is missing. Please try again.');
            console.error('Missing property_id');
            return;
        }
        
        // Close property modal
        closePropertyModal();
        
        // Open messages panel
        openMessagesPanel();
        
        // Find or create conversation with this landlord
        setTimeout(() => {
            findOrCreateConversation(landlordId, propertyId);
        }, 300);
    }

    // Find or create conversation
    async function findOrCreateConversation(landlordId, propertyId) {
        try {
            const response = await fetch('/RENTCONNECT(2)/functions/messages/find-or-create-conversation.php', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    landlord_id: landlordId,
                    property_id: propertyId
                })
            });
            
            const data = await response.json();
            
            if (data.success) {
                await loadConversations();
                openConversation(data.conversation_id);
            } else {
                alert('Unable to start conversation. Please try again.');
            }
        } catch (error) {
            console.error('Error creating conversation:', error);
            alert('An error occurred. Please try again.');
        }
    }

    // Load conversations
    async function loadConversations() {
        try {
            const response = await fetch('/RENTCONNECT(2)/functions/messages/get-conversations.php');
            const data = await response.json();
            
            console.log('Conversations loaded:', data);
            
            if (data.success) {
                conversations = data.conversations;
                renderConversations();
                updateMessageBadge();
            }
        } catch (error) {
            console.error('Error loading conversations:', error);
        }
    }

    // Render conversations list
    function renderConversations() {
        const container = document.getElementById('conversationsContainer');
        
        if (conversations.length === 0) {
            container.innerHTML = `
                <div class="loading-conversations">
                    <p style="color: #64748b;">No conversations yet</p>
                    <p style="font-size: 13px; color: #94a3b8;">Start messaging landlords about properties</p>
                </div>
            `;
            return;
        }
        
        container.innerHTML = conversations.map(conv => {
            const initials = conv.landlord_name.split(' ').map(n => n[0]).join('').toUpperCase();
            const time = formatMessageTime(conv.last_message_time);
            const isActive = currentConversationId === conv.conversation_id;
            
            return `
                <div class="conversation-item ${isActive ? 'active' : ''} ${conv.unread_count > 0 ? 'unread' : ''}" 
                    onclick="openConversation('${conv.conversation_id}')">
                    <div class="conversation-header">
                        <div class="conversation-avatar">${initials}</div>
                        <div class="conversation-info">
                            <div style="display: flex; justify-content: space-between; align-items: center;">
                                <div class="conversation-name">${escapeHtml(conv.landlord_name)}</div>
                                <div class="conversation-time">${time}</div>
                            </div>
                            <div class="conversation-property">${escapeHtml(conv.property_title)}</div>
                        </div>
                    </div>
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                        <div class="conversation-preview">${escapeHtml(conv.last_message || 'No messages yet')}</div>
                        ${conv.unread_count > 0 ? `<span class="unread-badge">${conv.unread_count}</span>` : ''}
                    </div>
                </div>
            `;
        }).join('');
    }

    // Open conversation
    async function openConversation(conversationId) {
        currentConversationId = conversationId;
        
        const conversation = conversations.find(c => c.conversation_id === conversationId);
        if (!conversation) return;
        
        currentLandlordId = conversation.landlord_id;
        
        // Update UI
        document.getElementById('chatArea').style.display = 'none';
        document.getElementById('activeChat').style.display = 'flex';
        
        // Update chat header
        const initials = conversation.landlord_name.split(' ').map(n => n[0]).join('').toUpperCase();
        document.getElementById('chatUserAvatar').textContent = initials;
        document.getElementById('chatUserName').textContent = conversation.landlord_name;
        document.getElementById('chatPropertyInfo').textContent = conversation.property_title;
        
        // On mobile, show chat and hide list
        if (window.innerWidth <= 768) {
            document.querySelector('.conversations-list').classList.remove('mobile-show');
            document.getElementById('activeChat').classList.add('mobile-show');
        }
        
        // Load messages
        await loadMessages(conversationId);
        
        // Mark as read
        markConversationAsRead(conversationId);
        
        // Re-render conversations to update active state
        renderConversations();
    }

    // Load messages
    async function loadMessages(conversationId) {
        try {
            const response = await fetch(`/RENTCONNECT(2)/functions/messages/get-messages.php?conversation_id=${conversationId}`);
            const data = await response.json();
            
            if (data.success) {
                messages = data.messages;
                renderMessages();
            }
        } catch (error) {
            console.error('Error loading messages:', error);
        }
    }

    // Render messages
    function renderMessages() {
        const container = document.getElementById('chatMessages');
        
        if (messages.length === 0) {
            container.innerHTML = `
                <div style="text-align: center; padding: 40px 20px; color: #94a3b8;">
                    <p>No messages yet. Start the conversation!</p>
                </div>
            `;
            return;
        }
        
        // Group messages by date
        const groupedMessages = groupMessagesByDate(messages);
        
        let html = '';
        for (const [date, msgs] of Object.entries(groupedMessages)) {
            html += `
                <div class="message-group">
                    <div class="message-date">${date}</div>
                    ${msgs.map(msg => renderMessage(msg)).join('')}
                </div>
            `;
        }
        
        container.innerHTML = html;
        
        // Scroll to bottom
        container.scrollTop = container.scrollHeight;
    }

    // Render single message WITH ATTACHMENTS
    function renderMessage(message) {
        const isSent = message.sender_type === 'tenant'; // Change to 'tenant' for tenant dashboard
        const time = formatMessageTime(message.sent_at, true);
        const initials = message.sender_name.split(' ').map(n => n[0]).join('').toUpperCase();
        
        let messageContent = '';
        
        // Handle attachment
        if (message.attachment_path) {
            // FIX: Build correct file URL with RENTCONNECT(2) prefix
            let fileUrl = message.attachment_path;
            
            // Ensure it starts with /RENTCONNECT(2)/
            if (!fileUrl.startsWith('http://') && !fileUrl.startsWith('https://')) {
                if (fileUrl.startsWith('/')) {
                    fileUrl = fileUrl.substring(1);
                }
                if (!fileUrl.startsWith('RENTCONNECT(2)/')) {
                    fileUrl = '/RENTCONNECT(2)/' + fileUrl;
                } else {
                    fileUrl = '/' + fileUrl;
                }
            }
            
            const fileSize = formatFileSize(message.attachment_size);
            
            if (message.attachment_type === 'image') {
                messageContent = `
                    <div class="message-attachment image-attachment">
                        <img src="${fileUrl}" alt="${escapeHtml(message.attachment_name)}" onclick="openImageModal('${fileUrl}')">
                        <div class="attachment-name">${escapeHtml(message.attachment_name)}</div>
                    </div>
                `;
            } else {
                const fileIcon = getFileIconByType(message.attachment_type);
                messageContent = `
                    <div class="message-attachment file-attachment">
                        <a href="${fileUrl}" download="${escapeHtml(message.attachment_name)}" target="_blank">
                            <span class="file-icon">${fileIcon}</span>
                            <div class="file-details">
                                <div class="file-name">${escapeHtml(message.attachment_name)}</div>
                                <div class="file-size">${fileSize}</div>
                            </div>
                            <svg class="download-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                                <polyline points="7 10 12 15 17 10"></polyline>
                                <line x1="12" y1="15" x2="12" y2="3"></line>
                            </svg>
                        </a>
                    </div>
                `;
            }
        }
        
        // Add text message if present
        if (message.message) {
            messageContent += `<div class="message-text">${escapeHtml(message.message).replace(/\n/g, '<br>')}</div>`;
        }
        
        return `
            <div class="message ${isSent ? 'sent' : 'received'}">
                <div class="message-avatar">${initials}</div>
                <div class="message-content">
                    <div class="message-bubble">
                        ${messageContent}
                    </div>
                    <div class="message-time">${time}</div>
                </div>
            </div>
        `;
    }
    // Group messages by date
    function groupMessagesByDate(messages) {
        const groups = {};
        
        messages.forEach(msg => {
            const date = formatDate(msg.sent_at);
            if (!groups[date]) {
                groups[date] = [];
            }
            groups[date].push(msg);
        });
        
        return groups;
    }

    // Send message
    async function sendMessage() {
        const input = document.getElementById('messageInput');
        const message = input.value.trim();
        
        if (!message || !currentConversationId) return;
        
        try {
            const response = await fetch('/RENTCONNECT(2)/functions/messages/send-message.php', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    conversation_id: currentConversationId,
                    message: message
                })
            });
            
            const data = await response.json();
            
            if (data.success) {
                input.value = '';
                input.style.height = 'auto';
                await loadMessages(currentConversationId);
                await loadConversations();
            } else {
                alert('Failed to send message. Please try again.');
            }
        } catch (error) {
            console.error('Error sending message:', error);
            alert('An error occurred. Please try again.');
        }
    }

    // Handle message input keydown WITH ATTACHMENT CHECK
    function handleMessageKeydown(event) {
        const input = event.target;
        
        // Auto-resize textarea
        input.style.height = 'auto';
        input.style.height = input.scrollHeight + 'px';
        
        // Send on Enter (without Shift)
        if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            
            // Check if there's an attachment
            const fileInput = document.getElementById('attachmentInput');
            if (fileInput && fileInput.files.length > 0) {
                sendAttachment();
            } else {
                sendMessage();
            }
        }
    }

    // Mark conversation as read
    async function markConversationAsRead(conversationId) {
        try {
            await fetch('/RENTCONNECT(2)/functions/messages/mark-as-read.php', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    conversation_id: conversationId
                })
            });
            
            // Update local state
            const conv = conversations.find(c => c.conversation_id === conversationId);
            if (conv) {
                conv.unread_count = 0;
            }
            
            updateMessageBadge();
        } catch (error) {
            console.error('Error marking as read:', error);
        }
    }

    // Update message badge
    function updateMessageBadge() {
        const badge = document.getElementById('messageBadge');
        const totalUnread = conversations.reduce((sum, conv) => sum + (conv.unread_count || 0), 0);
        
        if (totalUnread > 0) {
            badge.textContent = totalUnread > 99 ? '99+' : totalUnread;
            badge.style.display = 'block';
        } else {
            badge.style.display = 'none';
        }
    }

    // Back to conversations list (mobile)
    function backToConversationsList() {
        document.querySelector('.conversations-list').classList.add('mobile-show');
        document.getElementById('activeChat').classList.remove('mobile-show');
        currentConversationId = null;
        renderConversations();
    }

    // Format message time
    function formatMessageTime(timestamp, includeTime = false) {
        const date = new Date(timestamp);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);
        
        if (includeTime) {
            return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
        }
        
        if (diffMins < 1) return 'Just now';
        if (diffMins < 60) return `${diffMins}m ago`;
        if (diffHours < 24) return `${diffHours}h ago`;
        if (diffDays < 7) return `${diffDays}d ago`;
        
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }

    // Format date for message groups
    function formatDate(timestamp) {
        const date = new Date(timestamp);
        const now = new Date();
        const diffDays = Math.floor((now - date) / 86400000);
        
        if (diffDays === 0) return 'Today';
        if (diffDays === 1) return 'Yesterday';
        if (diffDays < 7) return date.toLocaleDateString('en-US', { weekday: 'long' });
        
        return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    }

    // Escape HTML
    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // ==================== ATTACHMENT FUNCTIONS ====================

    // Handle file attachment
    function handleAttachmentSelect(event) {
        const file = event.target.files[0];
        if (!file) return;
        
        // Validate file size (10MB max)
        const maxSize = 10 * 1024 * 1024;
        if (file.size > maxSize) {
            alert('File is too large. Maximum size is 10MB.');
            event.target.value = '';
            return;
        }
        
        // Show file preview
        showAttachmentPreview(file);
    }

    function showAttachmentPreview(file) {
        const preview = document.getElementById('attachmentPreview');
        if (!preview) return;
        
        const fileSize = formatFileSize(file.size);
        const fileIcon = getFileIcon(file.type);
        
        preview.innerHTML = `
            <div class="attachment-preview-item">
                <span class="file-icon">${fileIcon}</span>
                <div class="file-info">
                    <div class="file-name">${escapeHtml(file.name)}</div>
                    <div class="file-size">${fileSize}</div>
                </div>
                <button class="remove-attachment-btn" onclick="removeAttachmentPreview()">×</button>
            </div>
        `;
        preview.style.display = 'block';
    }

    function removeAttachmentPreview() {
        const preview = document.getElementById('attachmentPreview');
        const fileInput = document.getElementById('attachmentInput');
        
        if (preview) preview.style.display = 'none';
        if (fileInput) fileInput.value = '';
    }

    async function sendAttachment() {
        const fileInput = document.getElementById('attachmentInput');
        const messageInput = document.getElementById('messageInput');
        const file = fileInput.files[0];
        
        if (!file || !currentConversationId) {
            console.error('No file or conversation ID');
            return;
        }
        
        const formData = new FormData();
        formData.append('attachment', file);
        formData.append('conversation_id', currentConversationId);
        formData.append('message', messageInput.value.trim());
        
        try {
            const sendBtn = document.querySelector('.send-message-btn');
            if (sendBtn) sendBtn.disabled = true;
            
            console.log('Uploading to:', '/RENTCONNECT(2)/functions/messages/upload-attachment.php');
            console.log('Conversation ID:', currentConversationId);
            
            const response = await fetch('/RENTCONNECT(2)/functions/messages/upload-attachment.php', {
                method: 'POST',
                body: formData
            });
            
            console.log('Response status:', response.status);
            
            const data = await response.json();
            console.log('Response data:', data);
            
            if (data.success) {
                // Clear inputs
                messageInput.value = '';
                messageInput.style.height = 'auto';
                removeAttachmentPreview();
                
                // Wait a moment then reload messages and conversations
                setTimeout(async () => {
                    await loadMessages(currentConversationId);
                    await loadConversations();
                    
                    // Scroll to bottom
                    const chatMessages = document.getElementById('chatMessages');
                    if (chatMessages) {
                        chatMessages.scrollTop = chatMessages.scrollHeight;
                    }
                }, 300);
            } else {
                alert(data.message || 'Failed to send attachment. Please try again.');
                console.error('Upload failed:', data);
            }
        } catch (error) {
            console.error('Error sending attachment:', error);
            alert('An error occurred. Please try again.');
        } finally {
            const sendBtn = document.querySelector('.send-message-btn');
            if (sendBtn) sendBtn.disabled = false;
        }
    }

    // ==================== FILE HELPER FUNCTIONS ====================
    function formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
    }

    function getFileIcon(mimeType) {
        if (mimeType.startsWith('image/')) return '🖼️';
        if (mimeType === 'application/pdf') return '📄';
        if (mimeType.includes('word')) return '📝';
        if (mimeType.includes('excel') || mimeType.includes('spreadsheet')) return '📊';
        if (mimeType.includes('powerpoint') || mimeType.includes('presentation')) return '📽️';
        if (mimeType.includes('zip') || mimeType.includes('rar') || mimeType.includes('7z')) return '📦';
        return '📎';
    }

    function getFileIconByType(type) {
        const icons = {
            'image': '🖼️',
            'pdf': '📄',
            'document': '📝',
            'archive': '📦',
            'file': '📎'
        };
        return icons[type] || '📎';
    }

    function openImageModal(imageUrl) {
        // Create modal for full-size image viewing
        const modal = document.createElement('div');
        modal.className = 'image-viewer-modal';
        modal.innerHTML = `
            <div class="image-viewer-content">
                <button class="close-image-viewer" onclick="this.closest('.image-viewer-modal').remove()">×</button>
                <img src="${imageUrl}" alt="Full size image">
            </div>
        `;
        modal.onclick = (e) => {
            if (e.target === modal) modal.remove();
        };
        document.body.appendChild(modal);
    }

    // Search conversations
    document.getElementById('conversationsSearch')?.addEventListener('input', (e) => {
        const searchTerm = e.target.value.toLowerCase();
        const items = document.querySelectorAll('.conversation-item');
        
        items.forEach(item => {
            const name = item.querySelector('.conversation-name').textContent.toLowerCase();
            const property = item.querySelector('.conversation-property').textContent.toLowerCase();
            
            if (name.includes(searchTerm) || property.includes(searchTerm)) {
                item.style.display = '';
            } else {
                item.style.display = 'none';
            }
        });
    });

    // Open media storage modal
    async function openMediaStorage() {
        if (!currentConversationId) return;
        
        const modal = document.getElementById('mediaStorageModal');
        if (!modal) {
            console.error('Media storage modal not found');
            return;
        }
        
        modal.classList.add('active');
        
        // Load media
        await loadConversationMedia();
    }

    // Close media storage modal
    function closeMediaStorage() {
        const modal = document.getElementById('mediaStorageModal');
        if (modal) {
            modal.classList.remove('active');
        }
    }

    // Load all media from conversation
    async function loadConversationMedia() {
        try {
            const response = await fetch(`/RENTCONNECT(2)/functions/messages/get-conversation-media.php?conversation_id=${currentConversationId}`);
            const data = await response.json();
            
            if (data.success) {
                conversationMedia = data.media;
                updateMediaCounts(data.counts);
                renderMediaTab(currentMediaTab);
            }
        } catch (error) {
            console.error('Error loading media:', error);
        }
    }

    // Update media counts in tabs
    function updateMediaCounts(counts) {
        const allBadge = document.getElementById('mediaCountAll');
        const photosBadge = document.getElementById('mediaCountPhotos');
        const docsBadge = document.getElementById('mediaCountDocs');
        
        if (allBadge) allBadge.textContent = counts.total;
        if (photosBadge) photosBadge.textContent = counts.photos;
        if (docsBadge) docsBadge.textContent = counts.documents;
    }

    // Switch media tab
    function switchMediaTab(tab) {
        currentMediaTab = tab;
        
        // Update active tab
        document.querySelectorAll('.media-tab').forEach(t => {
            t.classList.toggle('active', t.dataset.tab === tab);
        });
        
        renderMediaTab(tab);
    }

    // Render media based on current tab
    function renderMediaTab(tab) {
        const container = document.getElementById('mediaStorageBody');
        if (!container) return;
        
        const items = conversationMedia[tab] || [];
        
        if (items.length === 0) {
            container.innerHTML = `
                <div class="media-empty">
                    <div class="media-empty-icon">📁</div>
                    <p>No ${tab === 'photos' ? 'photos' : tab === 'documents' ? 'documents' : 'media'} yet</p>
                </div>
            `;
            return;
        }
        
        if (tab === 'photos') {
            renderPhotoGrid(items, container);
        } else {
            renderFileList(items, container);
        }
    }

    // Render photo grid
    function renderPhotoGrid(photos, container) {
        container.innerHTML = `
            <div class="media-grid">
                ${photos.map(photo => {
                    const fileUrl = buildFileUrl(photo.attachment_path);
                    const date = new Date(photo.sent_at).toLocaleDateString();
                    return `
                        <div class="media-item" onclick="openImageModal('${fileUrl}')">
                            <img src="${fileUrl}" alt="${escapeHtml(photo.attachment_name)}">
                            <div class="media-item-info">${date}</div>
                        </div>
                    `;
                }).join('')}
            </div>
        `;
    }

    // Render file list
    function renderFileList(files, container) {
        container.innerHTML = `
            <div class="media-list">
                ${files.map(file => {
                    const fileUrl = buildFileUrl(file.attachment_path);
                    const fileSize = formatFileSize(file.attachment_size);
                    const date = new Date(file.sent_at).toLocaleDateString();
                    const icon = getFileIconByType(file.attachment_type);
                    return `
                        <div class="media-file-item">
                            <div class="media-file-icon">${icon}</div>
                            <div class="media-file-details">
                                <div class="media-file-name">${escapeHtml(file.attachment_name)}</div>
                                <div class="media-file-meta">
                                    ${fileSize} • ${date} • Sent by ${escapeHtml(file.sender_name)}
                                </div>
                            </div>
                            <a href="${fileUrl}" download="${escapeHtml(file.attachment_name)}" target="_blank">
                                <button class="media-file-download">Download</button>
                            </a>
                        </div>
                    `;
                }).join('')}
            </div>
        `;
    }

    // Build correct file URL
    function buildFileUrl(path) {
        if (!path) return '';
        if (path.startsWith('http://') || path.startsWith('https://')) return path;
        if (path.startsWith('/')) path = path.substring(1);
        if (!path.startsWith('RENTCONNECT(2)/')) {
            path = '/RENTCONNECT(2)/' + path;
        } else {
            path = '/' + path;
        }
        return path;
    }

    // Clean up on page unload
    window.addEventListener('beforeunload', () => {
        if (messageCheckInterval) {
            clearInterval(messageCheckInterval);
        }
    });

    // ==================== RENTAL APPLICATIONS ====================

    function openApplicationModal() {
        const propertyModal = document.getElementById('propertyModal');
        const propertyId = propertyModal.dataset.currentPropertyId;
        
        if (!propertyId) {
            alert('⚠️ Property information is missing');
            return;
        }
        
         const form = document.getElementById('applicationForm');
    form.querySelector('[name="property_id"]').value = propertyId;
    
    // Use the global variables from PHP (defined in HTML)
    if (typeof currentUserEmail !== 'undefined' && currentUserEmail) {
        form.querySelector('[name="email"]').value = currentUserEmail;
    }
    if (typeof currentUserName !== 'undefined' && currentUserName) {
        form.querySelector('[name="full_name"]').value = currentUserName;
    }
        
        // Close property modal and open application modal
        closePropertyModal();
        document.getElementById('applicationModal').classList.add('active');
    }

    function closeApplicationModal() {
        const modal = document.getElementById('applicationModal');
        modal.classList.remove('active');
        document.getElementById('applicationForm').reset();
    }

    function toggleEmploymentFields(select) {
        const detailsRow = document.getElementById('employmentDetailsRow');
        const showDetails = ['employed', 'self-employed'].includes(select.value);
        detailsRow.style.display = showDetails ? 'flex' : 'none';
    }

    function validateIDUpload(input) {
        const file = input.files[0];
        if (!file) return;
        
        const maxSize = 5 * 1024 * 1024; // 5MB
        if (file.size > maxSize) {
            alert('⚠️ File is too large. Maximum size is 5MB.');
            input.value = '';
            return;
        }
        
        const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
        if (!validTypes.includes(file.type)) {
            alert('⚠️ Invalid file type. Please upload JPG, PNG, or PDF.');
            input.value = '';
            return;
        }
    }

    async function submitApplication(event) {
        event.preventDefault();
        
        const form = event.target;
        const submitBtn = form.querySelector('button[type="submit"]');
        const originalText = submitBtn.textContent;
        
        submitBtn.textContent = 'Submitting...';
        submitBtn.disabled = true;
        
        try {
            const formData = new FormData(form);
            
            const response = await fetch('/RENTCONNECT(2)/functions/applications/submit-application.php', {
                method: 'POST',
                body: formData
            });
            
            const data = await response.json();
            
            if (data.success) {
                alert('✅ Application submitted successfully!\n\nThe landlord will review your application and contact you soon.');
                closeApplicationModal();
                form.reset();
            } else {
                alert('❌ ' + (data.error || 'Failed to submit application. Please try again.'));
            }
            
        } catch (error) {
            console.error('Application submission error:', error);
            alert('❌ An error occurred. Please try again.');
        } finally {
            submitBtn.textContent = originalText;
            submitBtn.disabled = false;
        }
    }

    // Show saved properties when clicking menu item
    async function showSavedProperties() {
        try {
            const response = await fetch('/RENTCONNECT(2)/functions/tenant_f/get-saved-properties.php');
            const data = await response.json();
            
            if (!data.success) {
                showNotification('❌ Failed to load saved properties', 'error');
                return;
            }
            
            const savedProps = data.properties || [];
            
            if (savedProps.length === 0) {
                showNotification('📌 You have no saved properties yet!', 'info');
                return;
            }
            
            // Show saved properties in the main grid
            filteredProperties = savedProps;
            renderProperties();
            
            // Update page title with back button
            const header = document.querySelector('.page-header');
            if (header) {
                header.innerHTML = `
                    <div>
                        <h1>💾 Saved Properties</h1>
                        <p>Your bookmarked properties (${savedProps.length} total)</p>
                    </div>
                    <div class="filter-controls">
                        <button class="filter-btn" onclick="loadProperties()">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <polyline points="15 18 9 12 15 6"></polyline>
                            </svg>
                            Back to All Properties
                        </button>
                    </div>
                `;
            }
            
            showNotification(`✓ Showing ${savedProps.length} saved properties`, 'success');
            
            // Scroll to top
            window.scrollTo({ top: 0, behavior: 'smooth' });
            
        } catch (error) {
            console.error('Error:', error);
            showNotification('❌ An error occurred loading saved properties', 'error');
        }
    }

    function showMyApplications() {
        const panel = document.getElementById('myApplicationsPanel');
        panel.classList.add('open');
        loadMyApplications();
    }

    function closeMyApplications() {
        const panel = document.getElementById('myApplicationsPanel');
        panel.classList.remove('open');
    }

    async function loadMyApplications() {
        const listContainer = document.getElementById('myApplicationsList');
        const emptyState = document.getElementById('emptyApplicationsState');
        
        try {
            listContainer.innerHTML = `
                <div class="loading-applications">
                    <div class="spinner"></div>
                    <p>Loading your applications...</p>
                </div>
            `;
            
            const response = await fetch('/RENTCONNECT(2)/functions/applications/get-my-applications.php');
            const data = await response.json();
            
            if (data.success) {
                myApplications = data.applications;
                renderMyApplications();
                updateApplicationsBadge();
            } else {
                throw new Error(data.error || 'Failed to load applications');
            }
            
        } catch (error) {
            console.error('Error loading applications:', error);
            listContainer.innerHTML = `
                <div class="error-state">
                    <p>❌ Failed to load applications</p>
                    <button onclick="loadMyApplications()" class="btn-retry">Retry</button>
                </div>
            `;
        }
    }

    function renderMyApplications() {
        const listContainer = document.getElementById('myApplicationsList');
        const emptyState = document.getElementById('emptyApplicationsState');
        
        // Apply filter
        const statusFilter = document.getElementById('myAppStatusFilter').value;
        let filtered = myApplications;
        
        if (statusFilter) {
            filtered = myApplications.filter(app => app.status === statusFilter);
        }
        
        if (filtered.length === 0) {
            listContainer.style.display = 'none';
            emptyState.style.display = 'flex';
            return;
        }
        
        listContainer.style.display = 'block';
        emptyState.style.display = 'none';
        
        listContainer.innerHTML = filtered.map(app => {
            const statusClass = app.status === 'pending' ? 'status-pending' : 
                            app.status === 'approved' ? 'status-approved' : 'status-rejected';
            const statusIcon = app.status === 'pending' ? '⏳' : 
                            app.status === 'approved' ? '✅' : '❌';
            const statusText = capitalizeFirst(app.status);
            
            const appliedDate = new Date(app.applied_at).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric'
            });
            
            return `
                <div class="application-card" onclick="viewMyApplicationDetail(${app.id})">
                    <div class="application-card-header">
                        <div class="property-thumbnail">🏠</div>
                        <div class="application-card-info">
                            <h3 class="application-property-title">${escapeHtml(app.property_title)}</h3>
                            <p class="application-property-address">${escapeHtml(app.property_address)}</p>
                            <p class="application-property-rent">₱${parseInt(app.property_rent).toLocaleString()}/mo</p>
                        </div>
                        <span class="status-badge ${statusClass}">${statusIcon} ${statusText}</span>
                    </div>
                    
                    <div class="application-card-details">
                        <div class="detail-row">
                            <span class="detail-icon">👤</span>
                            <span class="detail-text">Landlord: ${escapeHtml(app.landlord_name)}</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-icon">📅</span>
                            <span class="detail-text">Applied: ${appliedDate}</span>
                        </div>
                        ${app.status !== 'pending' ? `
                            <div class="detail-row">
                                <span class="detail-icon">${app.status === 'approved' ? '✅' : '❌'}</span>
                                <span class="detail-text">${app.status === 'approved' ? 'Approved' : 'Rejected'} on ${new Date(app.reviewed_at).toLocaleDateString()}</span>
                            </div>
                        ` : ''}
                    </div>
                    
                    <div class="application-card-footer">
                        <button class="btn-view-application">View Details →</button>
                    </div>
                </div>
            `;
        }).join('');
    }

    function filterMyApplications() {
        renderMyApplications();
    }

    function updateApplicationsBadge() {
        const badge = document.getElementById('applicationsBadge');
        if (!badge) return;
        
        const pendingCount = myApplications.filter(app => app.status === 'pending').length;
        
        if (pendingCount > 0) {
            badge.textContent = pendingCount;
            badge.style.display = 'block';
        } else {
            badge.style.display = 'none';
        }
    }

    function viewMyApplicationDetail(applicationId) {
        const app = myApplications.find(a => a.id === applicationId);
        if (!app) return;
        
        currentMyApplicationId = applicationId;
        
        // Update status card
        const statusIcon = document.getElementById('detailStatusIcon');
        const statusText = document.getElementById('detailStatusText');
        const statusSubtext = document.getElementById('detailStatusSubtext');
        
        if (app.status === 'pending') {
            statusIcon.textContent = '⏳';
            statusIcon.style.background = 'linear-gradient(135deg, #fbbf24, #f59e0b)';
            statusText.textContent = 'Pending Review';
            statusSubtext.textContent = 'The landlord is reviewing your application';
        } else if (app.status === 'approved') {
            statusIcon.textContent = '✅';
            statusIcon.style.background = 'linear-gradient(135deg, #22c55e, #16a34a)';
            statusText.textContent = 'Application Approved!';
            statusSubtext.textContent = 'The landlord approved your application';
        } else {
            statusIcon.textContent = '❌';
            statusIcon.style.background = 'linear-gradient(135deg, #ef4444, #dc2626)';
            statusText.textContent = 'Application Rejected';
            statusSubtext.textContent = 'Unfortunately, your application was not approved';
        }
        
        // Property Info
        document.getElementById('myDetailPropertyTitle').textContent = app.property_title;
        document.getElementById('myDetailPropertyAddress').textContent = app.property_address;
        document.getElementById('myDetailPropertyRent').textContent = `₱${parseInt(app.property_rent).toLocaleString()}/mo`;
        document.getElementById('myDetailLandlordName').textContent = app.landlord_name;
        
        // Application Info
        document.getElementById('myDetailAppliedDate').textContent = new Date(app.applied_at).toLocaleDateString('en-US', {
            month: 'long',
            day: 'numeric',
            year: 'numeric'
        });
        document.getElementById('myDetailEmployment').textContent = capitalizeFirst(app.employment_status);
        document.getElementById('myDetailIncome').textContent = app.monthly_income ? 
            `₱${parseInt(app.monthly_income).toLocaleString()}` : 'Not provided';
        document.getElementById('myDetailMoveIn').textContent = app.move_in_date ? 
            new Date(app.move_in_date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : 
            'Not specified';
        
        const messageSection = document.getElementById('myDetailMessageSection');
        if (app.message) {
            messageSection.style.display = 'block';
            document.getElementById('myDetailMessage').textContent = app.message;
        } else {
            messageSection.style.display = 'none';
        }
        
        // Landlord Feedback
        const feedbackSection = document.getElementById('landlordFeedbackSection');
        if (app.status !== 'pending') {
            feedbackSection.style.display = 'block';
            document.getElementById('myDetailReviewedDate').textContent = app.reviewed_at ? 
                new Date(app.reviewed_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : 
                'Not available';
            
            const notesSection = document.getElementById('myDetailNotesSection');
            if (app.landlord_notes) {
                notesSection.style.display = 'block';
                document.getElementById('myDetailLandlordNotes').textContent = app.landlord_notes;
            } else {
                notesSection.style.display = 'none';
            }
        } else {
            feedbackSection.style.display = 'none';
        }
        
        document.getElementById('myApplicationDetailModal').classList.add('active');
    }

    function closeMyApplicationDetail() {
        document.getElementById('myApplicationDetailModal').classList.remove('active');
        currentMyApplicationId = null;
    }

    // Auto-refresh applications every 30 seconds when panel is open
    setInterval(() => {
        const panel = document.getElementById('myApplicationsPanel');
        if (panel && panel.classList.contains('open')) {
            loadMyApplications();
        }
    }, 30000);

    // Make functions globally accessible
    window.openApplicationModal = openApplicationModal;
    window.closeApplicationModal = closeApplicationModal;
    window.toggleEmploymentFields = toggleEmploymentFields;
    window.validateIDUpload = validateIDUpload;
    window.submitApplication = submitApplication;
    window.openMessagesPanel = openMessagesPanel;
    window.closeMessagesPanel = closeMessagesPanel;
    window.openMessageFromProperty = openMessageFromProperty;   
    window.sendMessage = sendMessage;
    window.handleMessageKeydown = handleMessageKeydown;
    window.backToConversationsList = backToConversationsList;
    window.handleAttachmentSelect = handleAttachmentSelect;
    window.removeAttachmentPreview = removeAttachmentPreview;
    window.sendAttachment = sendAttachment;
    window.openImageModal = openImageModal;
    window.openMediaStorage = openMediaStorage;
    window.closeMediaStorage = closeMediaStorage;
    window.switchMediaTab = switchMediaTab;
    window.openApplicationModal = openApplicationModal;
    window.closeApplicationModal = closeApplicationModal;
    window.toggleEmploymentFields = toggleEmploymentFields;
    window.validateIDUpload = validateIDUpload;
    window.submitApplication = submitApplication;
    window.showSavedProperties = showSavedProperties;
    window.showMyApplications = showMyApplications;
    window.closeMyApplications = closeMyApplications;
    window.loadMyApplications = loadMyApplications;
    window.filterMyApplications = filterMyApplications;
    window.viewMyApplicationDetail = viewMyApplicationDetail;
    window.closeMyApplicationDetail = closeMyApplicationDetail;