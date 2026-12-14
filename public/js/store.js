import {
    apiRequest,
    escapeHtml,
    formatCurrency,
    formatDate,
    attachCoverFallback,
    getCart,
    saveCart,
    addToCart,
    getCurrentUser,
    getToken,
    renderNavbarAuth,
    renderStars,
    showToast
} from './api.js';

let catalogBooks = [];
let activeBook = null;
let detailModal = null;
let checkoutModal = null;
let cartOffcanvas = null;
let searchTimer = null;

function stopAudioPreview() {
    if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
    }
    const btn = document.getElementById('audioPreviewBtn');
    if (btn) {
        btn.innerHTML = '<i class="bi bi-volume-up me-1"></i>Listen to Audio Preview';
        btn.dataset.playing = 'false';
    }
}

async function loadCategories() {
    const data = await apiRequest('/api/categories');
    const select = document.getElementById('categoryFilter');
    const heroCount = document.getElementById('heroCategoryCount');
    if (heroCount) {
        heroCount.textContent = String(data.categories.length);
    }

    for (const cat of data.categories) {
        const opt = document.createElement('option');
        opt.value = cat.slug;
        opt.textContent = `${cat.name} (${cat.book_count})`;
        select.appendChild(opt);
    }
}

async function loadBooks() {
    const params = new URLSearchParams();
    const search = document.getElementById('searchInput').value.trim();
    const category = document.getElementById('categoryFilter').value;
    const sort = document.getElementById('sortFilter').value;
    const inStock = document.getElementById('inStockToggle').checked;

    if (search) params.set('search', search);
    if (category && category !== 'all') params.set('category', category);
    if (sort) params.set('sort', sort);
    if (inStock) params.set('inStock', 'true');

    const queryString = params.toString();
    const data = await apiRequest(`/api/books${queryString ? `?${queryString}` : ''}`);
    catalogBooks = data.books || [];

    const heroBooks = document.getElementById('heroBookCount');
    if (heroBooks && !search && category === 'all' && !inStock) {
        heroBooks.textContent = String(catalogBooks.length);
    }

    renderBooksGrid();
}

function getStockBadgeInfo(qty) {
    if (qty <= 0) return { label: 'Out of Stock', cls: 'text-bg-danger' };
    if (qty <= 5) return { label: `Low Stock (${qty})`, cls: 'text-bg-warning' };
    return { label: `In Stock (${qty})`, cls: 'text-bg-success' };
}

function renderBooksGrid() {
    const grid = document.getElementById('booksGrid');
    const emptyState = document.getElementById('emptyCatalogState');
    const countLabel = document.getElementById('resultsCountLabel');

    countLabel.textContent = `${catalogBooks.length} ${catalogBooks.length === 1 ? 'book' : 'books'} found`;
    grid.innerHTML = '';

    if (catalogBooks.length === 0) {
        emptyState.classList.remove('d-none');
        return;
    }

    emptyState.classList.add('d-none');

    for (const book of catalogBooks) {
        const stockInfo = getStockBadgeInfo(book.stock_quantity);
        const col = document.createElement('div');
        col.className = 'col';

        col.innerHTML = `
            <article class="card h-100 book-card">
                <div class="book-cover-wrapper">
                    <img src="${escapeHtml(book.image_url || '')}" alt="Cover of ${escapeHtml(book.title)}" loading="lazy">
                </div>
                <div class="card-body d-flex flex-column">
                    <div class="d-flex justify-content-between align-items-center gap-1 mb-2">
                        <span class="badge text-bg-light border text-dark text-truncate">${escapeHtml(book.category_name)}</span>
                        <span class="badge ${stockInfo.cls}">${stockInfo.label}</span>
                    </div>
                    <h3 class="h6 fw-bold mb-1 text-truncate" title="${escapeHtml(book.title)}">${escapeHtml(book.title)}</h3>
                    <p class="text-muted small mb-2 text-truncate">${escapeHtml(book.author)}</p>
                    <div class="d-flex align-items-center gap-1 mb-3">
                        <span class="rating-stars">${renderStars(book.avg_rating)}</span>
                        <span class="small text-muted">(${book.review_count})</span>
                    </div>
                    <div class="mt-auto">
                        <div class="fs-5 fw-bold text-dark mb-2">${formatCurrency(book.price)}</div>
                        <div class="d-flex gap-2">
                            <button type="button" class="btn btn-outline-secondary btn-sm flex-grow-1 view-book-btn">
                                Details
                            </button>
                            <button type="button" class="btn btn-amber btn-sm flex-grow-1 add-cart-btn" ${book.stock_quantity <= 0 ? 'disabled' : ''}>
                                <i class="bi bi-bag-plus me-1"></i>Add
                            </button>
                        </div>
                    </div>
                </div>
            </article>
        `;

        const img = col.querySelector('img');
        attachCoverFallback(img, book.title, book.author);

        col.querySelector('.view-book-btn').addEventListener('click', () => openBookDetails(book.id));
        col.querySelector('.add-cart-btn').addEventListener('click', () => {
            if (addToCart(book, 1)) {
                renderCart();
            }
        });

        grid.appendChild(col);
    }
}

async function openBookDetails(bookId) {
    stopAudioPreview();
    const data = await apiRequest(`/api/books/${bookId}`);
    activeBook = data.book;

    const stockInfo = getStockBadgeInfo(activeBook.stock_quantity);
    document.getElementById('detailTitle').textContent = activeBook.title;
    document.getElementById('detailCategory').textContent = activeBook.category_name;
    const stockBadge = document.getElementById('detailStockBadge');
    stockBadge.className = `badge ${stockInfo.cls}`;
    stockBadge.textContent = stockInfo.label;

    document.getElementById('detailAuthor').textContent = activeBook.author;
    document.getElementById('detailStars').innerHTML = renderStars(activeBook.avg_rating);
    document.getElementById('detailRatingText').textContent = `${Number(activeBook.avg_rating || 0).toFixed(1)} (${activeBook.review_count} reviews)`;
    document.getElementById('detailDescription').textContent = activeBook.description;
    document.getElementById('detailIsbn').textContent = activeBook.isbn;
    document.getElementById('detailYear').textContent = activeBook.published_year || '—';
    document.getElementById('detailPrice').textContent = formatCurrency(activeBook.price);

    const coverEl = document.getElementById('detailCover');
    coverEl.removeAttribute('data-fallback-applied');
    coverEl.src = activeBook.image_url || '';
    attachCoverFallback(coverEl, activeBook.title, activeBook.author);

    const addBtn = document.getElementById('detailAddToCartBtn');
    addBtn.disabled = activeBook.stock_quantity <= 0;

    resetReviewFormState();
    renderReviews(activeBook.reviews || []);
    detailModal.show();
}

function resetReviewFormState() {
    const user = getCurrentUser();
    const token = getToken();
    const form = document.getElementById('reviewForm');
    const prompt = document.getElementById('reviewLoginPrompt');

    document.getElementById('editingReviewId').value = '';
    document.getElementById('reviewFormHeading').textContent = 'Write a Review';
    document.getElementById('submitReviewBtn').textContent = 'Submit Review';
    document.getElementById('cancelEditReviewBtn').classList.add('d-none');
    form.reset();
    form.classList.remove('was-validated');

    if (!user || !token) {
        form.classList.add('d-none');
        prompt.classList.remove('d-none');
    } else {
        form.classList.remove('d-none');
        prompt.classList.add('d-none');
    }
}

function renderReviews(reviews) {
    const list = document.getElementById('reviewsList');
    const currentUser = getCurrentUser();
    list.innerHTML = '';

    if (reviews.length === 0) {
        list.innerHTML = '<p class="text-muted small mb-0">No reviews yet. Be the first to review this book.</p>';
        return;
    }

    for (const review of reviews) {
        const isOwner = currentUser && currentUser.id === review.user_id;
        const canDelete = isOwner || (currentUser && currentUser.role === 'admin');

        const card = document.createElement('div');
        card.className = 'border rounded p-3 bg-white';
        card.innerHTML = `
            <div class="d-flex justify-content-between align-items-start gap-2 mb-1">
                <div>
                    <strong class="small">${escapeHtml(review.full_name)}</strong>
                    <span class="rating-stars ms-2">${renderStars(review.rating)}</span>
                </div>
                <div class="d-flex align-items-center gap-2">
                    <span class="text-muted small">${formatDate(review.created_at)}</span>
                    ${isOwner ? '<button type="button" class="btn btn-link btn-sm p-0 text-decoration-none edit-review-btn">Edit</button>' : ''}
                    ${canDelete ? '<button type="button" class="btn btn-link btn-sm p-0 text-danger text-decoration-none delete-review-btn">Delete</button>' : ''}
                </div>
            </div>
            <p class="mb-0 small">${escapeHtml(review.comment)}</p>
        `;

        if (isOwner) {
            card.querySelector('.edit-review-btn').addEventListener('click', () => {
                document.getElementById('editingReviewId').value = String(review.id);
                document.getElementById('reviewRating').value = String(review.rating);
                document.getElementById('reviewComment').value = review.comment;
                document.getElementById('reviewFormHeading').textContent = 'Edit Your Review';
                document.getElementById('submitReviewBtn').textContent = 'Save Changes';
                document.getElementById('cancelEditReviewBtn').classList.remove('d-none');
            });
        }

        if (canDelete) {
            card.querySelector('.delete-review-btn').addEventListener('click', async () => {
                try {
                    await apiRequest(`/api/reviews/${review.id}`, { method: 'DELETE' });
                    showToast('Review deleted.', 'success');
                    await openBookDetails(activeBook.id);
                    await loadBooks();
                } catch (err) {
                    showToast(err.message, 'danger');
                }
            });
        }

        list.appendChild(card);
    }
}

function renderCart() {
    const cart = getCart();
    const container = document.getElementById('cartItemsContainer');
    const emptyState = document.getElementById('cartEmptyState');
    const subtotalEl = document.getElementById('cartSubtotal');
    const checkoutBtn = document.getElementById('proceedCheckoutBtn');

    container.innerHTML = '';

    if (cart.length === 0) {
        emptyState.classList.remove('d-none');
        subtotalEl.textContent = formatCurrency(0);
        checkoutBtn.disabled = true;
        return;
    }

    emptyState.classList.add('d-none');
    checkoutBtn.disabled = false;

    let subtotal = 0;
    cart.forEach((item, index) => {
        subtotal += Number(item.price) * Number(item.quantity);
        const row = document.createElement('div');
        row.className = 'd-flex gap-3 border rounded p-2 align-items-center bg-white';
        row.innerHTML = `
            <img src="${escapeHtml(item.image_url || '')}" alt="${escapeHtml(item.title)}" class="cart-item-thumb">
            <div class="flex-grow-1 min-w-0">
                <div class="fw-semibold small text-truncate">${escapeHtml(item.title)}</div>
                <div class="text-muted small">${formatCurrency(item.price)} each</div>
                <div class="d-flex align-items-center gap-2 mt-1">
                    <button type="button" class="btn btn-outline-secondary btn-sm py-0 px-2 qty-dec">-</button>
                    <span class="small fw-semibold">${item.quantity}</span>
                    <button type="button" class="btn btn-outline-secondary btn-sm py-0 px-2 qty-inc">+</button>
                    <button type="button" class="btn btn-link btn-sm text-danger ms-auto p-0 remove-item">
                        <i class="bi bi-trash"></i>
                    </button>
                </div>
            </div>
        `;

        attachCoverFallback(row.querySelector('img'), item.title, item.author);

        row.querySelector('.qty-dec').addEventListener('click', () => {
            const updated = getCart();
            if (updated[index].quantity > 1) {
                updated[index].quantity -= 1;
            } else {
                updated.splice(index, 1);
            }
            saveCart(updated);
            renderCart();
        });

        row.querySelector('.qty-inc').addEventListener('click', () => {
            const updated = getCart();
            if (updated[index].quantity < updated[index].stock_quantity) {
                updated[index].quantity += 1;
                saveCart(updated);
                renderCart();
            } else {
                showToast(`Maximum stock (${updated[index].stock_quantity}) reached.`, 'warning');
            }
        });

        row.querySelector('.remove-item').addEventListener('click', () => {
            const updated = getCart();
            updated.splice(index, 1);
            saveCart(updated);
            renderCart();
        });

        container.appendChild(row);
    });

    subtotalEl.textContent = formatCurrency(subtotal);
}

function bindEvents() {
    document.getElementById('searchInput').addEventListener('input', () => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(loadBooks, 250);
    });

    document.getElementById('categoryFilter').addEventListener('change', loadBooks);
    document.getElementById('sortFilter').addEventListener('change', loadBooks);
    document.getElementById('inStockToggle').addEventListener('change', loadBooks);

    document.getElementById('resetFiltersBtn').addEventListener('click', () => {
        document.getElementById('searchInput').value = '';
        document.getElementById('categoryFilter').value = 'all';
        document.getElementById('sortFilter').value = 'newest';
        document.getElementById('inStockToggle').checked = false;
        loadBooks();
    });

    document.getElementById('detailAddToCartBtn').addEventListener('click', () => {
        if (activeBook && addToCart(activeBook, 1)) {
            renderCart();
        }
    });

    document.getElementById('audioPreviewBtn').addEventListener('click', () => {
        if (!activeBook) return;
        const btn = document.getElementById('audioPreviewBtn');
        if (!('speechSynthesis' in window)) {
            showToast('Audio preview is not supported in this browser.', 'warning');
            return;
        }
        if (btn.dataset.playing === 'true') {
            stopAudioPreview();
            return;
        }
        const utterance = new SpeechSynthesisUtterance(
            `${activeBook.title}, by ${activeBook.author}. ${activeBook.description}`
        );
        utterance.rate = 0.98;
        utterance.onend = () => stopAudioPreview();
        utterance.onerror = () => stopAudioPreview();
        btn.dataset.playing = 'true';
        btn.innerHTML = '<i class="bi bi-stop-circle me-1"></i>Stop Audio Preview';
        window.speechSynthesis.speak(utterance);
    });

    document.getElementById('bookDetailModal').addEventListener('hidden.bs.modal', stopAudioPreview);

    document.getElementById('cancelEditReviewBtn').addEventListener('click', resetReviewFormState);

    document.getElementById('reviewForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        if (!form.checkValidity()) {
            form.classList.add('was-validated');
            return;
        }

        const editingId = document.getElementById('editingReviewId').value;
        const rating = Number(document.getElementById('reviewRating').value);
        const comment = document.getElementById('reviewComment').value.trim();

        try {
            if (editingId) {
                await apiRequest(`/api/reviews/${editingId}`, {
                    method: 'PUT',
                    body: JSON.stringify({ rating, comment })
                });
                showToast('Review updated.', 'success');
            } else {
                await apiRequest(`/api/books/${activeBook.id}/reviews`, {
                    method: 'POST',
                    body: JSON.stringify({ rating, comment })
                });
                showToast('Review submitted!', 'success');
            }
            await openBookDetails(activeBook.id);
            await loadBooks();
        } catch (err) {
            showToast(err.message, 'danger');
        }
    });

    document.getElementById('proceedCheckoutBtn').addEventListener('click', () => {
        const user = getCurrentUser();
        const token = getToken();
        if (!user || !token) {
            showToast('Please sign in to place an order.', 'warning');
            window.location.href = '/login.html';
            return;
        }

        const cart = getCart();
        const total = cart.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0);
        document.getElementById('checkoutTotalDisplay').textContent = formatCurrency(total);
        document.getElementById('checkoutAddress').value = user.shippingAddress || '';
        document.getElementById('checkoutAlert').classList.add('d-none');
        document.getElementById('checkoutForm').classList.remove('was-validated');

        cartOffcanvas.hide();
        checkoutModal.show();
    });

    document.getElementById('checkoutPaymentMethod').addEventListener('change', (e) => {
        const isCard = e.target.value === 'card_simulated';
        const cardGroup = document.getElementById('cardFieldsGroup');
        cardGroup.classList.toggle('d-none', !isCard);
        cardGroup.querySelectorAll('input').forEach((input) => {
            input.required = isCard;
        });
    });

    document.getElementById('checkoutForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const alertEl = document.getElementById('checkoutAlert');
        alertEl.classList.add('d-none');

        if (!form.checkValidity()) {
            form.classList.add('was-validated');
            return;
        }

        const cart = getCart();
        const payload = {
            shippingAddress: document.getElementById('checkoutAddress').value.trim(),
            paymentMethod: document.getElementById('checkoutPaymentMethod').value,
            items: cart.map((item) => ({ bookId: item.bookId, quantity: item.quantity }))
        };

        try {
            const btn = document.getElementById('placeOrderSubmitBtn');
            btn.disabled = true;
            await apiRequest('/api/orders', {
                method: 'POST',
                body: JSON.stringify(payload)
            });
            saveCart([]);
            renderCart();
            checkoutModal.hide();
            await loadBooks();
            showToast('Order placed successfully! View it in your profile.', 'success');
        } catch (err) {
            alertEl.textContent = err.message;
            alertEl.classList.remove('d-none');
        } finally {
            document.getElementById('placeOrderSubmitBtn').disabled = false;
        }
    });
}

document.addEventListener('DOMContentLoaded', async () => {
    renderNavbarAuth('catalog');
    detailModal = new window.bootstrap.Modal(document.getElementById('bookDetailModal'));
    checkoutModal = new window.bootstrap.Modal(document.getElementById('checkoutModal'));
    cartOffcanvas = new window.bootstrap.Offcanvas(document.getElementById('cartOffcanvas'));

    bindEvents();
    renderCart();

    try {
        await Promise.all([loadCategories(), loadBooks()]);
    } catch (err) {
        showToast(`Failed to load bookstore catalog: ${err.message}`, 'danger');
    }
});
