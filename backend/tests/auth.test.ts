import { describe, expect, it } from "vitest";
import request from "supertest";
import { createTestContext, TEST_ADMIN } from "./helpers.js";

describe("authentication", () => {
  it("logs in the synthetic admin and writes a Login audit event", async () => {
    const { app, sheets } = await createTestContext();
    const response = await request(app)
      .post("/api/auth/login")
      .send({ username: TEST_ADMIN.username, password: TEST_ADMIN.password });
    expect(response.status).toBe(200);
    expect(response.body.user.username).toBe(TEST_ADMIN.username);
    expect(response.body.user.password_hash).toBeUndefined();
    expect(response.body.user.role).toBe("Administrator");
    const cookie = response.headers["set-cookie"];
    expect(String(cookie)).toMatch(/HttpOnly/i);
    expect(JSON.stringify(response.body)).not.toMatch(/BEGIN PRIVATE KEY|GOOGLE_PRIVATE_KEY/);

    const logs = await sheets.findRecords("Audit_Logs", { action: "Login" });
    expect(logs.length).toBeGreaterThan(0);
    expect(logs[0].entity_type).toBe("Users");
  });

  it("rejects a bad password", async () => {
    const { app } = await createTestContext();
    const response = await request(app)
      .post("/api/auth/login")
      .send({ username: TEST_ADMIN.username, password: "wrong-password" });
    expect(response.status).toBe(401);
  });

  it("rejects an inactive user", async () => {
    const { app, sheets } = await createTestContext();
    const users = await sheets.findRecords("Users", { username: TEST_ADMIN.username });
    await sheets.updateRecord("Users", users[0].id, { is_active: "FALSE" }, Number(users[0].version));
    const response = await request(app)
      .post("/api/auth/login")
      .send({ username: TEST_ADMIN.username, password: TEST_ADMIN.password });
    expect(response.status).toBe(403);
  });

  it("rejects unauthenticated access to a protected route", async () => {
    const { app } = await createTestContext();
    const me = await request(app).get("/api/auth/me");
    expect(me.status).toBe(401);
    const admin = await request(app).get("/api/admin/ping");
    expect(admin.status).toBe(401);
  });

  it("returns the current user without password_hash", async () => {
    const { app } = await createTestContext();
    const agent = request.agent(app);
    await agent
      .post("/api/auth/login")
      .send({ username: TEST_ADMIN.username, password: TEST_ADMIN.password });
    const me = await agent.get("/api/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.user.username).toBe(TEST_ADMIN.username);
    expect(me.body.user.password_hash).toBeUndefined();
    expect(JSON.stringify(me.body)).not.toContain("password_hash");
  });
});
