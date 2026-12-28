import { describe, expect, it } from "vitest";
import request from "supertest";
import { createTestContext } from "./helpers.js";
import { createApp } from "../src/app.js";
import { testConfig } from "./helpers.js";

describe("health and secret exposure", () => {
  it("reports process health without returning sheet rows", async () => {
    const { app } = await createTestContext();
    const response = await request(app).get("/api/health");
    expect(response.status).toBe(200);
    expect(response.body.process).toBe("up");
    expect(response.body.sheets.connected).toBe(true);
    expect(response.body.sheets.headersOk).toBe(true);
    expect(JSON.stringify(response.body)).not.toMatch(/password_hash|patient|hn/i);
    expect(response.body.records).toBeUndefined();
  });

  it("does not leak Google credentials in API responses", async () => {
    const { app } = await createTestContext();
    const health = await request(app).get("/api/health");
    const body = JSON.stringify(health.body);
    expect(body).not.toContain("BEGIN PRIVATE KEY");
    expect(body).not.toContain("GOOGLE_PRIVATE_KEY");
    expect(body).not.toContain("ya29.");
  });

  it("starts degraded when Sheets is not configured", async () => {
    const app = createApp({
      config: testConfig(),
      sheets: null,
      googleConfigured: false,
    });
    const health = await request(app).get("/api/health");
    expect(health.status).toBe(200);
    expect(health.body.status).toBe("degraded");
    const login = await request(app)
      .post("/api/auth/login")
      .send({ username: "x", password: "y" });
    expect(login.status).toBe(503);
  });
});
