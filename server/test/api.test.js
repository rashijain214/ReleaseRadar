import assert from "node:assert/strict";
import test from "node:test";
import request from "supertest";
import app from "../src/app.js";

test("GET /healthz returns a live response", async () => {
  const response = await request(app).get("/healthz");
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { status: "ok" });
});

test("POST /api/auth/register rejects invalid fields before database access", async () => {
  const response = await request(app)
    .post("/api/auth/register")
    .send({ name: 7, email: "not-an-email", password: "short" });

  assert.equal(response.status, 400);
  assert.match(response.body.error, /valid email/i);
});

test("POST /api/auth/login validates email before database access", async () => {
  const response = await request(app)
    .post("/api/auth/login")
    .send({ email: "not-an-email", password: "anything" });

  assert.equal(response.status, 400);
  assert.match(response.body.error, /valid email/i);
});
