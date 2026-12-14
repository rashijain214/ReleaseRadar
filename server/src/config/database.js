import mongoose from "mongoose";
import { config } from "./env.js";

export async function connectDatabase() {
  if (!config.mongoUri) {
    console.error("MONGODB_URI is not configured; database-backed requests will be unavailable.");
    return;
  }

  try {
    await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 });
    console.info("Connected to MongoDB.");
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
  }
}
