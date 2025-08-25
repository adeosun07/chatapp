import pool from "../db.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

const secretKey = process.env.JWT_SECRET || "secret_key";

const saltRounds = 10;

export default {
  signup: async (req, res) => {
    console.log(req.body);
    const { username, password } = req.body;
    const checkUser = await pool.query(
      "SELECT * FROM users WHERE username = $1",
      [username]
    );
    if (checkUser.rows.length > 0) {
      return res.status(409).json({ error: "Username already taken" });
    } else {
      try {
        const hashedPassword = await bcrypt.hash(password, saltRounds);
        const newUser = await pool.query(
          "INSERT INTO users (username, password_hash) VALUES ($1, $2) RETURNING id , username, created_at",
          [username, hashedPassword]
        );
        const user = newUser.rows[0];
        const token = jwt.sign(
          { id: user.id, username: user.username },
          secretKey,
          {
            expiresIn: "1h",
          }
        );
        res.status(201).json({ user , token });
      } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Internal server error" });
      }
    }
  },
  login: async (req, res) => {
    console.log(req.body);
    const { username, password } = req.body;
    try {
      const checkUser = await pool.query(
        "SELECT * FROM users WHERE username = $1",
        [username]
      );
      if (checkUser.rows.length > 0) {
        const user = checkUser.rows[0];
        const isValid = bcrypt.compare(password, user.password_hash);
        if (!isValid) {
          return res.status(400).json({ error: "Invalid credentials" });
        } else {
          const token = jwt.sign(
            { id: user.id, username: user.username },
            secretKey,
            { expiresIn: "1h" }
          );
          return res.json({ token, user:{id:user.id, username:user.username} });
        }
      } else {
        return res.status(400).json({ error: "Invalid credentials" });
      }
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Error logging in" });
    }
  },
};
