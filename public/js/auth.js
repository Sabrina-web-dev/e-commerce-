import { apiRequest, saveAuthSession, renderNavbarAuth, getToken, getCurrentUser } from './api.js';

function showAuthError(message) {
    const alertEl = document.getElementById('authErrorAlert');
    if (!alertEl) return;
    alertEl.textContent = message;
    alertEl.classList.remove('d-none');
}

function redirectAfterAuth(user) {
    if (user && user.role === 'admin') {
        window.location.href = '/admin.html';
    } else {
        window.location.href = '/index.html';
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const isLoginPage = Boolean(document.getElementById('loginForm'));
    renderNavbarAuth(isLoginPage ? 'login' : 'register');

    const existingUser = getCurrentUser();
    if (getToken() && existingUser) {
        redirectAfterAuth(existingUser);
        return;
    }

    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        document.getElementById('fillCustomerBtn').addEventListener('click', () => {
            document.getElementById('loginEmail').value = 'customer@booknest.co.uk';
            document.getElementById('loginPassword').value = 'Customer@1234';
        });

        document.getElementById('fillAdminBtn').addEventListener('click', () => {
            document.getElementById('loginEmail').value = 'admin@booknest.co.uk';
            document.getElementById('loginPassword').value = 'Admin@1234';
        });

        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            document.getElementById('authErrorAlert').classList.add('d-none');

            if (!loginForm.checkValidity()) {
                loginForm.classList.add('was-validated');
                return;
            }

            const btn = document.getElementById('loginSubmitBtn');
            btn.disabled = true;
            try {
                const data = await apiRequest('/api/auth/login', {
                    method: 'POST',
                    body: JSON.stringify({
                        email: document.getElementById('loginEmail').value.trim(),
                        password: document.getElementById('loginPassword').value
                    })
                });
                saveAuthSession(data.token, data.user);
                redirectAfterAuth(data.user);
            } catch (err) {
                showAuthError(err.message);
            } finally {
                btn.disabled = false;
            }
        });
    }

    const registerForm = document.getElementById('registerForm');
    if (registerForm) {
        const pwInput = document.getElementById('regPassword');
        const confirmInput = document.getElementById('regConfirmPassword');

        const syncPasswordMatch = () => {
            if (confirmInput.value && confirmInput.value !== pwInput.value) {
                confirmInput.setCustomValidity('Passwords do not match.');
            } else {
                confirmInput.setCustomValidity('');
            }
        };

        pwInput.addEventListener('input', syncPasswordMatch);
        confirmInput.addEventListener('input', syncPasswordMatch);

        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            document.getElementById('authErrorAlert').classList.add('d-none');
            syncPasswordMatch();

            if (!registerForm.checkValidity()) {
                registerForm.classList.add('was-validated');
                return;
            }

            const btn = document.getElementById('registerSubmitBtn');
            btn.disabled = true;
            try {
                const data = await apiRequest('/api/auth/register', {
                    method: 'POST',
                    body: JSON.stringify({
                        fullName: document.getElementById('regFullName').value.trim(),
                        email: document.getElementById('regEmail').value.trim(),
                        password: pwInput.value,
                        phone: document.getElementById('regPhone').value.trim() || undefined,
                        shippingAddress: document.getElementById('regAddress').value.trim() || undefined
                    })
                });
                saveAuthSession(data.token, data.user);
                redirectAfterAuth(data.user);
            } catch (err) {
                showAuthError(err.message);
            } finally {
                btn.disabled = false;
            }
        });
    }
});
