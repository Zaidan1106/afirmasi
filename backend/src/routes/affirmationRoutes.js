
import express from 'express';
import pool from '../config/database.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = express.Router();

// GET all active affirmations (PUBLIC)
router.get('/', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                id,
                content,
                created_at,
                is_active
            FROM public.affirmations
            WHERE is_active = TRUE
            ORDER BY created_at DESC
        `);

        res.status(200).json({
            success: true,
            total: result.rowCount,
            data: result.rows
        });

    } catch (error) {
        console.error('GET affirmations error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to retrieve affirmations'
        });
    }
});

// POST - Create new affirmation (PROTECTED)
router.post('/', requireAuth, async (req, res) => {
    try {
        const { content } = req.body;

        if (typeof content !== 'string' || !content.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Content is required and must be a string'
            });
        }

        const result = await pool.query(
            `INSERT INTO public.affirmations (content)
             VALUES ($1)
             RETURNING id, content, created_at, is_active`,
            [content.trim()]
        );

        res.status(201).json({
            success: true,
            message: 'Affirmation created successfully',
            data: result.rows[0]
        });

    } catch (error) {
        console.error('POST affirmation error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to create affirmation'
        });
    }
});

// PUT - Update existing affirmation (PROTECTED)
router.put('/:id', requireAuth, async (req, res) => {
    try {
        const { id } = req.params;
        const { content } = req.body;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid affirmation ID'
            });
        }

        if (typeof content !== 'string' || !content.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Content is required and must be a string'
            });
        }

        const result = await pool.query(
            `UPDATE public.affirmations
             SET content = $1
             WHERE id = $2
             AND is_active = TRUE
             RETURNING id, content, created_at, is_active`,
            [content.trim(), id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                success: false,
                message: 'Affirmation not found'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Affirmation updated successfully',
            data: result.rows[0]
        });

    } catch (error) {
        console.error('PUT affirmation error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to update affirmation'
        });
    }
});

// DELETE - Soft delete affirmation (PROTECTED)
router.delete('/:id', requireAuth, async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid affirmation ID'
            });
        }

        const result = await pool.query(
            `UPDATE public.affirmations
             SET is_active = FALSE
             WHERE id = $1
             AND is_active = TRUE
             RETURNING id, content, created_at, is_active`,
            [id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                success: false,
                message: 'Affirmation not found or already inactive'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Affirmation deactivated successfully',
            data: result.rows[0]
        });

    } catch (error) {
        console.error('DELETE affirmation error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to deactivate affirmation'
        });
    }
});

export default router;
