import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import pool from '../config/database.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts. Try again later.' }
});

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
  maxAge: 8 * 60 * 60 * 1000
};

router.post('/login', loginLimiter, async (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
      return res.status(400).json({ success: false, message: 'Username and password are required' });
    }

    const result = await pool.query(
      'SELECT username, password_hash FROM public.admin_credentials WHERE id = 1'
    );
    const admin = result.rows[0];
    if (!admin) return res.status(503).json({ success: false, message: 'Admin credentials are not initialized' });

    const validPassword = await bcrypt.compare(password, admin.password_hash);
    if (username.trim() !== admin.username || !validPassword) {
      return res.status(401).json({ success: false, message: 'Invalid username or password' });
    }

    const token = jwt.sign({ username: admin.username, role: 'admin' }, process.env.JWT_SECRET, { expiresIn: '8h' });
    res.cookie('token', token, cookieOptions);
    return res.status(200).json({
      success: true,
      message: 'Login successful',
      user: { username: admin.username, role: 'admin' }
    });
  } catch (error) {
    console.error('Login error:', error.message);
    return res.status(500).json({ success: false, message: 'Login failed' });
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.status(200).json({
    success: true,
    user: { username: req.user.username, role: 'admin' }
  });
});

router.patch('/password', requireAuth, async (req, res) => {
  try {
    const { currentPassword, username, newPassword } = req.body || {};
    if (
      typeof currentPassword !== 'string' ||
      typeof username !== 'string' ||
      !username.trim() ||
      typeof newPassword !== 'string' ||
      newPassword.length < 12
    ) {
      return res.status(400).json({
        success: false,
        message: 'Current password, username, and a new password of at least 12 characters are required'
      });
    }

    const current = await pool.query(
      'SELECT username, password_hash FROM public.admin_credentials WHERE id = 1'
    );
    const admin = current.rows[0];
    if (!admin || admin.username !== req.user.username) {
      return res.status(401).json({ success: false, message: 'Admin account not found' });
    }

    const valid = await bcrypt.compare(currentPassword, admin.password_hash);
    if (!valid) return res.status(401).json({ success: false, message: 'Current password is incorrect' });

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await pool.query(
      `UPDATE public.admin_credentials
       SET username = $1, password_hash = $2, changed_at = CURRENT_TIMESTAMP
       WHERE id = 1`,
      [username.trim(), passwordHash]
    );

    res.clearCookie('token', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/'
    });
    return res.status(200).json({
      success: true,
      message: 'Credentials updated. Sign in again.',
      user: { username: username.trim(), role: 'admin' }
    });
  } catch (error) {
    console.error('Credential update error:', error.message);
    return res.status(500).json({ success: false, message: 'Failed to update credentials' });
  }
});

router.post('/logout', (req, res) => {
  res.clearCookie('token', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/'
  });
  res.status(200).json({ success: true, message: 'Logout successful' });
});

export default router;
