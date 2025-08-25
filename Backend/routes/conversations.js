import express from "express";
import pool from "../db.js";
import { authenticateToken } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/", authenticateToken, async (req, res) => {
  const { other_user_id } = req.body;
  const me = req.user.id;
  if (!other_user_id)
    return res.status(400).json({ error: "other_user_id required" });

  try {
    const q = `
      SELECT * FROM conversations
      WHERE (user_a_id = $1 AND user_b_id = $2) OR (user_a_id = $2 AND user_b_id = $1)
      LIMIT 1
    `;
    const found = await pool.query(q, [me, other_user_id]);
    if (found.rows.length) {
      return res.json(found.rows[0]);
    } else {
      const insert = await pool.query(
        "INSERT INTO conversations (user_a_id, user_b_id) VALUES ($1, $2) RETURNING *",
        [me, other_user_id]
      );
      res.status(201).json(insert.rows[0]);
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not create conversation" });
  }
});

router.get("/:id/messages", authenticateToken, async (req, res) => {
  const convId = req.params.id;
  try {
    const result = await pool.query(
      `SELECT m.id, m.conversation_id, m.sender_id, m.content, m.created_at, m.read_at,
        u.username AS sender_username
       FROM messages m
       JOIN users u ON u.id = m.sender_id
       WHERE m.conversation_id = $1
       ORDER BY m.created_at ASC`,
      [convId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not fetch messages" });
  }
});

export default router;
