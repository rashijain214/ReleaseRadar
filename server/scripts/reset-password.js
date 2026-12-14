import readline from "node:readline/promises";
import { stdin, stdout } from "node:process";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { config } from "../src/config/env.js";
import User from "../src/models/User.js";

function readHidden(prompt) {
  if (!stdin.isTTY || typeof stdin.setRawMode !== "function") {
    return Promise.reject(new Error("Run this command in an interactive terminal."));
  }

  return new Promise((resolve, reject) => {
    const wasRaw = Boolean(stdin.isRaw);
    let value = "";

    function finish(error) {
      stdin.off("data", onData);
      stdin.setRawMode(wasRaw);
      stdout.write("\n");
      if (error) reject(error);
      else resolve(value);
    }

    function onData(buffer) {
      for (const character of buffer.toString("utf8")) {
        if (character === "\u0003") {
          finish(new Error("Password reset cancelled."));
          return;
        }
        if (character === "\r" || character === "\n") {
          finish();
          return;
        }
        if (character === "\u007f" || character === "\b") {
          value = Array.from(value).slice(0, -1).join("");
          stdout.write("\b \b");
          continue;
        }
        if (character >= " ") {
          value += character;
          stdout.write("*");
        }
      }
    }

    stdout.write(prompt);
    stdin.setRawMode(true);
    stdin.setEncoding("utf8");
    stdin.resume();
    stdin.on("data", onData);
  });
}

async function main() {
  if (!config.mongoUri) {
    throw new Error("MONGODB_URI is not configured in the project root .env file.");
  }

  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 8000 });
  const prompt = readline.createInterface({ input: stdin, output: stdout });
  const email = (await prompt.question("Account email: ")).trim().toLowerCase();
  prompt.close();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Enter a valid account email.");
  }

  const password = await readHidden("New password (at least 10 characters): ");
  if (password.length < 10) {
    throw new Error("Password must contain at least 10 characters.");
  }
  const confirmation = await readHidden("Confirm new password: ");
  if (password !== confirmation) {
    throw new Error("The passwords did not match.");
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const result = await User.updateOne({ email }, { $set: { passwordHash } });
  if (result.matchedCount === 0) {
    throw new Error("No account matched that email.");
  }

  console.info("Password reset successfully. You can now sign in.");
}

try {
  await main();
} catch (error) {
  console.error("Password reset failed:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
