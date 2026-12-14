import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { config } from "../config/env.js";
import { validateLoginBody, validateRegistrationBody } from "../middleware/validateAuth.js";

function createToken(user) {
  return jwt.sign({ sub: user._id.toString() }, config.jwtSecret, { expiresIn: "7d" });
}

export async function register(req, res) {
  const { name, email, password } = req.body || {};
  const validationError = validateRegistrationBody(req.body);
  if (validationError) {
    return res.status(400).json({ error: validationError });
  }
  if (!config.jwtSecret) return res.status(503).json({ error: "Authentication is not configured on this server." });

  const normalizedEmail = email.trim().toLowerCase();
  if (await User.exists({ email: normalizedEmail })) {
    return res.status(409).json({ error: "An account with this email already exists." });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ name: name.trim(), email: normalizedEmail, passwordHash });
  return res.status(201).json({
    token: createToken(user),
    user: { id: user.id, name: user.name, email: user.email, githubLogin: null }
  });
}

export async function login(req, res) {
  const { email, password } = req.body || {};
  const validationError = validateLoginBody(req.body);
  if (validationError) {
    return res.status(400).json({ error: validationError });
  }
  if (!config.jwtSecret) return res.status(503).json({ error: "Authentication is not configured on this server." });

  const user = await User.findOne({ email: String(email).trim().toLowerCase() }).select("+passwordHash");
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ error: "Email or password is incorrect." });
  }
  return res.json({
    token: createToken(user),
    user: { id: user.id, name: user.name, email: user.email, githubLogin: user.githubLogin }
  });
}

export function currentUser(req, res) {
  return res.json({
    user: {
      id: req.user.id,
      name: req.user.name,
      email: req.user.email,
      githubLogin: req.user.githubLogin
    }
  });
}
