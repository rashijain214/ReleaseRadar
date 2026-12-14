import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { config } from "../config/env.js";

export async function requireAuth(req, res, next) {
  const authorization = req.headers.authorization || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";

  if (!token || !config.jwtSecret) {
    return res.status(401).json({ error: "Authentication required." });
  }

  try {
    const payload = jwt.verify(token, config.jwtSecret);
    const user = await User.findById(payload.sub).select("name email githubLogin");
    if (!user) return res.status(401).json({ error: "Authentication required." });
    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired session." });
  }
}
