const TOKEN_KEY = 'booknest_token';
const USER_KEY = 'booknest_user';
const CART_KEY = 'booknest_cart';

export function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export function formatCurrency(amount) {
    return `£${Number(amount || 0).toFixed(2)}`;
}

export function formatDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    return Number.isNaN(d.getTime())
        ? '—'
        : d.toLocaleDateString('en-GB', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function generateFallbackCover(title, author) {
    const safeTitle = escapeHtml((title || 'BookNest').slice(0, 34));
    const safeAuthor = escapeHtml((author || 'Author').slice(0, 28));
    const svg = `
        <svg xmlns="http://www.w3.org/2000/svg" width="300" height="400" viewBox="0 0 300 400">
            <defs>
                <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="#14213d"/>
                    <stop offset="100%" stop-color="#2b4578"/>
                </linearGradient>
            </defs>
            <rect width="300" height="400" fill="url(#g)"/>
            <rect x="18" y="18" width="264" height="364" fill="none" stroke="#d97706" stroke-width="2" rx="8"/>
            <text x="150" y="150" fill="#fbbf24" font-family="Georgia, serif" font-size="18" font-weight="bold" text-anchor="middle">BOOKNEST</text>
            <text x="150" y="205" fill="#ffffff" font-family="Georgia, serif" font-size="15" text-anchor="middle">${safeTitle}</text>
            <text x="150" y="245" fill="#cbd5e1" font-family="Arial, sans-serif" font-size="12" text-anchor="middle">${safeAuthor}</text>
        </svg>
    `.trim();
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export function attachCoverFallback(imgEl, title, author) {
    if (!imgEl) return;
    const fallback = generateFallbackCover(title, author);
    if (!imgEl.getAttribute('src')) {
        imgEl.src = fallback;
        return;
    }
    imgEl.addEventListener('error', () => {
        if (imgEl.dataset.fallbackApplied) return;
        imgEl.dataset.fallbackApplied = 'true';
        imgEl.src = fallback;
    });
}

export function getToken() {
    return localStorage.getItem(TOKEN_KEY);
}

export function getCurrentUser() {
    try {
        const raw = localStorage.getItem(USER_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

export function saveAuthSession(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuthSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
}

export async function apiRequest(endpoint, options = {}) {
    const token = getToken();
    const headers = {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {})
    };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(endpoint, {
        ...options,
        headers
    });

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : null;

    if (!response.ok) {
        const detailsText =
            data && Array.isArray(data.details) && data.details.length > 0
                ? data.details.map((d) => d.message).join(' ')
                : null;
        const message = detailsText || (data && data.error) || `Request failed with status ${response.status}`;
        const error = new Error(message);
        error.status = response.status;
        error.data = data;
        throw error;
    }

    return data;
}

// Cart Management
export function getCart() {
    try {
        const raw = localStorage.getItem(CART_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

export function saveCart(cart) {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    updateCartBadge();
}

export function addToCart(book, quantity = 1) {
    const cart = getCart();
    const existing = cart.find((item) => item.bookId === book.id);
    const maxStock = Number(book.stock_quantity || 0);

    if (maxStock <= 0) {
        showToast('This book is currently out of stock.', 'warning');
        return false;
    }

    if (existing) {
        if (existing.quantity + quantity > maxStock) {
            showToast(`Only ${maxStock} copies available in stock.`, 'warning');
            return false;
        }
        existing.quantity += quantity;
        existing.stock_quantity = maxStock;
        existing.price = Number(book.price);
    } else {
        cart.push({
            bookId: book.id,
            title: book.title,
            author: book.author,
            price: Number(book.price),
            image_url: book.image_url || '',
            stock_quantity: maxStock,
            quantity: Math.min(quantity, maxStock)
        });
    }

    saveCart(cart);
    showToast(`Added "${book.title}" to your basket.`, 'success');
    return true;
}

export function updateCartBadge() {
    const badge = document.getElementById('cartBadgeCount');
    if (!badge) return;
    const totalQty = getCart().reduce((sum, item) => sum + Number(item.quantity || 0), 0);
    badge.textContent = String(totalQty);
    badge.classList.toggle('d-none', totalQty === 0);
}

export function showToast(message, variant = 'primary') {
    let container = document.getElementById('toastContainer');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toastContainer';
        container.className = 'toast-container position-fixed bottom-0 end-0 p-3';
        container.style.zIndex = '1090';
        document.body.appendChild(container);
    }

    const bgMap = {
        success: 'text-bg-success',
        danger: 'text-bg-danger',
        warning: 'text-bg-warning',
        primary: 'text-bg-dark'
    };

    const toastEl = document.createElement('div');
    toastEl.className = `toast align-items-center border-0 ${bgMap[variant] || bgMap.primary}`;
    toastEl.setAttribute('role', 'alert');
    toastEl.setAttribute('aria-live', 'assertive');
    toastEl.setAttribute('aria-atomic', 'true');
    toastEl.innerHTML = `
        <div class="d-flex">
            <div class="toast-body">${escapeHtml(message)}</div>
            <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
        </div>
    `;
    container.appendChild(toastEl);

    if (window.bootstrap && window.bootstrap.Toast) {
        const toast = new window.bootstrap.Toast(toastEl, { delay: 3200 });
        toast.show();
        toastEl.addEventListener('hidden.bs.toast', () => toastEl.remove());
    } else {
        setTimeout(() => toastEl.remove(), 3200);
    }
}

export function renderNavbarAuth(activePage = '') {
    const navSlot = document.getElementById('navAuthSlot');
    updateCartBadge();
    if (!navSlot) return;

    const user = getCurrentUser();
    const token = getToken();

    if (!user || !token) {
        navSlot.innerHTML = `
            <li class="nav-item">
                <a class="nav-link ${activePage === 'login' ? 'active' : ''}" href="/login.html">
                    <i class="bi bi-box-arrow-in-right me-1"></i>Login
                </a>
            </li>
            <li class="nav-item">
                <a class="btn btn-amber btn-sm ms-lg-2 mt-2 mt-lg-0" href="/register.html">Register</a>
            </li>
        `;
        return;
    }

    const adminItem =
        user.role === 'admin'
            ? `<li class="nav-item">
                   <a class="nav-link ${activePage === 'admin' ? 'active' : ''}" href="/admin.html">
                       <i class="bi bi-speedometer2 me-1"></i>Admin Dashboard
                   </a>
               </li>`
            : '';

    navSlot.innerHTML = `
        ${adminItem}
        <li class="nav-item">
            <a class="nav-link ${activePage === 'profile' ? 'active' : ''}" href="/profile.html">
                <i class="bi bi-person-circle me-1"></i>${escapeHtml(user.fullName)}
            </a>
        </li>
        <li class="nav-item">
            <button id="logoutBtn" type="button" class="btn btn-outline-light btn-sm ms-lg-2 mt-2 mt-lg-0">
                <i class="bi bi-box-arrow-right me-1"></i>Logout
            </button>
        </li>
    `;

    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            clearAuthSession();
            window.location.href = '/index.html';
        });
    }
}

export function renderStars(rating) {
    const num = Number(rating || 0);
    let html = '';
    for (let i = 1; i <= 5; i += 1) {
        if (num >= i) {
            html += '<i class="bi bi-star-fill"></i>';
        } else if (num >= i - 0.5) {
            html += '<i class="bi bi-star-half"></i>';
        } else {
            html += '<i class="bi bi-star"></i>';
        }
    }
    return html;
}
