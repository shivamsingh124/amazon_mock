import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createGammaClient, loadEnvFile } from "../gamma-client.js";

const ENV = { CAM_TEST_EMAIL: "user@example.com", CAM_TEST_PASSWORD: "pw-secret", CAM_TEST_PERSON_ID: "person-1", CAM_UPLOAD_BASE_URL: "https://upload.example.test" };
const DOC = { name: "a.pdf", contentType: "application/pdf", body: Buffer.from("hello") };
const json = (status, body) => new Response(JSON.stringify(body), { status });

function stub({ uploads = [], expiresIn = 3600 } = {}) {
  const calls = [];
  const queue = [...uploads];
  const fetchImpl = async (url, opts) => {
    const u = String(url);
    calls.push({ url: u, opts });
    if (u.endsWith("/auth/register")) return json(200, { response: { success: { tokens: { bearer: { refresh_token: "RT" } } } } });
    if (u.endsWith("/auth/token")) return json(200, { device_tokens: [{ actor_access_token: { token: `AT${calls.length}`, expires_in: expiresIn } }] });
    return queue.shift() || json(200, { nodeId: "node-1", name: "a.pdf" });
  };
  return { calls, fetchImpl };
}

test("login, actor token, then multipart upload with md5 and bearer", async () => {
  const { calls, fetchImpl } = stub();
  const out = await createGammaClient({ env: ENV, fetchImpl }).upload(DOC);
  assert.deepEqual(out, { nodeId: "node-1", name: "a.pdf" });
  assert.deepEqual(calls.map((c) => new URL(c.url).pathname), ["/auth/register", "/auth/token", "/v1/nodes/multiform-upload"]);
  assert.equal(JSON.parse(calls[1].opts.body).actor_id, "person-1");
  const up = calls[2];
  assert.equal(up.opts.headers["x-amzn-file-md5"], crypto.createHash("md5").update("hello").digest("hex"));
  assert.match(up.opts.headers.Authorization, /^Bearer AT/);
  assert.match(up.opts.headers["x-amzn-RequestId"], /^[0-9a-f-]{36}$/);
  assert.equal(new URL(up.url).searchParams.get("fileSizeInBytes"), "5");
  assert.ok(up.opts.body.get("file"));
});

test("token is reused until 5 minutes before expiry, then refreshed", async () => {
  let t = 0;
  const { calls, fetchImpl } = stub({ expiresIn: 3600 });
  const c = createGammaClient({ env: ENV, fetchImpl, now: () => t });
  await c.upload(DOC);
  t = 3000 * 1000;
  await c.upload(DOC);
  assert.equal(calls.filter((x) => x.url.endsWith("/auth/token")).length, 1);
  t = 3400 * 1000;
  await c.upload(DOC);
  assert.equal(calls.filter((x) => x.url.endsWith("/auth/token")).length, 2);
  assert.equal(calls.filter((x) => x.url.endsWith("/auth/register")).length, 1);
});

test("a 401 refreshes the token and retries once", async () => {
  const { calls, fetchImpl } = stub({ uploads: [json(401, {})] });
  const out = await createGammaClient({ env: ENV, fetchImpl }).upload(DOC);
  assert.equal(out.nodeId, "node-1");
  assert.equal(calls.filter((x) => x.url.includes("multiform-upload")).length, 2);
});

test("errors carry status only and never the password or tokens", async () => {
  const { fetchImpl } = stub({ uploads: [json(500, { message: "boom" })] });
  await assert.rejects(createGammaClient({ env: ENV, fetchImpl }).upload(DOC), (e) => /HTTP 500: boom/.test(e.message) && !/pw-secret|user@example|RT|AT\d/.test(e.message));
  const bad = async () => json(403, { response: { error: { message: "pw-secret" } } });
  await assert.rejects(createGammaClient({ env: ENV, fetchImpl: bad }).upload(DOC), (e) => e.message === "login failed (HTTP 403)");
});

test("missing env names the variables, not values", async () => {
  await assert.rejects(createGammaClient({ env: { CAM_TEST_EMAIL: "x" }, fetchImpl: stub().fetchImpl }).upload(DOC), /CAM_TEST_PASSWORD, CAM_TEST_PERSON_ID, CAM_UPLOAD_BASE_URL/);
});

test("loadEnvFile fills missing keys only", () => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "env-")), "e.env");
  fs.writeFileSync(f, "A=1\r\nB=two=2\n# C=3\nD=keep\n");
  const env = { D: "set" };
  assert.equal(loadEnvFile(f, env), true);
  assert.deepEqual(env, { D: "set", A: "1", B: "two=2" });
  assert.equal(loadEnvFile("/nonexistent/file", {}), false);
});
