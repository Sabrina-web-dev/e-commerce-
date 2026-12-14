process.env.NODE_ENV = 'test';
require('dotenv/config');

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { runInit } = require('../scripts/initDb');
const app = require('../src/app');
const { pool } = require('../src/config/db');

describe('BookNest RESTful API — Functional, Validation & Security Tests', () => {
    let customerToken = '';
    let adminToken = '';
    let createdBookId = null;
    let createdReviewId = null;
    let createdOrderId = null;
    let targetBookInitialStock = 0;

    before(async () => {
        await runInit();
    });

    after(async () => {
        await pool.end();
    });

    it('1. GET /api/health returns 200 OK with Helmet security and rate-limit headers', async () => {
        const res = await request(app).get('/api/health');
        assert.equal(res.status, 200);
        assert.equal(res.body.status, 'ok');
        assert.equal(res.body.database, 'connected');
        assert.equal(res.headers['x-content-type-options'], 'nosniff');
        assert.ok(res.headers['content-security-policy'], 'Expected CSP header from Helmet');
        assert.ok(res.headers['ratelimit-limit'], 'Expected RateLimit-Limit header');
    });

    it('2. POST /api/auth/register rejects invalid registration payload with 400', async () => {
        const res = await request(app).post('/api/auth/register').send({
            fullName: 'A',
            email: 'not-an-email',
            password: '123'
        });
        assert.equal(res.status, 400);
        assert.equal(res.body.error, 'Validation failed');
        assert.ok(Array.isArray(res.body.details) && res.body.details.length >= 3);
    });

    it('3. POST /api/auth/register creates a new customer and returns 201 + JWT', async () => {
        const res = await request(app).post('/api/auth/register').send({
            fullName: 'Test Reader',
            email: 'reader.test@booknest.co.uk',
            password: 'Password123',
            phone: '+44 7700 900999',
            shippingAddress: '10 Priory Street, Coventry CV1 5FB'
        });
        assert.equal(res.status, 201);
        assert.ok(res.body.token);
        assert.equal(res.body.user.role, 'customer');
        customerToken = res.body.token;
    });

    it('4. POST /api/auth/register rejects duplicate email with 409 Conflict', async () => {
        const res = await request(app).post('/api/auth/register').send({
            fullName: 'Duplicate Reader',
            email: 'reader.test@booknest.co.uk',
            password: 'Password123'
        });
        assert.equal(res.status, 409);
    });

    it('5. POST /api/auth/login authenticates admin (200) and rejects wrong password (401)', async () => {
        const badRes = await request(app).post('/api/auth/login').send({
            email: 'admin@booknest.co.uk',
            password: 'WrongPassword99'
        });
        assert.equal(badRes.status, 401);

        const okRes = await request(app).post('/api/auth/login').send({
            email: 'admin@booknest.co.uk',
            password: 'Admin@1234'
        });
        assert.equal(okRes.status, 200);
        assert.ok(okRes.body.token);
        assert.equal(okRes.body.user.role, 'admin');
        adminToken = okRes.body.token;
    });

    it('6. GET /api/books returns seeded books and filters by search and category', async () => {
        const allRes = await request(app).get('/api/books');
        assert.equal(allRes.status, 200);
        assert.ok(allRes.body.books.length >= 12);

        const filteredRes = await request(app).get('/api/books?search=Clean%20Code&category=software-engineering');
        assert.equal(filteredRes.status, 200);
        assert.equal(filteredRes.body.books.length, 1);
        assert.match(filteredRes.body.books[0].title, /Clean Code/i);
    });

    it('7. GET /api/books neutralizes SQL injection payload via parameterized queries', async () => {
        const sqliPayload = encodeURIComponent("' OR 1=1; DROP TABLE books; --");
        const sqliRes = await request(app).get(`/api/books?search=${sqliPayload}`);
        assert.equal(sqliRes.status, 200);
        assert.equal(sqliRes.body.books.length, 0);

        // Verify books table still exists and holds all records
        const verifyRes = await request(app).get('/api/books');
        assert.equal(verifyRes.status, 200);
        assert.ok(verifyRes.body.books.length >= 12);
    });

    it('8. POST /api/books enforces RBAC: 401 without token and 403 for customer token', async () => {
        const bookPayload = {
            title: 'Refactoring: Improving the Design of Existing Code',
            author: 'Martin Fowler',
            isbn: '9780134757599',
            categoryId: 1,
            description: 'Classic guide to improving internal code structure safely without changing observable behaviour.',
            price: 39.99,
            stockQuantity: 10,
            publishedYear: 2018
        };

        const unauthRes = await request(app).post('/api/books').send(bookPayload);
        assert.equal(unauthRes.status, 401);

        const forbiddenRes = await request(app)
            .post('/api/books')
            .set('Authorization', `Bearer ${customerToken}`)
            .send(bookPayload);
        assert.equal(forbiddenRes.status, 403);
    });

    it('9. Admin can create (201) and update (200) a book via REST API', async () => {
        const createRes = await request(app)
            .post('/api/books')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                title: 'Refactoring: Improving the Design of Existing Code',
                author: 'Martin Fowler',
                isbn: '9780134757599',
                categoryId: 1,
                description: 'Classic guide to improving internal code structure safely without changing observable behaviour.',
                price: 39.99,
                stockQuantity: 10,
                publishedYear: 2018
            });
        assert.equal(createRes.status, 201);
        createdBookId = createRes.body.book.id;
        targetBookInitialStock = createRes.body.book.stock_quantity;

        const updateRes = await request(app)
            .put(`/api/books/${createdBookId}`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                title: 'Refactoring (2nd Edition)',
                author: 'Martin Fowler',
                isbn: '9780134757599',
                categoryId: 1,
                description: 'Updated JavaScript edition covering structured refactoring techniques and test safety nets.',
                price: 41.5,
                stockQuantity: 10,
                publishedYear: 2018
            });
        assert.equal(updateRes.status, 200);
        assert.equal(updateRes.body.book.title, 'Refactoring (2nd Edition)');
        assert.equal(updateRes.body.book.price, 41.5);
    });

    it('10. Customer can create (201), update (200), and delete (200) their own review', async () => {
        const createRev = await request(app)
            .post(`/api/books/${createdBookId}/reviews`)
            .set('Authorization', `Bearer ${customerToken}`)
            .send({
                rating: 5,
                comment: 'Very clear explanation of refactoring patterns.'
            });
        assert.equal(createRev.status, 201);
        createdReviewId = createRev.body.review.id;

        const updateRev = await request(app)
            .put(`/api/reviews/${createdReviewId}`)
            .set('Authorization', `Bearer ${customerToken}`)
            .send({
                rating: 4,
                comment: 'Solid practical patterns for everyday backend code.'
            });
        assert.equal(updateRev.status, 200);
        assert.equal(updateRev.body.review.rating, 4);

        const deleteRev = await request(app)
            .delete(`/api/reviews/${createdReviewId}`)
            .set('Authorization', `Bearer ${customerToken}`);
        assert.equal(deleteRev.status, 200);
    });

    it('11. POST /api/orders places order transactionally (201) and decrements book stock', async () => {
        const orderRes = await request(app)
            .post('/api/orders')
            .set('Authorization', `Bearer ${customerToken}`)
            .send({
                shippingAddress: '10 Priory Street, Coventry CV1 5FB',
                paymentMethod: 'card_simulated',
                items: [{ bookId: createdBookId, quantity: 3 }]
            });
        assert.equal(orderRes.status, 201);
        assert.equal(orderRes.body.order.status, 'pending');
        assert.equal(orderRes.body.order.total_amount, 124.5);
        createdOrderId = orderRes.body.order.id;

        const bookCheck = await request(app).get(`/api/books/${createdBookId}`);
        assert.equal(bookCheck.body.book.stock_quantity, targetBookInitialStock - 3);
    });

    it('12. POST /api/orders rejects over-stock quantity with 400 and leaves stock unchanged', async () => {
        const failOrder = await request(app)
            .post('/api/orders')
            .set('Authorization', `Bearer ${customerToken}`)
            .send({
                shippingAddress: '10 Priory Street, Coventry CV1 5FB',
                paymentMethod: 'paypal_simulated',
                items: [{ bookId: createdBookId, quantity: 99 }]
            });
        assert.equal(failOrder.status, 400);

        const bookCheck = await request(app).get(`/api/books/${createdBookId}`);
        assert.equal(bookCheck.body.book.stock_quantity, targetBookInitialStock - 3);
    });

    it('13. PATCH /api/orders/:id/cancel cancels pending order (200) and restores stock', async () => {
        const cancelRes = await request(app)
            .patch(`/api/orders/${createdOrderId}/cancel`)
            .set('Authorization', `Bearer ${customerToken}`);
        assert.equal(cancelRes.status, 200);
        assert.equal(cancelRes.body.order.status, 'cancelled');

        const bookCheck = await request(app).get(`/api/books/${createdBookId}`);
        assert.equal(bookCheck.body.book.stock_quantity, targetBookInitialStock);
    });

    it('14. Admin deletes an un-ordered book (200) and cannot delete a book referenced by orders (409)', async () => {
        const freshBookRes = await request(app)
            .post('/api/books')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                title: 'Temporary Test Book',
                author: 'Test Author',
                isbn: '9780000000001',
                categoryId: 1,
                description: 'Temporary book created to verify clean DELETE functionality.',
                price: 12.0,
                stockQuantity: 5
            });
        assert.equal(freshBookRes.status, 201);
        const tempBookId = freshBookRes.body.book.id;

        const deleteFresh = await request(app)
            .delete(`/api/books/${tempBookId}`)
            .set('Authorization', `Bearer ${adminToken}`);
        assert.equal(deleteFresh.status, 200);

        // createdBookId is referenced by the cancelled order_items row, so FK integrity returns 409
        const deleteOrdered = await request(app)
            .delete(`/api/books/${createdBookId}`)
            .set('Authorization', `Bearer ${adminToken}`);
        assert.equal(deleteOrdered.status, 409);
    });
});
