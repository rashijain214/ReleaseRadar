import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

dotenv.config({ path: fileURLToPath(new URL("../../../.env", import.meta.url)) });

export const config = {
  port: Number(process.env.PORT) || 3000,
  mongoUri: process.env.MONGODB_URI || "",
  jwtSecret: process.env.JWT_SECRET || "",
  encryptionKey: process.env.ENCRYPTION_KEY || "",
  clientUrl: process.env.FRONTEND_URL || process.env.CLIENT_URL || "http://localhost:5174",
  githubClientId: process.env.GITHUB_CLIENT_ID || "",
  githubClientSecret: process.env.GITHUB_CLIENT_SECRET || "",
  githubCallbackUrl: process.env.GITHUB_CALLBACK_URL || "",
  githubWebhookSecret: process.env.GITHUB_WEBHOOK_SECRET || ""
};

export function hasGitHubOAuthConfig() {
  return Boolean(config.githubClientId && config.githubClientSecret && config.githubCallbackUrl);
}
