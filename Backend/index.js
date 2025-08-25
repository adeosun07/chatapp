// index.js (server)
import express from "express";
import http from "http";
import { Server } from "socket.io";
import bodyParser from "body-parser";
import dotenv from "dotenv";
import authRoutes from "./routes/auth.js";
import usersRoutes from "./routes/users.js";
import conversationsRoutes from "./routes/conversations.js";
import pool from "./db.js";
import jwt from "jsonwebtoken";

dotenv.config();
const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || "change_this_in_prod";

const app = express();
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use("/auth", authRoutes);
app.use("/users", usersRoutes);
app.use("/conversations", conversationsRoutes);

const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: { origin: "*" },
});

// Map of userId -> socketId(s)
const onlineUsers = new Map();

// Verify socket with JWT on connection
io.use((socket, next) => {
  const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.split(" ")[1];
  if (!token) return next(new Error("Authentication error"));
  jwt.verify(token, JWT_SECRET, (err, payload) => {
    if (err) return next(new Error("Authentication error"));
    socket.user = payload; // { id, username }
    next();
  });
});

io.on("connection", (socket) => {
  const userId = socket.user.id;
  // keep multiple sockets per user possible
  const sockets = onlineUsers.get(userId) || new Set();
  sockets.add(socket.id);
  onlineUsers.set(userId, sockets);

  // broadcast online status to others
  io.emit("user:online", { userId });

  // join rooms for conversations the user is part of (optional optimization)
  // (You could join conversation rooms here if you want)
  console.log(`User ${userId} connected with socket ${socket.id}`);

  // handle send message
  // payload: { conversation_id, to_id, content }
  socket.on("message:send", async (payload) => {
    try {
      const { conversation_id, to_id, content } = payload;
      if (!content || (!conversation_id && !to_id)) return;

      // If conversation_id missing, create/find it (simple approach)
      let convId = conversation_id;
      if (!convId) {
        const q = `
          SELECT id FROM conversations
          WHERE (user_a_id = $1 AND user_b_id = $2) OR (user_a_id = $2 AND user_b_id = $1)
          LIMIT 1
        `;
        const found = await pool.query(q, [userId, to_id]);
        if (found.rows.length) convId = found.rows[0].id;
        else {
          const inserted = await pool.query(
            "INSERT INTO conversations (user_a_id, user_b_id) VALUES ($1, $2) RETURNING id",
            [userId, to_id]
          );
          convId = inserted.rows[0].id;
        }
      }

      const insert = await pool.query(
        "INSERT INTO messages (conversation_id, sender_id, content) VALUES ($1, $2, $3) RETURNING *",
        [convId, userId, content]
      );
      const saved = insert.rows[0];


      const senderRes = await pool.query("SELECT id, username FROM users WHERE id = $1", [userId]);
      const sender = senderRes.rows[0];

      const messageToEmit = {
        id: saved.id,
        conversation_id: saved.conversation_id,
        sender_id: saved.sender_id,
        content: saved.content,
        created_at: saved.created_at,
        sender_username: sender.username,
      };

      socket.emit("message:sent", messageToEmit);
      const recipSockets = onlineUsers.get(to_id);
      if (recipSockets) {
        for (const sId of recipSockets) io.to(sId).emit("message:new", messageToEmit);
      }

      io.to(`conv_${convId}`).emit("message:new", messageToEmit);
    } catch (err) {
      console.error("message:send error", err);
      socket.emit("error", { message: "Message send failed" });
    }
  });

  socket.on("typing:start", ({ conversation_id, to_id }) => {
    const recipSockets = onlineUsers.get(to_id);
    if (recipSockets) {
      for (const sId of recipSockets) io.to(sId).emit("typing:start", {
        conversation_id,
        from_id: userId,
      });
    }
  });

  socket.on("typing:stop", ({ conversation_id, to_id }) => {
    const recipSockets = onlineUsers.get(to_id);
    if (recipSockets) {
      for (const sId of recipSockets) io.to(sId).emit("typing:stop", {
        conversation_id,
        from_id: userId,
      });
    }
  });


  socket.on("message:read", async ({ message_id, conversation_id, to_id }) => {
    try {
      await pool.query("UPDATE messages SET read_at = NOW() WHERE id = $1", [message_id]);
      const recipSockets = onlineUsers.get(to_id);
      const payload = { message_id, conversation_id, read_by: userId, read_at: new Date().toISOString() };
      if (recipSockets) {
        for (const sId of recipSockets) io.to(sId).emit("message:read", payload);
      }
    } catch (err) {
      console.error("message:read error", err);
    }
  });

  socket.on("disconnect", () => {
    const sockets = onlineUsers.get(userId);
    if (sockets) {
      sockets.delete(socket.id);
      if (sockets.size === 0) {
        onlineUsers.delete(userId);
        io.emit("user:offline", { userId });
      } else {
        onlineUsers.set(userId, sockets);
      }
    }
    console.log(`socket ${socket.id} disconnected for user ${userId}`);
  });
});

httpServer.listen(PORT,"0.0.0.0", () => {
  console.log(`Server listening on ${PORT}`);
});

