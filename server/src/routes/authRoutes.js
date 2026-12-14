import { Router } from "express";
import { currentUser, login, register } from "../controllers/authController.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { databaseReady } from "../middleware/databaseReady.js";
import { validateLogin, validateRegistration } from "../middleware/validateAuth.js";

const router = Router();
router.post("/register", validateRegistration, databaseReady, asyncHandler(register));
router.post("/login", validateLogin, databaseReady, asyncHandler(login));
router.get("/me", databaseReady, requireAuth, currentUser);
export default router;
