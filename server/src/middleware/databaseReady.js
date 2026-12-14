import mongoose from "mongoose";
import { config } from "../config/env.js";

export function databaseReady(_req, res, next) {
  if (mongoose.connection.readyState === 1) return next();
  const error = config.mongoUri
    ? "MongoDB is not connected. Check the Atlas connection string, database user, and IP access list."
    : "MONGODB_URI is not configured. Add your MongoDB Atlas connection string to the project root .env file.";
  return res.status(503).json({ error });
}
