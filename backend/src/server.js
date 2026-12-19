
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

async function startServer() {
    try {
        await pool.query('SELECT NOW()');

        console.log('PostgreSQL connected successfully!');

        app.listen(PORT, () => {
            console.log(`Server running at http://localhost:${PORT}`);
        });

    } catch (error) {
        console.error('Database connection failed:', error.message);
        process.exit(1);
    }
}

startServer();
