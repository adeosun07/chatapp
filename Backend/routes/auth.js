import express from "express";
import authController from "../controllers/authController.js"; // adjust path

const router = express.Router();

router.post("/register", authController.signup);
router.post("/login", authController.login);

export default router;
