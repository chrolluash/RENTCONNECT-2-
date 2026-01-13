// ==================== GLOBAL VARIABLES ====================

let uploadedPhotos = []; // Store uploaded photo files
let properties = []; // Store all properties
let propertyMap = null; // Leaflet map instance
let propertyMarker = null; // Map marker
let currentMapCenter = { lat: 14.3832, lng: 121.0409 }; // Default: Muntinlupa City
let previewMap = null; // Preview modal map
let editMap = null; // Edit modal map
let editMarker = null; // Edit map marker
let editMapCenter = { lat: 14.3832, lng: 121.0409 }; // Edit map center
let currentPreviewPhotos = []; // Current property photos in preview
let currentPreviewIndex = 0; // Current photo index in preview

// ==================== MESSAGING VARIABLES (Add after existing variables) ====================
let currentConversationId = null;
let currentTenantId = null;
let conversations = [];
let messages = [];
let messageCheckInterval = null;

let currentMediaTab = 'all';
let conversationMedia = { photos: [], documents: [], all: [] };

let allApplications = [];
let currentApplicationId = null;

// ==================== HELPER FUNCTION FOR PHOTO PATHS ====================

function getPhotoUrl(photoPath) {
    if (!photoPath) {
        console.warn('Empty photo path provided');
        return 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22400%22 height=%22300%22%3E%3Crect fill=%22%23E4EFE7%22 width=%22400%22 height=%22300%22/%3E%3Ctext x=%2250%25%22 y=%2250%25%22 font-size=%2248%22 text-anchor=%22middle%22 dy=%22.3em%22%3E🏠%3C/text%3E%3C/svg%3E';
    }
    
    console.log('🔍 DEBUG - Original path:', photoPath);
    
    // Convert to string and trim
    let cleanPath = String(photoPath).trim();
    
    // **Remove EVERYTHING after a colon (including :1, :2, etc.)**
    if (cleanPath.includes(':')) {
        cleanPath = cleanPath.split(':')[0];
        console.log('⚠️ Removed colon suffix, new path:', cleanPath);
    }
    
    // Remove any trailing numbers that might have been added
    cleanPath = cleanPath.replace(/:\d+$/, '');
    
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
    
    console.log('✅ Final URL:', finalPath);
    return finalPath;
}

// ==================== SIDEBAR TOGGLE ====================

function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    const mainContent = document.querySelector('.main-content');
    
    sidebar.classList.toggle('open');
    sidebar.classList.toggle('closed');
    mainContent.classList.toggle('expanded');
}

// ==================== SECTION NAVIGATION ====================

function showSection(sectionName) {
    // Hide all sections
    const sections = document.querySelectorAll('.content-section');
    sections.forEach(section => section.classList.remove('active'));
    
    // Show selected section
    const targetSection = document.getElementById(`${sectionName}-section`);
    if (targetSection) {
        targetSection.classList.add('active');
    }
    
    // Initialize map when showing list property section
    if (sectionName === 'list-property') {
        // Wait for DOM to fully render the section
        setTimeout(() => {
            const mapContainer = document.getElementById('propertyMap');
            if (mapContainer) {
                initializeMap();
            } else {
                console.error('Map container still not found after delay');
            }
        }, 200);
    }
    
    // Update page title
    const titles = {
        'dashboard': 'Dashboard',
        'properties': 'My Properties',
        'list-property': 'List a Property',
        'profile': 'My Profile'
    };
    
    const pageTitle = document.querySelector('.page-title');
    if (pageTitle && titles[sectionName]) {
        pageTitle.textContent = titles[sectionName];
    }
    
    // Update active nav item
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => item.classList.remove('active'));
    
    const activeNav = document.querySelector(`.nav-item[onclick*="${sectionName}"]`);
    if (activeNav) {
        activeNav.classList.add('active');
    }
    
    // Close sidebar on mobile after navigation
    if (window.innerWidth <= 1024) {
        const sidebar = document.getElementById('sidebar');
        sidebar.classList.remove('open');
        sidebar.classList.add('closed');
    }
}

// ==================== MAP FUNCTIONS ====================

function initializeMap() {
    // Check if Leaflet is loaded
    if (typeof L === 'undefined') {
        console.error('Leaflet library not loaded!');
        alert('Map library failed to load. Please refresh the page.');
        return;
    }
    
    // Check if map container exists
    const mapContainer = document.getElementById('propertyMap');
    if (!mapContainer) {
        console.error('Map container not found!');
        return;
    }
    
    // Remove existing map if any
    if (propertyMap) {
        propertyMap.remove();
        propertyMap = null;
    }
    
    try {
        // Initialize map centered on Muntinlupa
        propertyMap = L.map('propertyMap').setView([currentMapCenter.lat, currentMapCenter.lng], 13);
        
        // Add OpenStreetMap tiles
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors',
            maxZoom: 19
        }).addTo(propertyMap);
        
        // Add click event to map
        propertyMap.on('click', function(e) {
            const { lat, lng } = e.latlng;
            moveMarker(lat, lng);
        });
        
        // Force map to resize properly
        setTimeout(() => {
            propertyMap.invalidateSize();
        }, 100);
        
        console.log('✅ Map initialized successfully');
    } catch (error) {
        console.error('Map initialization error:', error);
        alert('Failed to initialize map. Please refresh the page.');
    }
}

function searchLocation() {
    const searchQuery = document.getElementById('locationSearch').value.trim();
    
    if (!searchQuery) {
        alert('⚠️ Please enter a location to search');
        return;
    }
    
    // Show loading
    const searchBtn = document.querySelector('.btn-search-location');
    const originalText = searchBtn.innerHTML;
    searchBtn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><path d="M12 6v6l4 2"></path></svg> Searching...';
    searchBtn.disabled = true;
    
    // Use our PHP proxy to avoid CORS issues
    const url = `/RENTCONNECT(2)/functions/landlord_f/geocode.php?q=${encodeURIComponent(searchQuery)}`;
    
    fetch(url)
        .then(response => response.json())
        .then(result => {
            if (result.success && result.data && result.data.length > 0) {
                const location = result.data[0];
                const lat = parseFloat(location.lat);
                const lng = parseFloat(location.lon);
                
                // Move map to location
                propertyMap.setView([lat, lng], 16);
                currentMapCenter = { lat, lng };
                
                // Add/move marker
                moveMarker(lat, lng);
                
                // Update address field with found location
                if (location.display_name) {
                    document.getElementById('propertyAddress').value = location.display_name;
                }
                
                alert('✅ Location found! Click "Pin This Location" to confirm.');
            } else {
                alert('❌ Location not found. Please try a different search term.');
            }
        })
        .catch(error => {
            console.error('Geocoding error:', error);
            alert('❌ Failed to search location. Please try again.');
        })
        .finally(() => {
            searchBtn.innerHTML = originalText;
            searchBtn.disabled = false;
        });
}

function moveMarker(lat, lng) {
    if (propertyMarker) {
        propertyMarker.setLatLng([lat, lng]);
    } else {
        propertyMarker = L.marker([lat, lng], {
            draggable: true
        }).addTo(propertyMap);
        
        // Add drag event
        propertyMarker.on('dragend', function(e) {
            const pos = e.target.getLatLng();
            updateCoordinates(pos.lat, pos.lng);
        });
    }
    
    updateCoordinates(lat, lng);
}

function updateCoordinates(lat, lng) {
    currentMapCenter = { lat, lng };
    document.getElementById('coordsDisplay').textContent = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
    document.getElementById('mapCoordinates').classList.add('show');
}

function pinCurrentLocation() {
    if (!propertyMarker) {
        alert('⚠️ Please search for a location first or click on the map to place a marker');
        return;
    }
    
    const { lat, lng } = currentMapCenter;
    
    // Save coordinates to hidden fields
    document.getElementById('propertyLatitude').value = lat;
    document.getElementById('propertyLongitude').value = lng;
    
    // Update button style
    const pinBtn = document.querySelector('.btn-pin-location');
    pinBtn.classList.add('pinned');
    pinBtn.innerHTML = '✅ Location Pinned!';
    
    setTimeout(() => {
        pinBtn.innerHTML = '📍 Pin This Location';
    }, 2000);
    
    alert('✅ Location pinned successfully!');
}

// ==================== PHOTO UPLOAD HANDLING ====================

function handlePhotoUpload(event) {
    const files = Array.from(event.target.files);
    
    console.log('📸 handlePhotoUpload called with', files.length, 'files');
    
    // Limit to 8 photos total
    const remainingSlots = 8 - uploadedPhotos.length;
    if (remainingSlots <= 0) {
        alert('⚠️ Maximum 8 photos allowed');
        event.target.value = '';
        return;
    }
    
    const filesToAdd = files.slice(0, remainingSlots);
    console.log('📸 Adding', filesToAdd.length, 'files');
    
    // Validate and add each file
    let addedCount = 0;
    for (const file of filesToAdd) {
        // Check file size (max 5MB)
        if (file.size > 5 * 1024 * 1024) {
            alert(`⚠️ ${file.name} is too large. Maximum file size is 5MB.`);
            continue;
        }
        
        // Check file type
        if (!file.type.startsWith('image/')) {
            alert(`⚠️ ${file.name} is not an image file.`);
            continue;
        }
        
        uploadedPhotos.push(file);
        addedCount++;
        console.log('✅ Added:', file.name);
    }
    
    console.log('📸 Total photos now:', uploadedPhotos.length);
    
    if (addedCount > 0) {
        renderPhotoGrid();
    }
    
    event.target.value = ''; // Reset input
}

function renderPhotoGrid() {
    const photoGrid = document.getElementById('photoGrid');
    
    if (!photoGrid) {
        console.error('❌ photoGrid element not found!');
        return;
    }
    
    console.log('🎨 Rendering', uploadedPhotos.length, 'photos');
    
    // Clear existing content
    photoGrid.innerHTML = '';
    
    if (uploadedPhotos.length === 0) {
        console.log('No photos to render');
        return;
    }
    
    uploadedPhotos.forEach((file, index) => {
        console.log(`📸 Processing photo ${index + 1}:`, file.name);
        
        const reader = new FileReader();
        
        reader.onload = (e) => {
            console.log(`✅ Photo ${index + 1} loaded successfully`);
            
            const photoItem = document.createElement('div');
            photoItem.className = 'photo-item';
            photoItem.innerHTML = `
                <img src="${e.target.result}" alt="Property photo ${index + 1}">
                <button type="button" class="photo-remove" onclick="removePhoto(${index})" title="Remove photo">×</button>
            `;
            photoGrid.appendChild(photoItem);
        };
        
        reader.onerror = (error) => {
            console.error(`❌ Error reading photo ${index + 1}:`, error);
        };
        
        reader.readAsDataURL(file);
    });
}

function removePhoto(index) {
    uploadedPhotos.splice(index, 1);
    renderPhotoGrid();
}

// ==================== PROPERTY FORM HANDLING ====================

async function handlePropertySubmit(event) {
    event.preventDefault();
    
    // Validate photos
    if (uploadedPhotos.length < 1) {
        alert('⚠️ Please upload at least 1 photo');
        return;
    }
    
    if (uploadedPhotos.length < 6) {
        if (!confirm(`You've only uploaded ${uploadedPhotos.length} photo(s). We recommend 6-8 photos for better visibility. Continue anyway?`)) {
            return;
        }
    }
    
    // Validate location pin
    const latitude = document.getElementById('propertyLatitude').value;
    const longitude = document.getElementById('propertyLongitude').value;
    
    if (!latitude || !longitude) {
        alert('⚠️ Please pin your property location on the map');
        return;
    }
    
    // Get form values
    const formData = new FormData();
    formData.append('title', document.getElementById('propertyTitle').value.trim());
    formData.append('type', document.getElementById('propertyType').value);
    formData.append('rent', document.getElementById('propertyRent').value);
    formData.append('bedrooms', document.getElementById('propertyBedrooms').value);
    formData.append('bathrooms', document.getElementById('propertyBathrooms').value);
    formData.append('area', document.getElementById('propertyArea').value);
    formData.append('address', document.getElementById('propertyAddress').value.trim());
    formData.append('description', document.getElementById('propertyDescription').value.trim());
    formData.append('latitude', latitude);
    formData.append('longitude', longitude);
    
    // Append photos
    uploadedPhotos.forEach((photo, index) => {
        formData.append('photos[]', photo);
    });
    
    // Show loading state
    const submitBtn = event.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    submitBtn.textContent = 'Listing Property...';
    submitBtn.disabled = true;
    
    try {
        // Send to backend API
        const response = await fetch('/RENTCONNECT(2)/functions/landlord_f/save_property.php', {
            method: 'POST',
            body: formData
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const responseText = await response.text();
        console.log('Raw response:', responseText);
        
        let result;
        try {
            result = JSON.parse(responseText);
        } catch (parseError) {
            console.error('JSON parse error:', parseError);
            console.error('Response text:', responseText);
            throw new Error('Invalid JSON response from server');
        }
        
        if (result.success) {
            alert('✅ Property listed successfully!');
            resetPropertyForm();
            showSection('properties');
            loadProperties(); // Refresh the properties list from database
        } else {
            alert(`❌ Failed to list property: ${result.message}`);
        }
        
    } catch (error) {
        console.error('Property listing error:', error);
        alert('❌ Failed to list property. Please try again.');
    } finally {
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
}

function resetPropertyForm() {
    document.getElementById('propertyForm').reset();
    uploadedPhotos = [];
    renderPhotoGrid();
    
    // Reset map
    if (propertyMarker) {
        propertyMap.removeLayer(propertyMarker);
        propertyMarker = null;
    }
    document.getElementById('propertyLatitude').value = '';
    document.getElementById('propertyLongitude').value = '';
    document.getElementById('mapCoordinates').classList.remove('show');
    document.querySelector('.btn-pin-location').classList.remove('pinned');
    
    // Reset map view to Muntinlupa
    if (propertyMap) {
        propertyMap.setView([14.3832, 121.0409], 13);
    }
}

// ==================== LOAD AND DISPLAY PROPERTIES ====================

async function loadProperties() {
    const propertiesList = document.getElementById('propertiesList');
    const emptyState = document.getElementById('emptyPropertiesState');
    
    try {
        // Fetch properties from database
        const response = await fetch('/RENTCONNECT(2)/functions/landlord_f/get_properties.php');
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const result = await response.json();
        
        if (!result.success) {
            throw new Error(result.message);
        }
        
        properties = result.properties || [];
        
        if (properties.length === 0) {
            propertiesList.style.display = 'none';
            emptyState.style.display = 'block';
            return;
        }
        
        propertiesList.style.display = 'grid';
        emptyState.style.display = 'none';
        propertiesList.innerHTML = '';
        
        properties.forEach(property => {
            const card = createPropertyCard(property);
            propertiesList.appendChild(card);
        });
        
    } catch (error) {
        console.error('Error loading properties:', error);
        propertiesList.style.display = 'none';
        emptyState.style.display = 'block';
    }
}

function createPropertyCard(property) {
    const card = document.createElement('div');
    card.className = 'property-card';
    
    // Create images section
    let imagesHTML = '';
    if (property.photos && property.photos.length > 0) {
        imagesHTML = `
            <div class="property-card-images" onclick="viewPropertyDetails(${property.id})">
                <div class="images-scroll-container">
                    ${property.photos.map((photo, index) => {
                        const photoUrl = getPhotoUrl(photo);  // ✅ Use the helper
                        return `
                            <div class="property-image-item">
                                <img src="${photoUrl}" 
                                     alt="${property.title} - Photo ${index + 1}" 
                                     onerror="this.src='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22400%22 height=%22300%22%3E%3Crect fill=%22%23E4EFE7%22 width=%22400%22 height=%22300%22/%3E%3Ctext x=%2250%25%22 y=%2250%25%22 font-size=%2248%22 text-anchor=%22middle%22 dy=%22.3em%22%3E🏠%3C/text%3E%3C/svg%3E';">
                            </div>
                        `;
                    }).join('')}
                </div>
                <div class="image-counter">📸 ${property.photos.length} photo${property.photos.length > 1 ? 's' : ''}</div>
            </div>
        `;
    } else {
        // Default placeholder if no photos
        imagesHTML = `
            <div class="property-card-images" onclick="viewPropertyDetails(${property.id})">
                <div class="images-scroll-container">
                    <div class="property-image-item" style="display: flex; align-items: center; justify-content: center; background: var(--border-color);">
                        <span style="font-size: 48px; opacity: 0.3;">🏠</span>
                    </div>
                </div>
            </div>
        `;
    }
    
    card.innerHTML = `
        ${imagesHTML}
        <div class="property-card-content">
            <div class="property-card-header" onclick="viewPropertyDetails(${property.id})" style="cursor: pointer;">
                <div>
                    <h3 class="property-card-title">${property.title}</h3>
                    <span class="property-card-type">${capitalizeFirst(property.type)}</span>
                </div>
            </div>
            <div class="property-card-price" onclick="viewPropertyDetails(${property.id})" style="cursor: pointer;">₱${parseInt(property.rent).toLocaleString()}/mo</div>
            <div class="property-card-details" onclick="viewPropertyDetails(${property.id})" style="cursor: pointer;">
                <span class="property-detail">🛏️ ${property.bedrooms} Bed${property.bedrooms > 1 ? 's' : ''}</span>
                <span class="property-detail">🚿 ${property.bathrooms} Bath${property.bathrooms > 1 ? 's' : ''}</span>
                <span class="property-detail">📐 ${property.area} sqm</span>
            </div>
            <div class="property-card-location" onclick="viewPropertyDetails(${property.id})" style="cursor: pointer;">📍 ${property.address}</div>
            <div class="property-card-actions">
                <button class="btn-edit" onclick="event.stopPropagation(); editProperty(${property.id})">✏️ Edit</button>
                <button class="btn-delete" onclick="event.stopPropagation(); deleteProperty(${property.id})">🗑️ Delete</button>
            </div>
        </div>
    `;
    
    return card;
}

function capitalizeFirst(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
}

function viewPropertyDetails(propertyId) {
    console.log('Opening preview for property:', propertyId);
    
    const property = properties.find(p => p.id === propertyId);
    if (!property) {
        console.error('Property not found:', propertyId);
        alert('Property not found');
        return;
    }
    
    console.log('Property found:', property);
    
    // Populate preview modal
    document.getElementById('previewTitle').textContent = property.title;
    document.getElementById('previewType').textContent = capitalizeFirst(property.type);
    document.getElementById('previewPrice').textContent = `₱${parseInt(property.rent).toLocaleString()}/mo`;
    document.getElementById('previewBeds').textContent = property.bedrooms;
    document.getElementById('previewBedsPlural').textContent = property.bedrooms > 1 ? 's' : '';
    document.getElementById('previewBaths').textContent = property.bathrooms;
    document.getElementById('previewBathsPlural').textContent = property.bathrooms > 1 ? 's' : '';
    document.getElementById('previewArea').textContent = property.area;
    document.getElementById('previewAddress').textContent = property.address;
    document.getElementById('previewDescription').textContent = property.description;
    
    // Set status badge
    const statusBadge = document.getElementById('previewStatus');
    const status = property.status || 'available';
    statusBadge.textContent = capitalizeFirst(status);
    statusBadge.className = `preview-status ${status}`;
    
    // Load photos
    currentPreviewPhotos = property.photos || [];
    currentPreviewIndex = 0;
    
    console.log('Loading photos:', currentPreviewPhotos.length);
    
    if (currentPreviewPhotos.length > 0) {
        loadPreviewPhoto(0);
        loadPreviewThumbnails();
    } else {
        // Show placeholder
        document.getElementById('previewMainImg').src = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22800%22 height=%22500%22%3E%3Crect fill=%22%23E4EFE7%22 width=%22800%22 height=%22500%22/%3E%3Ctext x=%2250%25%22 y=%2250%25%22 font-size=%2272%22 text-anchor=%22middle%22 dy=%22.3em%22%3E🏠%3C/text%3E%3C/svg%3E';
        document.getElementById('previewPhotoIndex').textContent = '0';
        document.getElementById('previewPhotoTotal').textContent = '0';
        document.getElementById('previewThumbnails').innerHTML = '';
    }
    
    // Show modal FIRST
    const modal = document.getElementById('propertyPreviewModal');
    if (modal) {
        modal.classList.add('active');
        console.log('Modal opened');
    } else {
        console.error('Modal element not found!');
    }
    
    // Initialize preview map after modal is visible
    setTimeout(() => {
        initializePreviewMap(property.latitude, property.longitude);
    }, 300);
}

function loadPreviewPhoto(index) {
    if (index < 0 || index >= currentPreviewPhotos.length) return;
    
    currentPreviewIndex = index;
    const photoUrl = getPhotoUrl(currentPreviewPhotos[index]);  // ✅ Use the helper
    
    document.getElementById('previewMainImg').src = photoUrl;
    document.getElementById('previewPhotoIndex').textContent = index + 1;
    document.getElementById('previewPhotoTotal').textContent = currentPreviewPhotos.length;
    
    // Update active thumbnail
    document.querySelectorAll('.preview-thumbnail').forEach((thumb, i) => {
        thumb.classList.toggle('active', i === index);
    });
}

function loadPreviewThumbnails() {
    const container = document.getElementById('previewThumbnails');
    container.innerHTML = '';
    
    currentPreviewPhotos.forEach((photo, index) => {
        const photoUrl = getPhotoUrl(photo);  // ✅ Use the helper
        const thumb = document.createElement('div');
        thumb.className = `preview-thumbnail ${index === 0 ? 'active' : ''}`;
        thumb.innerHTML = `<img src="${photoUrl}" alt="Thumbnail ${index + 1}">`;
        thumb.onclick = () => loadPreviewPhoto(index);
        container.appendChild(thumb);
    });
}

function prevPreviewPhoto() {
    const newIndex = currentPreviewIndex - 1;
    if (newIndex >= 0) {
        loadPreviewPhoto(newIndex);
    } else {
        loadPreviewPhoto(currentPreviewPhotos.length - 1); // Loop to last
    }
}

function nextPreviewPhoto() {
    const newIndex = currentPreviewIndex + 1;
    if (newIndex < currentPreviewPhotos.length) {
        loadPreviewPhoto(newIndex);
    } else {
        loadPreviewPhoto(0); // Loop to first
    }
}

function initializePreviewMap(latitude, longitude) {
    const mapContainer = document.getElementById('previewMapContainer');
    
    if (!mapContainer) return;
    
    // Remove existing map
    if (previewMap) {
        previewMap.remove();
        previewMap = null;
    }
    
    // Check if coordinates exist
    if (!latitude || !longitude) {
        mapContainer.innerHTML = '<div style="display: flex; align-items: center; justify-content: center; height: 100%; background: var(--border-color); border-radius: 12px;"><p style="color: var(--text-primary); opacity: 0.5;">📍 Location not specified</p></div>';
        return;
    }
    
    try {
        // Initialize map
        previewMap = L.map('previewMapContainer').setView([latitude, longitude], 15);
        
        // Add tiles
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors',
            maxZoom: 19
        }).addTo(previewMap);
        
        // Add marker
        L.marker([latitude, longitude]).addTo(previewMap);
        
        // Fix map display
        setTimeout(() => {
            previewMap.invalidateSize();
        }, 100);
    } catch (error) {
        console.error('Preview map error:', error);
    }
}

function closePreviewModal() {
    document.getElementById('propertyPreviewModal').classList.remove('active');
    
    // Clean up preview map
    if (previewMap) {
        previewMap.remove();
        previewMap = null;
    }
}

function editProperty(propertyId) {
    const property = properties.find(p => p.id === propertyId);
    if (!property) {
        alert('Property not found');
        return;
    }
    
    // Populate edit form with property data
    document.getElementById('editPropertyId').value = property.id;
    document.getElementById('editPropertyTitle').value = property.title;
    document.getElementById('editPropertyType').value = property.type;
    document.getElementById('editPropertyRent').value = property.rent;
    document.getElementById('editPropertyBedrooms').value = property.bedrooms;
    document.getElementById('editPropertyBathrooms').value = property.bathrooms;
    document.getElementById('editPropertyArea').value = property.area;
    document.getElementById('editPropertyAddress').value = property.address;
    document.getElementById('editPropertyDescription').value = property.description;
    document.getElementById('editPropertyStatus').value = property.status || 'available';
    document.getElementById('editPropertyLatitude').value = property.latitude || '';
    document.getElementById('editPropertyLongitude').value = property.longitude || '';
    
    // Open modal
    document.getElementById('editPropertyModal').classList.add('active');
    
    // Initialize edit map after modal opens
    setTimeout(() => {
        initializeEditMap(property.latitude, property.longitude);
    }, 300);
}

function initializeEditMap(latitude, longitude) {
    const mapContainer = document.getElementById('editPropertyMap');
    if (!mapContainer) {
        console.error('Edit map container not found');
        return;
    }
    
    // Remove existing map
    if (editMap) {
        editMap.remove();
        editMap = null;
    }
    
    // Use existing coordinates or default to Muntinlupa
    const lat = latitude || 14.3832;
    const lng = longitude || 121.0409;
    editMapCenter = { lat, lng };
    
    try {
        editMap = L.map('editPropertyMap').setView([lat, lng], 15);
        
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors',
            maxZoom: 19
        }).addTo(editMap);
        
        // Add existing marker if coordinates exist
        if (latitude && longitude) {
            editMarker = L.marker([lat, lng], { draggable: true }).addTo(editMap);
            
            editMarker.on('dragend', function(e) {
                const pos = e.target.getLatLng();
                updateEditCoordinates(pos.lat, pos.lng);
            });
            
            updateEditCoordinates(lat, lng);
            document.getElementById('editPinBtn').classList.add('pinned');
            document.getElementById('editPinBtn').innerHTML = '✅ Location Pinned';
        }
        
        // Add click event
        editMap.on('click', function(e) {
            const { lat, lng } = e.latlng;
            moveEditMarker(lat, lng);
        });
        
        setTimeout(() => {
            editMap.invalidateSize();
        }, 100);
        
        console.log('✅ Edit map initialized');
    } catch (error) {
        console.error('Edit map error:', error);
    }
}

function searchEditLocation() {
    const searchQuery = document.getElementById('editLocationSearch').value.trim();
    
    if (!searchQuery) {
        alert('⚠️ Please enter a location to search');
        return;
    }

    // Show loading
    const searchBtn = document.querySelector('.btn-search-location');
    const originalText = searchBtn.innerHTML;
    searchBtn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><path d="M12 6v6l4 2"></path></svg> Searching...';
    searchBtn.disabled = true;
    
    // Use our PHP proxy to avoid CORS issues
    const url = `/RENTCONNECT(2)/functions/landlord_f/geocode.php?q=${encodeURIComponent(searchQuery)}`;
    
    fetch(url)
        .then(response => response.json())
        .then(result => {
            if (result.success && result.data && result.data.length > 0) {
                const location = result.data[0];
                const lat = parseFloat(location.lat);
                const lng = parseFloat(location.lon);
                
                // Move map to location
                propertyMap.setView([lat, lng], 16);
                currentMapCenter = { lat, lng };
                
                // Add/move marker
                moveMarker(lat, lng);
                
                // Update address field with found location
                if (location.display_name) {
                    document.getElementById('propertyAddress').value = location.display_name;
                }
                
                alert('✅ Location found! Click "Pin This Location" to confirm.');
            } else {
                alert('❌ Location not found. Please try a different search term.');
            }
        })
        .catch(error => {
            console.error('Geocoding error:', error);
            alert('❌ Failed to search location. Please try again.');
        })
        .finally(() => {
            searchBtn.innerHTML = originalText;
            searchBtn.disabled = false;
        });
}

function moveMarker(lat, lng) {
    if (propertyMarker) {
        propertyMarker.setLatLng([lat, lng]);
    } else {
        propertyMarker = L.marker([lat, lng], {
            draggable: true
        }).addTo(propertyMap);
        
        // Add drag event
        propertyMarker.on('dragend', function(e) {
            const pos = e.target.getLatLng();
            updateCoordinates(pos.lat, pos.lng);
        });
    }
    
    updateCoordinates(lat, lng);
}

function updateCoordinates(lat, lng) {
    currentMapCenter = { lat, lng };
    document.getElementById('coordsDisplay').textContent = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
    document.getElementById('mapCoordinates').classList.add('show');
}

function pinCurrentLocation() {
    if (!propertyMarker) {
        alert('⚠️ Please search for a location first or click on the map to place a marker');
        return;
    }
    
    const { lat, lng } = currentMapCenter;
    
    // Save coordinates to hidden fields
    document.getElementById('propertyLatitude').value = lat;
    document.getElementById('propertyLongitude').value = lng;
    
    // Update button style
    const pinBtn = document.querySelector('.btn-pin-location');
    pinBtn.classList.add('pinned');
    pinBtn.innerHTML = '✅ Location Pinned!';
    
    setTimeout(() => {
        pinBtn.innerHTML = '📍 Pin This Location';
    }, 2000);
    
    alert('✅ Location pinned successfully!');
}

// ==================== PHOTO UPLOAD HANDLING ====================

function handlePhotoUpload(event) {
    const files = Array.from(event.target.files);
    
    // Limit to 8 photos total
    const remainingSlots = 8 - uploadedPhotos.length;
    if (remainingSlots <= 0) {
        alert('⚠️ Maximum 8 photos allowed');
        return;
    }
    
    const filesToAdd = files.slice(0, remainingSlots);
    
    // Validate each file
    for (const file of filesToAdd) {
        // Check file size (max 5MB)
        if (file.size > 5 * 1024 * 1024) {
            alert(`⚠️ ${file.name} is too large. Maximum file size is 5MB.`);
            continue;
        }
        
        // Check file type
        if (!file.type.startsWith('image/')) {
            alert(`⚠️ ${file.name} is not an image file.`);
            continue;
        }
        
        uploadedPhotos.push(file);
    }
    
    renderPhotoGrid();
    event.target.value = ''; // Reset input
}

function renderPhotoGrid() {
    const photoGrid = document.getElementById('photoGrid');
    photoGrid.innerHTML = '';
    
    uploadedPhotos.forEach((file, index) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const photoItem = document.createElement('div');
            photoItem.className = 'photo-item';
            photoItem.innerHTML = `
                <img src="${e.target.result}" alt="Property photo ${index + 1}">
                <button type="button" class="photo-remove" onclick="removePhoto(${index})" title="Remove photo">×</button>
            `;
            photoGrid.appendChild(photoItem);
        };
        reader.readAsDataURL(file);
    });
}

function removePhoto(index) {
    uploadedPhotos.splice(index, 1);
    renderPhotoGrid();
}

// ==================== PROPERTY FORM HANDLING ====================

async function handlePropertySubmit(event) {
    event.preventDefault();
    
    // Validate photos
    if (uploadedPhotos.length < 1) {
        alert('⚠️ Please upload at least 1 photo');
        return;
    }
    
    if (uploadedPhotos.length < 6) {
        if (!confirm(`You've only uploaded ${uploadedPhotos.length} photo(s). We recommend 6-8 photos for better visibility. Continue anyway?`)) {
            return;
        }
    }
    
    // Validate location pin
    const latitude = document.getElementById('propertyLatitude').value;
    const longitude = document.getElementById('propertyLongitude').value;
    
    if (!latitude || !longitude) {
        alert('⚠️ Please pin your property location on the map');
        return;
    }
    
    // Get form values
    const formData = new FormData();
    formData.append('title', document.getElementById('propertyTitle').value.trim());
    formData.append('type', document.getElementById('propertyType').value);
    formData.append('rent', document.getElementById('propertyRent').value);
    formData.append('bedrooms', document.getElementById('propertyBedrooms').value);
    formData.append('bathrooms', document.getElementById('propertyBathrooms').value);
    formData.append('area', document.getElementById('propertyArea').value);
    formData.append('address', document.getElementById('propertyAddress').value.trim());
    formData.append('description', document.getElementById('propertyDescription').value.trim());
    formData.append('latitude', latitude);
    formData.append('longitude', longitude);
    
    // Append photos
    uploadedPhotos.forEach((photo, index) => {
        formData.append('photos[]', photo);
    });
    
    // Show loading state
    const submitBtn = event.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    submitBtn.textContent = 'Listing Property...';
    submitBtn.disabled = true;
    
    try {
        // Send to backend API
        const response = await fetch('/RENTCONNECT(2)/functions/landlord_f/save_property.php', {
            method: 'POST',
            body: formData
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const responseText = await response.text();
        console.log('Raw response:', responseText);
        
        let result;
        try {
            result = JSON.parse(responseText);
        } catch (parseError) {
            console.error('JSON parse error:', parseError);
            console.error('Response text:', responseText);
            throw new Error('Invalid JSON response from server');
        }
        
        if (result.success) {
            alert('✅ Property listed successfully!');
            resetPropertyForm();
            showSection('properties');
            loadProperties(); // Refresh the properties list from database
        } else {
            alert(`❌ Failed to list property: ${result.message}`);
        }
        
    } catch (error) {
        console.error('Property listing error:', error);
        alert('❌ Failed to list property. Please try again.');
    } finally {
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
}

function resetPropertyForm() {
    document.getElementById('propertyForm').reset();
    uploadedPhotos = [];
    renderPhotoGrid();
    
    // Reset map
    if (propertyMarker) {
        propertyMap.removeLayer(propertyMarker);
        propertyMarker = null;
    }
    document.getElementById('propertyLatitude').value = '';
    document.getElementById('propertyLongitude').value = '';
    document.getElementById('mapCoordinates').classList.remove('show');
    document.querySelector('.btn-pin-location').classList.remove('pinned');
    
    // Reset map view to Muntinlupa
    if (propertyMap) {
        propertyMap.setView([14.3832, 121.0409], 13);
    }
}

// ==================== LOAD AND DISPLAY PROPERTIES ====================

async function loadProperties() {
    const propertiesList = document.getElementById('propertiesList');
    const emptyState = document.getElementById('emptyPropertiesState');
    
    try {
        // Fetch properties from database
        const response = await fetch('/RENTCONNECT(2)/functions/landlord_f/get_properties.php');
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const result = await response.json();
        
        if (!result.success) {
            throw new Error(result.message);
        }
        
        properties = result.properties || [];
        
        if (properties.length === 0) {
            propertiesList.style.display = 'none';
            emptyState.style.display = 'block';
            return;
        }
        
        propertiesList.style.display = 'grid';
        emptyState.style.display = 'none';
        propertiesList.innerHTML = '';
        
        properties.forEach(property => {
            const card = createPropertyCard(property);
            propertiesList.appendChild(card);
        });
        
    } catch (error) {
        console.error('Error loading properties:', error);
        propertiesList.style.display = 'none';
        emptyState.style.display = 'block';
    }
}

function capitalizeFirst(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
}

function viewPropertyDetails(propertyId) {
    console.log('Opening preview for property:', propertyId);
    
    const property = properties.find(p => p.id === propertyId);
    if (!property) {
        console.error('Property not found:', propertyId);
        alert('Property not found');
        return;
    }
    
    console.log('Property found:', property);
    
    // Populate preview modal
    document.getElementById('previewTitle').textContent = property.title;
    document.getElementById('previewType').textContent = capitalizeFirst(property.type);
    document.getElementById('previewPrice').textContent = `₱${parseInt(property.rent).toLocaleString()}/mo`;
    document.getElementById('previewBeds').textContent = property.bedrooms;
    document.getElementById('previewBedsPlural').textContent = property.bedrooms > 1 ? 's' : '';
    document.getElementById('previewBaths').textContent = property.bathrooms;
    document.getElementById('previewBathsPlural').textContent = property.bathrooms > 1 ? 's' : '';
    document.getElementById('previewArea').textContent = property.area;
    document.getElementById('previewAddress').textContent = property.address;
    document.getElementById('previewDescription').textContent = property.description;
    
    // Set status badge
    const statusBadge = document.getElementById('previewStatus');
    const status = property.status || 'available';
    statusBadge.textContent = capitalizeFirst(status);
    statusBadge.className = `preview-status ${status}`;
    
    // Load photos
    currentPreviewPhotos = property.photos || [];
    currentPreviewIndex = 0;
    
    console.log('Loading photos:', currentPreviewPhotos.length);
    
    if (currentPreviewPhotos.length > 0) {
        loadPreviewPhoto(0);
        loadPreviewThumbnails();
    } else {
        // Show placeholder
        document.getElementById('previewMainImg').src = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22800%22 height=%22500%22%3E%3Crect fill=%22%23E4EFE7%22 width=%22800%22 height=%22500%22/%3E%3Ctext x=%2250%25%22 y=%2250%25%22 font-size=%2272%22 text-anchor=%22middle%22 dy=%22.3em%22%3E🏠%3C/text%3E%3C/svg%3E';
        document.getElementById('previewPhotoIndex').textContent = '0';
        document.getElementById('previewPhotoTotal').textContent = '0';
        document.getElementById('previewThumbnails').innerHTML = '';
    }
    
    // Show modal FIRST
    const modal = document.getElementById('propertyPreviewModal');
    if (modal) {
        modal.classList.add('active');
        console.log('Modal opened');
    } else {
        console.error('Modal element not found!');
    }
    
    // Initialize preview map after modal is visible
    setTimeout(() => {
        initializePreviewMap(property.latitude, property.longitude);
    }, 300);
}

function prevPreviewPhoto() {
    const newIndex = currentPreviewIndex - 1;
    if (newIndex >= 0) {
        loadPreviewPhoto(newIndex);
    } else {
        loadPreviewPhoto(currentPreviewPhotos.length - 1); // Loop to last
    }
}

function nextPreviewPhoto() {
    const newIndex = currentPreviewIndex + 1;
    if (newIndex < currentPreviewPhotos.length) {
        loadPreviewPhoto(newIndex);
    } else {
        loadPreviewPhoto(0); // Loop to first
    }
}

function initializePreviewMap(latitude, longitude) {
    const mapContainer = document.getElementById('previewMapContainer');
    
    if (!mapContainer) return;
    
    // Remove existing map
    if (previewMap) {
        previewMap.remove();
        previewMap = null;
    }
    
    // Check if coordinates exist
    if (!latitude || !longitude) {
        mapContainer.innerHTML = '<div style="display: flex; align-items: center; justify-content: center; height: 100%; background: var(--border-color); border-radius: 12px;"><p style="color: var(--text-primary); opacity: 0.5;">📍 Location not specified</p></div>';
        return;
    }
    
    try {
        // Initialize map
        previewMap = L.map('previewMapContainer').setView([latitude, longitude], 15);
        
        // Add tiles
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors',
            maxZoom: 19
        }).addTo(previewMap);
        
        // Add marker
        L.marker([latitude, longitude]).addTo(previewMap);
        
        // Fix map display
        setTimeout(() => {
            previewMap.invalidateSize();
        }, 100);
    } catch (error) {
        console.error('Preview map error:', error);
    }
}

function closePreviewModal() {
    document.getElementById('propertyPreviewModal').classList.remove('active');
    
    // Clean up preview map
    if (previewMap) {
        previewMap.remove();
        previewMap = null;
    }
}

function editProperty(propertyId) {
    const property = properties.find(p => p.id === propertyId);
    if (!property) {
        alert('Property not found');
        return;
    }
    
    // Populate edit form with property data
    document.getElementById('editPropertyId').value = property.id;
    document.getElementById('editPropertyTitle').value = property.title;
    document.getElementById('editPropertyType').value = property.type;
    document.getElementById('editPropertyRent').value = property.rent;
    document.getElementById('editPropertyBedrooms').value = property.bedrooms;
    document.getElementById('editPropertyBathrooms').value = property.bathrooms;
    document.getElementById('editPropertyArea').value = property.area;
    document.getElementById('editPropertyAddress').value = property.address;
    document.getElementById('editPropertyDescription').value = property.description;
    document.getElementById('editPropertyStatus').value = property.status || 'available';
    document.getElementById('editPropertyLatitude').value = property.latitude || '';
    document.getElementById('editPropertyLongitude').value = property.longitude || '';
    
    // Open modal
    document.getElementById('editPropertyModal').classList.add('active');
    
    // Initialize edit map after modal opens
    setTimeout(() => {
        initializeEditMap(property.latitude, property.longitude);
    }, 300);
}

function initializeEditMap(latitude, longitude) {
    const mapContainer = document.getElementById('editPropertyMap');
    if (!mapContainer) {
        console.error('Edit map container not found');
        return;
    }
    
    // Remove existing map
    if (editMap) {
        editMap.remove();
        editMap = null;
    }
    
    // Use existing coordinates or default to Muntinlupa
    const lat = latitude || 14.3832;
    const lng = longitude || 121.0409;
    editMapCenter = { lat, lng };
    
    try {
        editMap = L.map('editPropertyMap').setView([lat, lng], 15);
        
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors',
            maxZoom: 19
        }).addTo(editMap);
        
        // Add existing marker if coordinates exist
        if (latitude && longitude) {
            editMarker = L.marker([lat, lng], { draggable: true }).addTo(editMap);
            
            editMarker.on('dragend', function(e) {
                const pos = e.target.getLatLng();
                updateEditCoordinates(pos.lat, pos.lng);
            });
            
            updateEditCoordinates(lat, lng);
            document.getElementById('editPinBtn').classList.add('pinned');
            document.getElementById('editPinBtn').innerHTML = '✅ Location Pinned';
        }
        
        // Add click event
        editMap.on('click', function(e) {
            const { lat, lng } = e.latlng;
            moveEditMarker(lat, lng);
        });
        
        setTimeout(() => {
            editMap.invalidateSize();
        }, 100);
        
        console.log('✅ Edit map initialized');
    } catch (error) {
        console.error('Edit map error:', error);
    }
}

function searchEditLocation() {
    const searchQuery = document.getElementById('editLocationSearch').value.trim();
    
    if (!searchQuery) {
        alert('⚠️ Please enter a location to search');
        return;
    }
    
    const searchBtn = event.target;
    const originalHTML = searchBtn.innerHTML;
    searchBtn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><path d="M12 6v6l4 2"></path></svg> Searching...';
    searchBtn.disabled = true;
    
    // Use our PHP proxy to avoid CORS issues
    const url = `/RENTCONNECT(2)/functions/landlord_f/geocode.php?q=${encodeURIComponent(searchQuery)}`;
    
    fetch(url)
        .then(response => response.json())
        .then(result => {
            if (result.success && result.data && result.data.length > 0) {
                const location = result.data[0];
                const lat = parseFloat(location.lat);
                const lng = parseFloat(location.lon);
                
                editMap.setView([lat, lng], 16);
                editMapCenter = { lat, lng };
                moveEditMarker(lat, lng);
                
                if (location.display_name) {
                    document.getElementById('editPropertyAddress').value = location.display_name;
                }
                
                alert('✅ Location found! Click "Pin This Location" to confirm.');
            } else {
                alert('❌ Location not found. Please try a different search term.');
            }
        })
        .catch(error => {
            console.error('Geocoding error:', error);
            alert('❌ Failed to search location. Please try again.');
        })
        .finally(() => {
            searchBtn.innerHTML = originalHTML;
            searchBtn.disabled = false;
        });
}

function moveEditMarker(lat, lng) {
    if (editMarker) {
        editMarker.setLatLng([lat, lng]);
    } else {
        editMarker = L.marker([lat, lng], { draggable: true }).addTo(editMap);
        
        editMarker.on('dragend', function(e) {
            const pos = e.target.getLatLng();
            updateEditCoordinates(pos.lat, pos.lng);
        });
    }
    
    updateEditCoordinates(lat, lng);
}

function updateEditCoordinates(lat, lng) {
    editMapCenter = { lat, lng };
    document.getElementById('editCoordsDisplay').textContent = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
    document.getElementById('editMapCoordinates').style.display = 'block';
}

function pinEditLocation() {
    if (!editMarker) {
        alert('⚠️ Please search for a location first or click on the map to place a marker');
        return;
    }
    
    const { lat, lng } = editMapCenter;
    
    document.getElementById('editPropertyLatitude').value = lat;
    document.getElementById('editPropertyLongitude').value = lng;
    
    const pinBtn = document.getElementById('editPinBtn');
    pinBtn.classList.add('pinned');
    pinBtn.innerHTML = '✅ Location Pinned!';
    
    setTimeout(() => {
        pinBtn.innerHTML = '📍 Pin This Location';
    }, 2000);
    
    alert('✅ Location updated successfully!');
}

function closeEditModal() {
    document.getElementById('editPropertyModal').classList.remove('active');
    document.getElementById('editPropertyForm').reset();
    
    // Clean up edit map
    if (editMap) {
        editMap.remove();
        editMap = null;
    }
    if (editMarker) {
        editMarker = null;
    }
}

async function handlePropertyUpdate(event) {
    event.preventDefault();
    
    const propertyId = document.getElementById('editPropertyId').value;
    const address = document.getElementById('editPropertyAddress').value.trim();
    
    // Debug log
    console.log('=== Property Update Debug ===');
    console.log('Property ID:', propertyId);
    console.log('Address value:', address);
    console.log('Address length:', address.length);
    
    const formData = new FormData();
    
    formData.append('property_id', propertyId);
    formData.append('title', document.getElementById('editPropertyTitle').value.trim());
    formData.append('type', document.getElementById('editPropertyType').value);
    formData.append('rent', document.getElementById('editPropertyRent').value);
    formData.append('bedrooms', document.getElementById('editPropertyBedrooms').value);
    formData.append('bathrooms', document.getElementById('editPropertyBathrooms').value);
    formData.append('area', document.getElementById('editPropertyArea').value);
    formData.append('address', address);
    formData.append('description', document.getElementById('editPropertyDescription').value.trim());
    formData.append('status', document.getElementById('editPropertyStatus').value);
    formData.append('latitude', document.getElementById('editPropertyLatitude').value || '');
    formData.append('longitude', document.getElementById('editPropertyLongitude').value || '');
    
    // Debug: Log all form data
    console.log('FormData entries:');
    for (let pair of formData.entries()) {
        console.log(pair[0] + ': ' + pair[1]);
    }
    
    // Show loading state
    const submitBtn = event.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    submitBtn.textContent = 'Updating...';
    submitBtn.disabled = true;
    
    try {
        const response = await fetch('/RENTCONNECT(2)/functions/landlord_f/update_property.php', {
            method: 'POST',
            body: formData
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const responseText = await response.text();
        console.log('Response:', responseText);
        
        const result = JSON.parse(responseText);
        
        if (result.success) {
            alert('✅ Property updated successfully!');
            closeEditModal();
            loadProperties(); // Reload properties
        } else {
            alert(`❌ Failed to update property: ${result.message}`);
        }
        
    } catch (error) {
        console.error('Property update error:', error);
        alert('❌ Failed to update property. Please try again.');
    } finally {
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
}

function deleteProperty(propertyId) {
    if (!confirm('Are you sure you want to delete this property? This action cannot be undone.')) return;
    
    // Show loading
    const deleteBtn = event.target;
    const originalText = deleteBtn.textContent;
    deleteBtn.textContent = 'Deleting...';
    deleteBtn.disabled = true;
    
    fetch('/RENTCONNECT(2)/functions/landlord_f/delete_property.php', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            property_id: propertyId
        })
    })
    .then(response => response.json())
    .then(result => {
        if (result.success) {
            alert('✅ Property deleted successfully!');
            loadProperties(); // Reload properties from database
        } else {
            alert(`❌ Failed to delete property: ${result.message}`);
            deleteBtn.textContent = originalText;
            deleteBtn.disabled = false;
        }
    })
    .catch(error => {
        console.error('Delete error:', error);
        alert('❌ Failed to delete property. Please try again.');
        deleteBtn.textContent = originalText;
        deleteBtn.disabled = false;
    });
}

// ==================== PROFILE PICTURE UPLOAD ====================

async function handleProfilePictureUpload(event) {
    const file = event.target.files[0];
    
    if (!file) return;
    
    // Validate file type
    if (!file.type.startsWith('image/')) {
        alert('⚠️ Please select an image file');
        return;
    }
    
    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
        alert('⚠️ Image is too large. Maximum size is 5MB');
        return;
    }
    
    const formData = new FormData();
    formData.append('profile_picture', file);
    
    try {
        const response = await fetch('functions/upload_profile_picture.php', {
            method: 'POST',
            body: formData
        });
        
        const result = await response.json();
        console.log('Upload result:', result); // DEBUG
        
        if (result.success) {
            // Add the leading slash to the path
            const imageUrl = '/' + result.profile_picture_path;
            
            console.log('Image URL:', imageUrl); // DEBUG
            
            // Update sidebar avatar
            const sidebarAvatar = document.getElementById('sidebarAvatar');
            if (sidebarAvatar) {
                sidebarAvatar.style.backgroundImage = `url('${imageUrl}')`;
                sidebarAvatar.style.backgroundSize = 'cover';
                sidebarAvatar.style.backgroundPosition = 'center';
                sidebarAvatar.innerHTML = ''; // Remove initial letter
            }
            
            // Update profile page avatar
            const profileAvatar = document.getElementById('profileAvatarLarge');
            if (profileAvatar) {
                profileAvatar.style.backgroundImage = `url('${imageUrl}')`;
                profileAvatar.style.backgroundSize = 'cover';
                profileAvatar.style.backgroundPosition = 'center';
                profileAvatar.innerHTML = ''; // Remove initial letter
            }
            
            alert('✅ Profile picture updated successfully!');
        } else {
            alert(`❌ Failed to upload: ${result.message}`);
        }
    } catch (error) {
        console.error('Upload error:', error);
        alert('❌ Failed to upload profile picture. Please try again.');
    }
    
    // Reset input
    event.target.value = '';
}

// ==================== PROFILE UPDATE HANDLING ====================

async function handleProfileUpdate(event) {
    event.preventDefault();
    
    // Get form values
    const profileData = {
        firstName: document.getElementById('profileFirstName').value.trim(),
        lastName: document.getElementById('profileLastName').value.trim(),
        contact: document.getElementById('profileContact').value.trim()
    };
    
    // Validation
    if (!profileData.firstName || !profileData.lastName) {
        alert('⚠️ Please fill in all required fields');
        return;
    }
    
    // Show loading state
    const submitBtn = event.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    submitBtn.textContent = 'Saving...';
    submitBtn.disabled = true;
    
    try {
        // TODO: Send to backend API
        // For now, just simulate success
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        alert('✅ Profile updated successfully!');
        
    } catch (error) {
        console.error('Profile update error:', error);
        alert('❌ Failed to update profile. Please try again.');
    } finally {
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
}

// ==================== INITIALIZATION ====================

document.addEventListener('DOMContentLoaded', () => {
    console.log('🏠 Landlord Dashboard loaded');
    
    // Load properties on page load
    loadProperties();
    initializeMessaging();
    
    // Handle window resize
    window.addEventListener('resize', () => {
        const sidebar = document.getElementById('sidebar');
        const mainContent = document.querySelector('.main-content');
        
        if (window.innerWidth > 1024) {
            sidebar.classList.remove('open', 'closed');
            mainContent.classList.remove('expanded');
        } else {
            sidebar.classList.add('closed');
        }
    });
    
    // Initialize sidebar state based on screen size
    if (window.innerWidth <= 1024) {
        document.getElementById('sidebar').classList.add('closed');
    }
});

// ==================== MESSAGING FUNCTIONS (Add before your other functions) ====================

function openMessagesPanel() {
    const panel = document.getElementById('messagesPanel');
    if (!panel) {
        console.error('Messages panel not found in DOM');
        return;
    }
    
    console.log('Opening messages panel');
    panel.classList.add('open');
    loadLandlordConversations();
    
    if (window.innerWidth <= 768) {
        const convList = document.querySelector('.conversations-list');
        const chatArea = document.getElementById('chatArea');
        const activeChat = document.getElementById('activeChat');
        
        if (convList) convList.classList.add('mobile-show');
        if (chatArea) chatArea.classList.remove('mobile-show');
        if (activeChat) activeChat.classList.remove('mobile-show');
    }
}

function closeMessagesPanel() {
    const panel = document.getElementById('messagesPanel');
    if (panel) {
        panel.classList.remove('open');
    }
}

function initializeMessaging() {
    console.log('Initializing messaging system');
    loadLandlordConversations();
    startMessagePolling();
}

function startMessagePolling() {
    if (messageCheckInterval) {
        clearInterval(messageCheckInterval);
    }
    
    messageCheckInterval = setInterval(() => {
        const panel = document.getElementById('messagesPanel');
        if (panel && panel.classList.contains('open')) {
            loadLandlordConversations();
            if (currentConversationId) {
                loadMessages(currentConversationId);
            }
        }
        updateMessageBadge();
    }, 5000);
}

async function loadLandlordConversations() {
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

function renderConversations() {
    const container = document.getElementById('conversationsContainer');
    if (!container) return;
    
    if (conversations.length === 0) {
        container.innerHTML = `
            <div class="loading-conversations">
                <p style="color: var(--text-primary); opacity: 0.7;">No conversations yet</p>
                <p style="font-size: 13px; opacity: 0.6;">Tenants will message you about properties</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = conversations.map(conv => {
        const initials = conv.tenant_name.split(' ').map(n => n[0]).join('').toUpperCase();
        const time = formatMessageTime(conv.last_message_time);
        const isActive = currentConversationId === conv.conversation_id;
        
        return `
            <div class="conversation-item ${isActive ? 'active' : ''} ${conv.unread_count > 0 ? 'unread' : ''}" 
                 onclick="openConversation('${conv.conversation_id}')">
                <div class="conversation-header">
                    <div class="conversation-avatar">${initials}</div>
                    <div class="conversation-info">
                        <div style="display: flex; justify-content: space-between; align-items: center;">
                            <div class="conversation-name">${escapeHtml(conv.tenant_name)}</div>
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

function updateMessageBadge() {
    const badge = document.getElementById('messageBadge');
    if (!badge) return;
    
    const totalUnread = conversations.reduce((sum, conv) => sum + (conv.unread_count || 0), 0);
    
    if (totalUnread > 0) {
        badge.textContent = totalUnread > 99 ? '99+' : totalUnread;
        badge.style.display = 'block';
    } else {
        badge.style.display = 'none';
    }
}

function formatMessageTime(timestamp, includeTime = false) {
    if (!timestamp) return '';
    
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

function formatDate(timestamp) {
    const date = new Date(timestamp);
    const now = new Date();
    const diffDays = Math.floor((now - date) / 86400000);
    
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return date.toLocaleDateString('en-US', { weekday: 'long' });
    
    return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

async function openConversation(conversationId) {
    currentConversationId = conversationId;
    
    const conversation = conversations.find(c => c.conversation_id === conversationId);
    if (!conversation) return;
    
    currentTenantId = conversation.tenant_id;
    
    document.getElementById('chatArea').style.display = 'none';
    document.getElementById('activeChat').style.display = 'flex';
    
    const initials = conversation.tenant_name.split(' ').map(n => n[0]).join('').toUpperCase();
    document.getElementById('chatUserAvatar').textContent = initials;
    document.getElementById('chatUserName').textContent = conversation.tenant_name;
    document.getElementById('chatPropertyInfo').textContent = conversation.property_title;
    
    if (window.innerWidth <= 768) {
        document.querySelector('.conversations-list')?.classList.remove('mobile-show');
        document.getElementById('activeChat')?.classList.add('mobile-show');
    }
    
    await loadMessages(conversationId);
    markConversationAsRead(conversationId);
    renderConversations();
}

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

function renderMessages() {
    const container = document.getElementById('chatMessages');
    if (!container) return;
    
    if (messages.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 40px 20px; color: var(--text-primary); opacity: 0.6;">
                <p>No messages yet. Start the conversation!</p>
            </div>
        `;
        return;
    }
    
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
    container.scrollTop = container.scrollHeight;
}

// ==================== RENDER MESSAGE WITH ATTACHMENTS ====================
function renderMessage(message) {
    const isSent = message.sender_type === 'landlord'; // Change to 'tenant' for tenant dashboard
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

// ==================== SEND MESSAGE ====================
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
            await loadLandlordConversations();
        } else {
            alert('Failed to send message. Please try again.');
        }
    } catch (error) {
        console.error('Error sending message:', error);
        alert('An error occurred. Please try again.');
    }
}

// ==================== ATTACHMENT HANDLING ====================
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
                await loadLandlordConversations();
                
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

// ==================== IMAGE VIEWER ====================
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

// ==================== HANDLE MESSAGE KEYDOWN ====================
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
        
        const conv = conversations.find(c => c.conversation_id === conversationId);
        if (conv) {
            conv.unread_count = 0;
        }
        
        updateMessageBadge();
    } catch (error) {
        console.error('Error marking as read:', error);
    }
}

function backToConversationsList() {
    document.querySelector('.conversations-list')?.classList.add('mobile-show');
    document.getElementById('activeChat')?.classList.remove('mobile-show');
    currentConversationId = null;
    renderConversations();
}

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
        renderMediaPhotoGrid(items, container);
    } else {
        renderFileList(items, container);
    }
}

// Render photo grid for media
function renderMediaPhotoGrid(photos, container) {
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

// Load applications when showing the section
function loadApplications() {
    fetch('/RENTCONNECT(2)/functions/applications/get-applications.php')
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                allApplications = data.applications;
                renderApplications();
                populatePropertyFilter();
            } else {
                console.error('Failed to load applications:', data.error);
            }
        })
        .catch(error => {
            console.error('Error loading applications:', error);
        });
}

function renderApplications() {
    const tbody = document.getElementById('applicationsTableBody');
    const emptyState = document.getElementById('emptyApplicationsState');
    const table = document.getElementById('applicationsTable');
    
    // Apply filters
    const statusFilter = document.getElementById('filterApplicationStatus').value;
    const propertyFilter = document.getElementById('filterApplicationProperty').value;
    
    let filtered = allApplications.filter(app => {
        const matchesStatus = !statusFilter || app.status === statusFilter;
        const matchesProperty = !propertyFilter || app.property_id == propertyFilter;
        return matchesStatus && matchesProperty;
    });
    
    if (filtered.length === 0) {
        table.style.display = 'none';
        emptyState.style.display = 'block';
        return;
    }
    
    table.style.display = 'table';
    emptyState.style.display = 'none';
    
    tbody.innerHTML = filtered.map(app => {
        const statusClass = app.status === 'pending' ? 'status-pending' : 
                           app.status === 'approved' ? 'status-approved' : 'status-rejected';
        const statusIcon = app.status === 'pending' ? '⏳' : 
                          app.status === 'approved' ? '✅' : '❌';
        
        const appliedDate = new Date(app.applied_at).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        });
        
        const income = app.monthly_income ? `₱${parseInt(app.monthly_income).toLocaleString()}` : 'Not provided';
        
        return `
            <tr>
                <td>
                    <div class="applicant-info">
                        <div class="applicant-avatar">${app.tenant_name.split(' ').map(n => n[0]).join('').toUpperCase()}</div>
                        <div>
                            <div class="applicant-name">${escapeHtml(app.tenant_name)}</div>
                            <div class="applicant-email">${escapeHtml(app.email)}</div>
                        </div>
                    </div>
                </td>
                <td>
                    <div class="property-info">
                        <div class="property-title">${escapeHtml(app.property_title)}</div>
                        <div class="property-rent">₱${parseInt(app.property_rent).toLocaleString()}/mo</div>
                    </div>
                </td>
                <td>${appliedDate}</td>
                <td>${income}</td>
                <td><span class="status-badge ${statusClass}">${statusIcon} ${capitalizeFirst(app.status)}</span></td>
                <td>
                    <button class="btn-view-details" onclick="viewApplicationDetails(${app.id})">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                            <circle cx="12" cy="12" r="3"></circle>
                        </svg>
                        View
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

function populatePropertyFilter() {
    const select = document.getElementById('filterApplicationProperty');
    const uniqueProperties = [...new Map(allApplications.map(app => 
        [app.property_id, { id: app.property_id, title: app.property_title }]
    )).values()];
    
    select.innerHTML = '<option value="">All Properties</option>' + 
        uniqueProperties.map(prop => 
            `<option value="${prop.id}">${escapeHtml(prop.title)}</option>`
        ).join('');
}

function filterApplications() {
    renderApplications();
}

function viewApplicationDetails(applicationId) {
    const app = allApplications.find(a => a.id === applicationId);
    if (!app) return;
    
    currentApplicationId = applicationId;
    
    // Property Info
    document.getElementById('detailPropertyTitle').textContent = app.property_title;
    document.getElementById('detailPropertyAddress').textContent = app.property_address;
    document.getElementById('detailPropertyRent').textContent = `₱${parseInt(app.property_rent).toLocaleString()}/mo`;
    document.getElementById('detailAppliedDate').textContent = new Date(app.applied_at).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric'
    });
    
    // Applicant Info
    document.getElementById('detailFullName').textContent = app.full_name;
    document.getElementById('detailEmail').textContent = app.email;
    document.getElementById('detailPhone').textContent = app.phone;
    document.getElementById('detailCurrentAddress').textContent = app.current_address || 'Not provided';
    
    // Employment Info
    document.getElementById('detailEmploymentStatus').textContent = capitalizeFirst(app.employment_status);
    document.getElementById('detailEmployerName').textContent = app.employer_name || 'Not provided';
    document.getElementById('detailOccupation').textContent = app.occupation || 'Not provided';
    document.getElementById('detailMonthlyIncome').textContent = app.monthly_income ? 
        `₱${parseInt(app.monthly_income).toLocaleString()}` : 'Not provided';
    
    // Reference Info
    const referenceSection = document.getElementById('referenceSection');
    if (app.reference_name) {
        referenceSection.style.display = 'block';
        document.getElementById('detailReferenceName').textContent = app.reference_name;
        document.getElementById('detailReferencePhone').textContent = app.reference_phone || 'Not provided';
        document.getElementById('detailReferenceRelationship').textContent = app.reference_relationship || 'Not provided';
    } else {
        referenceSection.style.display = 'none';
    }
    
    // Additional Info
    document.getElementById('detailMoveInDate').textContent = app.move_in_date ? 
        new Date(app.move_in_date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : 
        'Not specified';
    
    const messageSection = document.getElementById('messageSection');
    if (app.message) {
        messageSection.style.display = 'block';
        document.getElementById('detailMessage').textContent = app.message;
    } else {
        messageSection.style.display = 'none';
    }
    
    const idDocSection = document.getElementById('idDocumentSection');
    if (app.id_document_path) {
        idDocSection.style.display = 'block';
        document.getElementById('detailIdDocument').href = '/RENTCONNECT(2)/' + app.id_document_path;
    } else {
        idDocSection.style.display = 'none';
    }
    
    // Status Section
    const statusSection = document.getElementById('statusSection');
    const actionsSection = document.getElementById('applicationActions');
    
    if (app.status !== 'pending') {
        statusSection.style.display = 'block';
        actionsSection.style.display = 'none';
        
        document.getElementById('detailStatus').innerHTML = 
            `<span class="status-badge status-${app.status}">${app.status === 'approved' ? '✅' : '❌'} ${capitalizeFirst(app.status)}</span>`;
        document.getElementById('detailReviewedDate').textContent = app.reviewed_at ? 
            new Date(app.reviewed_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : 
            'Not available';
        
        const notesSection = document.getElementById('landlordNotesSection');
        if (app.landlord_notes) {
            notesSection.style.display = 'block';
            document.getElementById('detailLandlordNotes').textContent = app.landlord_notes;
        } else {
            notesSection.style.display = 'none';
        }
    } else {
        statusSection.style.display = 'none';
        actionsSection.style.display = 'flex';
    }
    
    document.getElementById('applicationDetailsModal').classList.add('active');
}

function closeApplicationDetails() {
    document.getElementById('applicationDetailsModal').classList.remove('active');
    currentApplicationId = null;
}

async function approveApplication() {
    if (!currentApplicationId) return;
    
    const notes = prompt('Add notes (optional):');
    if (notes === null) return; // User cancelled
    
    await updateApplicationStatus('approved', notes);
}

async function rejectApplication() {
    if (!currentApplicationId) return;
    
    const notes = prompt('Reason for rejection (optional):');
    if (notes === null) return; // User cancelled
    
    if (!confirm('Are you sure you want to reject this application?')) return;
    
    await updateApplicationStatus('rejected', notes);
}

async function updateApplicationStatus(status, notes) {
    try {
        const response = await fetch('/RENTCONNECT(2)/functions/applications/update-application-status.php', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                application_id: currentApplicationId,
                status: status,
                landlord_notes: notes || ''
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            alert(`✅ Application ${status} successfully!`);
            closeApplicationDetails();
            loadApplications(); // Reload the list
        } else {
            alert('❌ ' + (data.error || 'Failed to update application'));
        }
    } catch (error) {
        console.error('Error updating application:', error);
        alert('❌ An error occurred. Please try again.');
    }
}

// Call loadApplications when showing applications section
const originalShowSection = showSection;
showSection = function(sectionName) {
    originalShowSection(sectionName);
    if (sectionName === 'applications') {
        loadApplications();
    }
};



// Make functions globally accessible
window.toggleSidebar = toggleSidebar;
window.showSection = showSection;
window.handlePhotoUpload = handlePhotoUpload;
window.removePhoto = removePhoto;
window.handlePropertySubmit = handlePropertySubmit;
window.resetPropertyForm = resetPropertyForm;
window.handleProfileUpdate = handleProfileUpdate;
window.handleProfilePictureUpload = handleProfilePictureUpload;
window.editProperty = editProperty;
window.closeEditModal = closeEditModal;
window.handlePropertyUpdate = handlePropertyUpdate;
window.deleteProperty = deleteProperty;
window.viewPropertyDetails = viewPropertyDetails;
window.closePreviewModal = closePreviewModal;
window.prevPreviewPhoto = prevPreviewPhoto;
window.nextPreviewPhoto = nextPreviewPhoto;
window.searchLocation = searchLocation;
window.pinCurrentLocation = pinCurrentLocation;
window.searchEditLocation = searchEditLocation;
window.pinEditLocation = pinEditLocation;

//MESSAGING FUNCTIONS
window.openMessagesPanel = openMessagesPanel;
window.closeMessagesPanel = closeMessagesPanel;
window.sendMessage = sendMessage;
window.handleMessageKeydown = handleMessageKeydown;
window.backToConversationsList = backToConversationsList;
window.openConversation = openConversation;
window.handleAttachmentSelect = handleAttachmentSelect;
window.removeAttachmentPreview = removeAttachmentPreview;
window.sendAttachment = sendAttachment;
window.openImageModal = openImageModal;
window.openMediaStorage = openMediaStorage;
window.closeMediaStorage = closeMediaStorage;
window.switchMediaTab = switchMediaTab;

//APPLICATION FUNCTIONS
window.loadApplications = loadApplications;
window.filterApplications = filterApplications;
window.viewApplicationDetails = viewApplicationDetails;
window.closeApplicationDetails = closeApplicationDetails;
window.approveApplication = approveApplication;
window.rejectApplication = rejectApplication;

