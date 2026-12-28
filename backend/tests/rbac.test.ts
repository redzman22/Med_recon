import { describe, expect, it } from "vitest";
import request from "supertest";
import { createTestContext, TEST_ADMIN } from "./helpers.js";

describe("RBAC", () => {
  it("allows Administrator to call the admin route", async () => {
    const { app } = await createTestContext();
    const agent = request.agent(app);
    await agent
      .post("/api/auth/login")
      .send({ username: TEST_ADMIN.username, password: TEST_ADMIN.password });
    const ping = await agent.get("/api/admin/ping");
    expect(ping.status).toBe(200);
    expect(ping.body.ok).toBe(true);
  });

  it("denies a Viewer session on an Administrator-only route", async () => {
    const { app, sheets } = await createTestContext();
    const password = "ViewerPass!234";
    const hash = await (await import("bcryptjs")).default.hash(password, 4);
    await sheets.createRecord("Users", {
      username: "synth.viewer",
      password_hash: hash,
      full_name: "ผู้ชมสังเคราะห์",
      email: "synth.viewer@example.invalid",
      role: "Viewer",
      is_active: "TRUE",
    });
    const agent = request.agent(app);
    const login = await agent
      .post("/api/auth/login")
      .send({ username: "synth.viewer", password });
    expect(login.status).toBe(200);
    const ping = await agent.get("/api/admin/ping");
    expect(ping.status).toBe(403);
  });
});
