
import express from 'express';
import pool from '../config/database.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = express.Router();

// GET: Ambil semua Small Wins aktif (PUBLIC)
router.get('/', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT id, title, description, occurred_at, created_at, is_active
            FROM public.small_wins
            WHERE is_active = TRUE
            ORDER BY occurred_at DESC, created_at DESC
        `);

        res.status(200).json({
            success: true,
            total: result.rowCount,
            data: result.rows
        });

    } catch (error) {
        console.error('GET small wins error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to retrieve small wins'
        });
    }
});

// POST: Tambah Small Win (PROTECTED)
router.post('/', requireAuth, async (req, res) => {
    try {
        const { title, description, occurred_at } = req.body;

        if (
            typeof title !== 'string' ||
            !title.trim() ||
            !occurred_at ||
            !/^\d{4}-\d{2}-\d{2}$/.test(occurred_at)
        ) {
            return res.status(400).json({
                success: false,
                message: 'Valid title and occurred_at (YYYY-MM-DD) are required'
            });
        }

        const result = await pool.query(
            `INSERT INTO public.small_wins
                (title, description, occurred_at)
             VALUES ($1, $2, $3)
             RETURNING *`,
            [
                title.trim(),
                typeof description === 'string' ? description.trim() || null : null,
                occurred_at
            ]
        );

        res.status(201).json({
            success: true,
            message: 'Small win created successfully',
            data: result.rows[0]
        });

    } catch (error) {
        console.error('POST small win error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to create small win'
        });
    }
});

// PUT: Edit Small Win (PROTECTED)
router.put('/:id', requireAuth, async (req, res) => {
    try {
        const { id } = req.params;
        const { title, description, occurred_at } = req.body;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid small win ID'
            });
        }

        if (
            typeof title !== 'string' ||
            !title.trim() ||
            !occurred_at ||
            !/^\d{4}-\d{2}-\d{2}$/.test(occurred_at)
        ) {
            return res.status(400).json({
                success: false,
                message: 'Valid title and occurred_at are required'
            });
        }

        const result = await pool.query(
            `UPDATE public.small_wins
             SET title = $1,
                 description = $2,
                 occurred_at = $3
             WHERE id = $4
               AND is_active = TRUE
             RETURNING *`,
            [
                title.trim(),
                typeof description === 'string' ? description.trim() || null : null,
                occurred_at,
                id
            ]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                success: false,
                message: 'Small win not found'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Small win updated successfully',
            data: result.rows[0]
        });

    } catch (error) {
        console.error('PUT small win error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update small win'
        });
    }
});

// DELETE: Soft delete Small Win (PROTECTED)
router.delete('/:id', requireAuth, async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid small win ID'
            });
        }

        const result = await pool.query(
            `UPDATE public.small_wins
             SET is_active = FALSE
             WHERE id = $1
               AND is_active = TRUE
             RETURNING *`,
            [id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                success: false,
                message: 'Small win not found or already inactive'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Small win archived successfully',
            data: result.rows[0]
        });

    } catch (error) {
        console.error('DELETE small win error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to archive small win'
        });
    }
});

// PATCH: Restore Small Win (PROTECTED)
router.patch('/:id/restore', requireAuth, async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid small win ID'
            });
        }

        const result = await pool.query(
            `UPDATE public.small_wins
             SET is_active = TRUE
             WHERE id = $1
               AND is_active = FALSE
             RETURNING *`,
            [id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                success: false,
                message: 'Archived small win not found'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Small win restored successfully',
            data: result.rows[0]
        });

    } catch (error) {
        console.error('RESTORE small win error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to restore small win'
        });
    }
});

export default router;
