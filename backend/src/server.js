
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import smallWinRoutes from './routes/smallWinRoutes.js';
import cookieParser from 'cookie-parser';
import authRoutes from './routes/authRoutes.js';

import pool from './config/database.js';
import affirmationRoutes from './routes/affirmationRoutes.js';

dotenv.config();

const app = express();
app.set('trust proxy', 1);
// Middleware
const allowedOrigins = [
  'http://localhost:5173',
  'http://192.168.100.6:5173',
  process.env.FRONTEND_URL
].filter(Boolean);

app.use(cors({
  origin: allowedOrigins,
  credentials: true
}));


app.use(express.json());
app.use(cookieParser());

// Health check
app.get('/', (req, res) => {
    res.json({
        application: 'Dear Zaidan API',
        status: 'running'
    });
});

// API Routes
app.use('/api/affirmations', affirmationRoutes);
app.use('/api/small-wins', smallWinRoutes);
app.use('/api/auth', authRoutes);

// Start server
const PORT = process.env.PORT || 3000;

async function initializeAdminCredentials() {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS public.admin_credentials (
            id SMALLINT PRIMARY KEY CHECK (id = 1),
            username TEXT NOT NULL,
            password_hash TEXT NOT NULL,
            changed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
    `);

    const existing = await pool.query('SELECT id FROM public.admin_credentials WHERE id = 1');
    if (existing.rowCount === 0) {
        if (!process.env.ADMIN_USERNAME || !process.env.ADMIN_PASSWORD_HASH) {
            throw new Error('ADMIN_USERNAME and ADMIN_PASSWORD_HASH must be configured for first-time admin initialization');
        }
        await pool.query(
            `INSERT INTO public.admin_credentials (id, username, password_hash)
             VALUES (1, $1, $2)`,
            [process.env.ADMIN_USERNAME, process.env.ADMIN_PASSWORD_HASH]
        );
        console.log('Initial admin credentials imported from environment.');
    }
}

async function startServer() {
    try {
        await pool.query('SELECT NOW()');
        console.log('PostgreSQL connected successfully!');

        // Ensure the admin table exists and the initial admin row is created
        // before accepting login requests. Without this call, /auth/login can
        // fail with HTTP 500 because admin_credentials does not exist.
        await initializeAdminCredentials();
        console.log('Admin credentials table is ready.');

        if (!process.env.JWT_SECRET) {
            throw new Error('JWT_SECRET is missing from the backend environment');
        }

        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });
    } catch (error) {
        console.error('Server startup failed:', error);
        process.exit(1);
    }
}

startServer();
