// Aura Coffee - Frontend Application State
const state = {
    coffees: [],
    filters: {
        search: '',
        category: 'all',
        sortBy: 'popularity'
    },
    // Keep track of votes cast during this session in local storage
    votedIds: new Set(JSON.parse(localStorage.getItem('aura_voted_coffees') || '[]'))
};

// DOM Elements
const dom = {
    coffeeGrid: document.getElementById('coffeeGrid'),
    loader: document.getElementById('loader'),
    emptyState: document.getElementById('emptyState'),
    searchInput: document.getElementById('searchInput'),
    filterTabs: document.getElementById('filterTabs'),
    sortSelect: document.getElementById('sortSelect'),
    openModalBtn: document.getElementById('openModalBtn'),
    closeModalBtn: document.getElementById('closeModalBtn'),
    cancelModalBtn: document.getElementById('cancelModalBtn'),
    coffeeModal: document.getElementById('coffeeModal'),
    addCoffeeForm: document.getElementById('addCoffeeForm'),
    toastContainer: document.getElementById('toastContainer')
};

// Toast Notifications System
function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    const icon = type === 'success' ? 'bx-check-circle' : 'bx-error-circle';
    toast.innerHTML = `
        <i class="bx ${icon}"></i>
        <span>${message}</span>
    `;
    
    dom.toastContainer.appendChild(toast);
    
    // Auto-remove toast
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(15px)';
        setTimeout(() => toast.remove(), 350);
    }, 3000);
}

// Fetch Coffees from API
async function fetchCoffees() {
    try {
        const response = await fetch('/api/coffees');
        if (!response.ok) throw new Error('Failed to retrieve brews.');
        state.coffees = await response.ok ? await response.json() : [];
        renderFeed();
    } catch (error) {
        console.error(error);
        showToast(error.message || 'Server error. Please try again later.', 'danger');
        dom.loader.innerHTML = `
            <i class="bx bx-wifi-off loader-icon" style="color: var(--danger)"></i>
            <p>Could not connect to Aura Coffee servers.</p>
        `;
    }
}

// Create Card Element for a Coffee item
function createCoffeeCard(coffee) {
    const isVoted = state.votedIds.has(coffee.id);
    const card = document.createElement('article');
    card.className = 'coffee-card';
    card.setAttribute('data-id', coffee.id);
    
    card.innerHTML = `
        <div class="card-img-container">
            <span class="category-badge">${coffee.category}</span>
            <img class="card-img" src="${coffee.image_url}" alt="${coffee.name}" onerror="this.src='/static/images/espresso.png'">
        </div>
        <div class="card-details">
            <h3>${coffee.name}</h3>
            <p>${coffee.description}</p>
            <div class="card-footer">
                <div class="vote-section">
                    <button class="btn-vote ${isVoted ? 'voted' : ''}" aria-label="Vote for ${coffee.name}">
                        <i class="bx ${isVoted ? 'bxs-heart' : 'bx-heart'}"></i>
                    </button>
                    <span class="vote-count">${coffee.votes}</span>
                </div>
            </div>
        </div>
    `;
    
    // Vote button handler
    const voteBtn = card.querySelector('.btn-vote');
    const voteCountSpan = card.querySelector('.vote-count');
    
    voteBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        
        // Prevent double voting in client UI (Optional safeguard)
        if (state.votedIds.has(coffee.id)) {
            showToast('You have already rated this brew!', 'info');
            return;
        }
        
        try {
            const res = await fetch(`/api/coffees/${coffee.id}/vote`, { method: 'POST' });
            if (!res.ok) throw new Error('Voting failed.');
            const updatedCoffee = await res.json();
            
            // Play physical particle splash
            playHeartParticle(voteBtn);
            
            // Update local state and UI immediately
            coffee.votes = updatedCoffee.votes;
            voteCountSpan.textContent = updatedCoffee.votes;
            voteBtn.classList.add('voted');
            
            const heartIcon = voteBtn.querySelector('i');
            heartIcon.className = 'bx bxs-heart';
            
            state.votedIds.add(coffee.id);
            localStorage.setItem('aura_voted_coffees', JSON.stringify(Array.from(state.votedIds)));
            
            showToast(`Voted for ${coffee.name}!`);
            
            // Re-render feed after a short delay to smoothly animate re-ordering
            setTimeout(() => {
                renderFeed();
            }, 1000);
            
        } catch (error) {
            showToast('Could not register vote. Try again.', 'danger');
        }
    });
    
    return card;
}

// Rising Heart particle micro-animation
function playHeartParticle(parentButton) {
    const heart = document.createElement('span');
    heart.className = 'heart-particle';
    heart.innerHTML = "<i class='bx bxs-heart'></i>";
    
    // Inject heart relative to button position
    parentButton.parentElement.appendChild(heart);
    
    // Remove particle after animation cycle
    setTimeout(() => {
        heart.remove();
    }, 800);
}

// Filter and Sort rendering logic
function renderFeed() {
    const { search, category, sortBy } = state.filters;
    
    // Filter
    let filtered = state.coffees.filter(c => {
        const matchesCategory = category === 'all' || c.category === category;
        const matchesSearch = c.name.toLowerCase().includes(search.toLowerCase()) || 
                              c.description.toLowerCase().includes(search.toLowerCase());
        return matchesCategory && matchesSearch;
    });
    
    // Sort
    if (sortBy === 'popularity') {
        // High to Low votes, then alphabetical
        filtered.sort((a, b) => b.votes - a.votes || a.name.localeCompare(b.name));
    } else if (sortBy === 'alphabetical') {
        filtered.sort((a, b) => a.name.localeCompare(b.name));
    }
    
    // Manage Loader/Empty States
    dom.loader.classList.add('hidden');
    
    if (filtered.length === 0) {
        dom.coffeeGrid.classList.add('hidden');
        dom.emptyState.classList.remove('hidden');
    } else {
        dom.emptyState.classList.add('hidden');
        
        // Render updated cards grid
        dom.coffeeGrid.innerHTML = '';
        filtered.forEach(coffee => {
            const card = createCoffeeCard(coffee);
            dom.coffeeGrid.appendChild(card);
        });
        
        dom.coffeeGrid.classList.remove('hidden');
    }
}

// Modal Management
function openModal() {
    dom.coffeeModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden'; // Lock background scrolling
    document.getElementById('coffeeName').focus();
}

function closeModal() {
    dom.coffeeModal.classList.add('hidden');
    document.body.style.overflow = ''; // Restore scroll
    dom.addCoffeeForm.reset();
}

// Event Listeners Configuration
function initEventListeners() {
    // Search input
    dom.searchInput.addEventListener('input', (e) => {
        state.filters.search = e.target.value;
        renderFeed();
    });
    
    // Category tabs selection
    dom.filterTabs.addEventListener('click', (e) => {
        const tab = e.target.closest('.filter-tab');
        if (!tab) return;
        
        // Toggle active design classes
        dom.filterTabs.querySelectorAll('.filter-tab').forEach(btn => btn.classList.remove('active'));
        tab.classList.add('active');
        
        state.filters.category = tab.dataset.category;
        renderFeed();
    });
    
    // Sorting option select
    dom.sortSelect.addEventListener('change', (e) => {
        state.filters.sortBy = e.target.value;
        renderFeed();
    });
    
    // Modals
    dom.openModalBtn.addEventListener('click', openModal);
    dom.closeModalBtn.addEventListener('click', closeModal);
    dom.cancelModalBtn.addEventListener('click', closeModal);
    
    // Close modal if clicking outside the card
    dom.coffeeModal.addEventListener('click', (e) => {
        if (e.target === dom.coffeeModal) closeModal();
    });
    
    // Close modal on Escape key
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !dom.coffeeModal.classList.contains('hidden')) {
            closeModal();
        }
    });
    
    // Form Suggest Submission
    dom.addCoffeeForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const name = document.getElementById('coffeeName').value.trim();
        const category = document.getElementById('coffeeCategory').value;
        const image_url = document.getElementById('coffeeImage').value;
        const description = document.getElementById('coffeeDescription').value.trim();
        
        try {
            const response = await fetch('/api/coffees', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, category, image_url, description })
            });
            
            const data = await response.json();
            
            if (!response.ok) {
                throw new Error(data.detail || 'Failed to suggest brew.');
            }
            
            // Add new brew to local array and close modal
            state.coffees.push(data);
            closeModal();
            showToast(`"${name}" added successfully!`);
            
            // Re-render
            renderFeed();
            
        } catch (error) {
            showToast(error.message, 'danger');
        }
    });
}

// Initialise Application
document.addEventListener('DOMContentLoaded', () => {
    initEventListeners();
    fetchCoffees();
});
