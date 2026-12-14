require('dotenv/config');
const app = require('./app');
const { pool } = require('./config/db');

const PORT = Number(process.env.PORT || 3000);

async function startServer() {
    try {
        await pool.query('SELECT 1');
        const server = app.listen(PORT, () => {
            console.log(`BookNest server running on http://localhost:${PORT} (${process.env.NODE_ENV || 'development'})`);
        });

        const shutdown = async (signal) => {
            console.log(`Received ${signal}. Closing HTTP server and PostgreSQL pool...`);
            server.close(async () => {
                await pool.end();
                console.log('Graceful shutdown complete.');
                process.exit(0);
            });
        };

        process.on('SIGTERM', () => shutdown('SIGTERM'));
        process.on('SIGINT', () => shutdown('SIGINT'));
    } catch (err) {
        console.error('Failed to connect to PostgreSQL on startup:', err);
        process.exit(1);
    }
}

startServer();
