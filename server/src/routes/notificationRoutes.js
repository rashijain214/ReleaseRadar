import { Router } from "express";
import mongoose from "mongoose";
import Notification from "../models/Notification.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";

const router = Router();
router.get("/", requireAuth, asyncHandler(async (req, res) => {
  const notifications = await Notification.find({ userId: req.user.id })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  return res.json({ notifications });
}));
router.patch("/read-all", requireAuth, asyncHandler(async (req, res) => {
  const result = await Notification.updateMany(
    { userId: req.user.id, readAt: null },
    { $set: { readAt: new Date() } }
  );
  return res.json({ updated: result.modifiedCount });
}));
router.patch("/:id/read", requireAuth, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: "Invalid notification ID." });
  }
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user.id },
    { $set: { readAt: new Date() } },
    { new: true }
  ).lean();
  if (!notification) return res.status(404).json({ error: "Notification not found." });
  return res.json({ notification });
}));
export default router;
