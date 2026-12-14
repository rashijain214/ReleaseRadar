import crypto from "node:crypto";
import { config } from "../config/env.js";

const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

function deriveKey() {
  if (!config.encryptionKey) {
    throw new Error("ENCRYPTION_KEY is required to protect GitHub access tokens.");
  }

  if (/^[a-f\d]{64}$/i.test(config.encryptionKey)) {
    return Buffer.from(config.encryptionKey, "hex");
  }

  try {
    const key = Buffer.from(config.encryptionKey, "base64");
    if (key.length === 32) return key;
  } catch {
    // Fall through to the clear validation error below.
  }

  throw new Error("ENCRYPTION_KEY must be a 64-character hex string or 32-byte base64 value.");
}

export function encryptSecret(plaintext) {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv("aes-256-gcm", deriveKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(String(plaintext), "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, ciphertext]).toString("base64");
}

export function decryptSecret(payload) {
  if (!payload) return "";
  const data = Buffer.from(payload, "base64");
  if (data.length <= IV_LENGTH + AUTH_TAG_LENGTH) {
    throw new Error("Encrypted GitHub access token is invalid.");
  }

  const iv = data.subarray(0, IV_LENGTH);
  const authTag = data.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
  const ciphertext = data.subarray(IV_LENGTH + AUTH_TAG_LENGTH);
  const decipher = crypto.createDecipheriv("aes-256-gcm", deriveKey(), iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}
