import {
    apiRequest,
    escapeHtml,
    formatCurrency,
    formatDate,
    getCurrentUser,
    getToken,
    renderNavbarAuth,
    showToast
} from './api.js';

let allBooks = [];
let allCategories = [];
let lastBreakdown = [];
let bookModal = null;
let categoryModal = null;

function drawCategoryChart(breakdown) {
    lastBreakdown = breakdown || [];
    const canvas = document.getElementById('categoryChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const width = Math.max(rect.width, 320);
    const height = 280;

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    if (lastBreakdown.length === 0) {
        ctx.fillStyle = '#6b7280';
        ctx.font = '14px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('No category data available.', width / 2, height / 2);
        return;
    }

    const padTop = 28;
    const padBottom = 56;
    const padLeft = 58;
    const padRight = 24;
    const chartW = width - padLeft - padRight;
    const chartH = height - padTop - padBottom;

    const maxRev = Math.max(...lastBreakdown.map((d) => Number(d.category_revenue || 0)), 10);
    const barSlot = chartW / lastBreakdown.length;
    const barW = Math.min(barSlot * 0.56, 68);

    // Gridlines
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 1;
    ctx.fillStyle = '#6b7280';
    ctx.font = '11px Inter, sans-serif';
    ctx.textAlign = 'right';

    for (let i = 0; i <= 4; i += 1) {
        const val = (maxRev / 4) * i;
        const y = padTop + chartH - (chartH * i) / 4;
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(width - padRight, y);
        ctx.stroke();
        ctx.fillText(`£${val.toFixed(0)}`, padLeft - 8, y + 4);
    }

    // Bars
    lastBreakdown.forEach((item, idx) => {
        const rev = Number(item.category_revenue || 0);
        const barH = (rev / maxRev) * chartH;
        const x = padLeft + idx * barSlot + (barSlot - barW) / 2;
        const y = padTop + chartH - barH;

        ctx.fillStyle = idx % 2 === 0 ? '#14213d' : '#d97706';
        ctx.beginPath();
        ctx.roundRect(x, y, barW, Math.max(barH, 2), [4, 4, 0, 0]);
        ctx.fill();

        // Value label above bar
        ctx.fillStyle = '#1f2937';
        ctx.font = 'bold 11px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`£${rev.toFixed(0)}`, x + barW / 2, y - 6);

        // Category label below axis
        const shortName = item.name.length > 14 ? `${item.name.slice(0, 13)}…` : item.name;
        ctx.fillStyle = '#374151';
        ctx.font = '11px Inter, sans-serif';
        ctx.fillText(shortName, x + barW / 2, padTop + chartH + 18);

        ctx.fillStyle = '#6b7280';
        ctx.font = '10px Inter, sans-serif';
        ctx.fillText(`${item.book_count} books`, x + barW / 2, padTop + chartH + 34);
    });
}

async function loadStats() {
    const data = await apiRequest('/api/admin/stats');
    const s = data.summary;
    document.getElementById('kpiRevenue').textContent = formatCurrency(s.totalRevenue);
    document.getElementById('kpiOrders').textContent = String(s.totalOrders);
    document.getElementById('kpiBooks').textContent = String(s.totalBooks);
    document.getElementById('kpiLowStock').textContent = String(s.lowStockBooks);
    drawCategoryChart(data.categoryBreakdown);
}

async function loadCategories() {
    const data = await apiRequest('/api/categories');
    allCategories = data.categories || [];
    renderCategoriesTable();
    populateCategorySelect();
}

function populateCategorySelect() {
    const select = document.getElementById('bookCategoryField');
    select.innerHTML = '';
    for (const cat of allCategories) {
        const opt = document.createElement('option');
        opt.value = String(cat.id);
        opt.textContent = cat.name;
        select.appendChild(opt);
    }
}

function renderCategoriesTable() {
    const tbody = document.getElementById('adminCategoriesTableBody');
    tbody.innerHTML = '';
    for (const cat of allCategories) {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td class="fw-semibold">${escapeHtml(cat.name)}</td>
            <td><code>${escapeHtml(cat.slug)}</code></td>
            <td><span class="badge text-bg-secondary">${cat.book_count}</span></td>
            <td class="text-muted">${escapeHtml(cat.description || '—')}</td>
            <td class="text-end text-nowrap">
                <button type="button" class="btn btn-outline-primary btn-sm edit-cat-btn me-1">Edit</button>
                <button type="button" class="btn btn-outline-danger btn-sm del-cat-btn">Delete</button>
            </td>
        `;

        tr.querySelector('.edit-cat-btn').addEventListener('click', () => {
            document.getElementById('categoryModalLabel').textContent = 'Edit Category';
            document.getElementById('catIdField').value = String(cat.id);
            document.getElementById('catNameField').value = cat.name;
            document.getElementById('catSlugField').value = cat.slug;
            document.getElementById('catDescField').value = cat.description || '';
            document.getElementById('categoryForm').classList.remove('was-validated');
            categoryModal.show();
        });

        tr.querySelector('.del-cat-btn').addEventListener('click', async () => {
            if (!window.confirm(`Delete category "${cat.name}"?`)) return;
            try {
                await apiRequest(`/api/categories/${cat.id}`, { method: 'DELETE' });
                showToast('Category deleted.', 'success');
                await Promise.all([loadCategories(), loadStats()]);
            } catch (err) {
                showToast(err.message, 'danger');
            }
        });

        tbody.appendChild(tr);
    }
}

async function loadBooks() {
    const data = await apiRequest('/api/books');
    allBooks = data.books || [];
    renderBooksTable();
}

function renderBooksTable() {
    const term = document.getElementById('adminBookSearch').value.trim().toLowerCase();
    const filtered = term
        ? allBooks.filter(
              (b) =>
                  b.title.toLowerCase().includes(term) ||
                  b.author.toLowerCase().includes(term) ||
                  b.isbn.toLowerCase().includes(term)
          )
        : allBooks;

    const tbody = document.getElementById('adminBooksTableBody');
    tbody.innerHTML = '';

    for (const book of filtered) {
        const stockBadge =
            book.stock_quantity <= 5
                ? `<span class="badge text-bg-danger">${book.stock_quantity}</span>`
                : `<span class="badge text-bg-success">${book.stock_quantity}</span>`;

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>
                <div class="fw-semibold">${escapeHtml(book.title)}</div>
                <div class="text-muted small">ISBN: ${escapeHtml(book.isbn)}</div>
            </td>
            <td>${escapeHtml(book.author)}</td>
            <td>${escapeHtml(book.category_name)}</td>
            <td class="fw-semibold">${formatCurrency(book.price)}</td>
            <td>${stockBadge}</td>
            <td class="text-end text-nowrap">
                <button type="button" class="btn btn-outline-primary btn-sm edit-book-btn me-1">Edit</button>
                <button type="button" class="btn btn-outline-danger btn-sm del-book-btn">Delete</button>
            </td>
        `;

        tr.querySelector('.edit-book-btn').addEventListener('click', () => {
            document.getElementById('bookModalLabel').textContent = 'Edit Book';
            document.getElementById('bookIdField').value = String(book.id);
            document.getElementById('bookTitleField').value = book.title;
            document.getElementById('bookCategoryField').value = String(book.category_id);
            document.getElementById('bookAuthorField').value = book.author;
            document.getElementById('bookIsbnField').value = book.isbn;
            document.getElementById('bookPriceField').value = String(book.price);
            document.getElementById('bookStockField').value = String(book.stock_quantity);
            document.getElementById('bookYearField').value = book.published_year || '';
            document.getElementById('bookImageField').value = book.image_url || '';
            document.getElementById('bookDescField').value = book.description;
            document.getElementById('bookForm').classList.remove('was-validated');
            bookModal.show();
        });

        tr.querySelector('.del-book-btn').addEventListener('click', async () => {
            if (!window.confirm(`Delete book "${book.title}"?`)) return;
            try {
                await apiRequest(`/api/books/${book.id}`, { method: 'DELETE' });
                showToast('Book deleted.', 'success');
                await Promise.all([loadBooks(), loadCategories(), loadStats()]);
            } catch (err) {
                showToast(err.message, 'danger');
            }
        });

        tbody.appendChild(tr);
    }
}

async function loadOrders() {
    const data = await apiRequest('/api/orders');
    const orders = data.orders || [];
    const tbody = document.getElementById('adminOrdersTableBody');
    tbody.innerHTML = '';

    const statuses = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];

    for (const order of orders) {
        const itemSummary = (order.items || [])
            .map((i) => `${escapeHtml(i.title)} ×${i.quantity}`)
            .join(', ');

        const optionsHtml = statuses
            .map((s) => `<option value="${s}" ${order.status === s ? 'selected' : ''}>${s}</option>`)
            .join('');

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td class="fw-bold">#${order.id}</td>
            <td>
                <div>${escapeHtml(order.customer_name)}</div>
                <div class="text-muted small">${escapeHtml(order.customer_email)}</div>
            </td>
            <td class="small">${itemSummary}</td>
            <td class="fw-semibold">${formatCurrency(order.total_amount)}</td>
            <td class="text-nowrap">${formatDate(order.created_at)}</td>
            <td>
                <select class="form-select form-select-sm order-status-select" aria-label="Order #${order.id} status">
                    ${optionsHtml}
                </select>
            </td>
        `;

        tr.querySelector('.order-status-select').addEventListener('change', async (e) => {
            try {
                await apiRequest(`/api/orders/${order.id}/status`, {
                    method: 'PATCH',
                    body: JSON.stringify({ status: e.target.value })
                });
                showToast(`Order #${order.id} status updated to ${e.target.value}.`, 'success');
                await Promise.all([loadStats(), loadBooks()]);
            } catch (err) {
                showToast(err.message, 'danger');
                await loadOrders();
            }
        });

        tbody.appendChild(tr);
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    const token = getToken();
    const user = getCurrentUser();
    if (!token || !user || user.role !== 'admin') {
        window.location.href = '/index.html';
        return;
    }

    renderNavbarAuth('admin');
    bookModal = new window.bootstrap.Modal(document.getElementById('bookModal'));
    categoryModal = new window.bootstrap.Modal(document.getElementById('categoryModal'));

    document.getElementById('adminBookSearch').addEventListener('input', renderBooksTable);

    document.getElementById('openAddBookBtn').addEventListener('click', () => {
        document.getElementById('bookModalLabel').textContent = 'Add New Book';
        document.getElementById('bookForm').reset();
        document.getElementById('bookIdField').value = '';
        document.getElementById('bookForm').classList.remove('was-validated');
        bookModal.show();
    });

    document.getElementById('openAddCategoryBtn').addEventListener('click', () => {
        document.getElementById('categoryModalLabel').textContent = 'Add New Category';
        document.getElementById('categoryForm').reset();
        document.getElementById('catIdField').value = '';
        document.getElementById('categoryForm').classList.remove('was-validated');
        categoryModal.show();
    });

    document.getElementById('bookForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        if (!form.checkValidity()) {
            form.classList.add('was-validated');
            return;
        }

        const bookId = document.getElementById('bookIdField').value;
        const payload = {
            title: document.getElementById('bookTitleField').value.trim(),
            categoryId: Number(document.getElementById('bookCategoryField').value),
            author: document.getElementById('bookAuthorField').value.trim(),
            isbn: document.getElementById('bookIsbnField').value.trim(),
            price: Number(document.getElementById('bookPriceField').value),
            stockQuantity: Number(document.getElementById('bookStockField').value),
            publishedYear: document.getElementById('bookYearField').value ? Number(document.getElementById('bookYearField').value) : undefined,
            imageUrl: document.getElementById('bookImageField').value.trim() || undefined,
            description: document.getElementById('bookDescField').value.trim()
        };

        try {
            if (bookId) {
                await apiRequest(`/api/books/${bookId}`, { method: 'PUT', body: JSON.stringify(payload) });
                showToast('Book updated successfully.', 'success');
            } else {
                await apiRequest('/api/books', { method: 'POST', body: JSON.stringify(payload) });
                showToast('Book added successfully.', 'success');
            }
            bookModal.hide();
            await Promise.all([loadBooks(), loadCategories(), loadStats()]);
        } catch (err) {
            showToast(err.message, 'danger');
        }
    });

    document.getElementById('categoryForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        if (!form.checkValidity()) {
            form.classList.add('was-validated');
            return;
        }

        const catId = document.getElementById('catIdField').value;
        const payload = {
            name: document.getElementById('catNameField').value.trim(),
            slug: document.getElementById('catSlugField').value.trim() || undefined,
            description: document.getElementById('catDescField').value.trim() || null
        };

        try {
            if (catId) {
                await apiRequest(`/api/categories/${catId}`, { method: 'PUT', body: JSON.stringify(payload) });
                showToast('Category updated.', 'success');
            } else {
                await apiRequest('/api/categories', { method: 'POST', body: JSON.stringify(payload) });
                showToast('Category created.', 'success');
            }
            categoryModal.hide();
            await Promise.all([loadCategories(), loadStats()]);
        } catch (err) {
            showToast(err.message, 'danger');
        }
    });

    window.addEventListener('resize', () => drawCategoryChart(lastBreakdown));

    try {
        await Promise.all([loadCategories(), loadBooks(), loadOrders(), loadStats()]);
    } catch (err) {
        showToast(err.message, 'danger');
    }
});
