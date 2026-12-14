import {
    apiRequest,
    escapeHtml,
    formatCurrency,
    formatDate,
    getCurrentUser,
    getToken,
    renderNavbarAuth,
    saveAuthSession,
    showToast
} from './api.js';

const STATUS_BADGES = {
    pending: 'text-bg-warning',
    processing: 'text-bg-info',
    shipped: 'text-bg-primary',
    delivered: 'text-bg-success',
    cancelled: 'text-bg-danger'
};

async function loadProfile() {
    const data = await apiRequest('/api/users/profile');
    const u = data.user;
    document.getElementById('profEmail').value = u.email;
    document.getElementById('profFullName').value = u.fullName || '';
    document.getElementById('profPhone').value = u.phone || '';
    document.getElementById('profAddress').value = u.shippingAddress || '';
    document.getElementById('profileSubtitle').textContent = `Member since ${formatDate(u.createdAt)} • ${u.orderCount} orders • ${u.reviewCount} reviews`;

    const token = getToken();
    if (token) {
        saveAuthSession(token, u);
        renderNavbarAuth('profile');
    }
}

async function loadMyOrders() {
    const data = await apiRequest('/api/orders/my');
    const orders = data.orders || [];
    const container = document.getElementById('ordersContainer');
    const emptyEl = document.getElementById('ordersEmptyState');
    document.getElementById('orderCountBadge').textContent = String(orders.length);

    container.innerHTML = '';
    if (orders.length === 0) {
        emptyEl.classList.remove('d-none');
        return;
    }
    emptyEl.classList.add('d-none');

    for (const order of orders) {
        const badgeCls = STATUS_BADGES[order.status] || 'text-bg-secondary';
        const itemsHtml = (order.items || [])
            .map(
                (item) => `
                    <li class="list-group-item d-flex justify-content-between align-items-center px-0 py-1 border-0 small">
                        <span>${escapeHtml(item.title)} <span class="text-muted">× ${item.quantity}</span></span>
                        <span class="fw-semibold">${formatCurrency(item.unit_price * item.quantity)}</span>
                    </li>
                `
            )
            .join('');

        const card = document.createElement('div');
        card.className = 'border rounded p-3 bg-light';
        card.innerHTML = `
            <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                <div>
                    <span class="fw-bold">Order #${order.id}</span>
                    <span class="text-muted small ms-2">${formatDate(order.created_at)}</span>
                </div>
                <span class="badge ${badgeCls} text-uppercase">${escapeHtml(order.status)}</span>
            </div>
            <div class="small text-muted mb-2">
                <div><strong>Ship to:</strong> ${escapeHtml(order.shipping_address)}</div>
                <div><strong>Payment:</strong> ${escapeHtml(order.payment_method.replace(/_/g, ' '))}</div>
            </div>
            <ul class="list-group list-group-flush mb-2 bg-transparent">${itemsHtml}</ul>
            <div class="d-flex justify-content-between align-items-center border-top pt-2">
                <span class="fw-bold">Total: ${formatCurrency(order.total_amount)}</span>
                ${order.status === 'pending' ? '<button type="button" class="btn btn-outline-danger btn-sm cancel-order-btn">Cancel Order</button>' : ''}
            </div>
        `;

        const cancelBtn = card.querySelector('.cancel-order-btn');
        if (cancelBtn) {
            cancelBtn.addEventListener('click', async () => {
                try {
                    await apiRequest(`/api/orders/${order.id}/cancel`, { method: 'PATCH' });
                    showToast(`Order #${order.id} cancelled and stock restored.`, 'success');
                    await loadMyOrders();
                } catch (err) {
                    showToast(err.message, 'danger');
                }
            });
        }

        container.appendChild(card);
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    const token = getToken();
    const user = getCurrentUser();
    if (!token || !user) {
        window.location.href = '/login.html';
        return;
    }

    renderNavbarAuth('profile');

    document.getElementById('profileForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        if (!form.checkValidity()) {
            form.classList.add('was-validated');
            return;
        }
        try {
            await apiRequest('/api/users/profile', {
                method: 'PUT',
                body: JSON.stringify({
                    fullName: document.getElementById('profFullName').value.trim(),
                    phone: document.getElementById('profPhone').value.trim() || null,
                    shippingAddress: document.getElementById('profAddress').value.trim() || null
                })
            });
            showToast('Profile updated successfully.', 'success');
            await loadProfile();
        } catch (err) {
            showToast(err.message, 'danger');
        }
    });

    document.getElementById('passwordForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        if (!form.checkValidity()) {
            form.classList.add('was-validated');
            return;
        }
        try {
            await apiRequest('/api/users/password', {
                method: 'PUT',
                body: JSON.stringify({
                    currentPassword: document.getElementById('currentPassword').value,
                    newPassword: document.getElementById('newPassword').value
                })
            });
            form.reset();
            form.classList.remove('was-validated');
            showToast('Password updated successfully.', 'success');
        } catch (err) {
            showToast(err.message, 'danger');
        }
    });

    try {
        await Promise.all([loadProfile(), loadMyOrders()]);
    } catch (err) {
        showToast(err.message, 'danger');
    }
});
