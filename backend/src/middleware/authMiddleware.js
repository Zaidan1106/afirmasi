import 'dotenv/config';
import jwt from 'jsonwebtoken';
import pool from '../config/database.js';

export async function requireAuth(req, res, next) {
  const token = req.cookies?.token;
  if (!token) {
    return res.status(401).json({ success: false, message: 'Authentication required' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.role !== 'admin' || !decoded.username) {
      return res.status(403).json({ success: false, message: 'Access forbidden' });
    }

    const result = await pool.query(
      'SELECT username, changed_at FROM public.admin_credentials WHERE id = 1'
    );
    const admin = result.rows[0];
    if (!admin || admin.username !== decoded.username) {
      return res.status(401).json({ success: false, message: 'Session is no longer valid' });
    }

    const issuedAt = (decoded.iat || 0) * 1000;
    if (issuedAt < new Date(admin.changed_at).getTime()) {
      return res.status(401).json({ success: false, message: 'Session expired. Please sign in again.' });
    }

    req.user = decoded;
    return next();
  } catch (error) {
    if (error.name !== 'JsonWebTokenError' && error.name !== 'TokenExpiredError') {
      console.error('Authentication check failed:', error.message);
      return res.status(500).json({ success: false, message: 'Authentication check failed' });
    }
    return res.status(401).json({ success: false, message: 'Invalid or expired session' });
  }
}
