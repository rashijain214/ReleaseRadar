import assert from "node:assert/strict";
import test from "node:test";
import { createGitHubSignature, verifyGitHubSignature } from "../src/controllers/webhookController.js";

test("webhook signatures accept the exact raw body and reject tampering", () => {
  const body = Buffer.from('{"action":"completed"}');
  const signature = createGitHubSignature(body, "test-secret");

  assert.equal(verifyGitHubSignature(body, signature, "test-secret"), true);
  assert.equal(verifyGitHubSignature(Buffer.from('{"action":"failure"}'), signature, "test-secret"), false);
  assert.equal(verifyGitHubSignature(body, signature, "wrong-secret"), false);
});
