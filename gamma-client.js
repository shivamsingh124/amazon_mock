import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const AUTH = "https://api.amazon.com/auth";
const DEVICE = { device_serial: "a1b2c3d4e5f60718", device_model: "iPad", domain: "Device", os_version: "iPhone OS 5.1", device_type: "A1MPSLFC7L5AFK" };
const REFRESH_MARGIN_MS = 5 * 60 * 1000;
const REQUIRED = ["CAM_TEST_EMAIL", "CAM_TEST_PASSWORD", "CAM_TEST_PERSON_ID", "CAM_UPLOAD_BASE_URL"];

// Loads KEY=VALUE lines into process.env without overriding values already set. Values are never logged.
export function loadEnvFile(file = path.join(os.homedir(), ".amazon_mock_gamma.env"), env = process.env) {
  let text;
  try { text = fs.readFileSync(file, "utf8"); } catch { return false; }
  for (const line of text.split("\n")) {
    const i = line.indexOf("=");
    if (i < 1 || line.trimStart().startsWith("#")) continue;
    const key = line.slice(0, i).trim();
    if (!(key in env)) env[key] = line.slice(i + 1).replace(/\r$/, "");
  }
  return true;
}

class GammaError extends Error {}

export function createGammaClient({ env = process.env, fetchImpl = fetch, now = Date.now } = {}) {
  let refreshToken = null;
  let actor = null;
  let inflight = null;

  const missing = () => REQUIRED.filter((k) => !env[k]);
  const post = async (url, body) => {
    const res = await fetchImpl(url, { method: "POST", headers: { "Content-Type": "application/json", "x-amzn-identity-auth-domain": "api.amazon.com" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  };

  async function login() {
    const { status, data } = await post(`${AUTH}/register`, {
      registration_data: { app_name: "CFBundleVersion", app_version: "CFBundleVersion", ...DEVICE },
      auth_data: { use_global_authentication: true, email_password: { email: env.CAM_TEST_EMAIL, password: env.CAM_TEST_PASSWORD } },
      requested_token_type: ["bearer"],
    });
    const token = data?.response?.success?.tokens?.bearer?.refresh_token;
    if (status !== 200 || !token) throw new GammaError(`login failed (HTTP ${status})`);
    refreshToken = token;
  }

  async function fetchActor() {
    const { status, data } = await post(`${AUTH}/token`, {
      app_name: "CFBundleVersion", app_version: "CFBundleVersion", source_token_type: "refresh_token", actor_id: env.CAM_TEST_PERSON_ID,
      requested_token_type: "actor_access_token",
      source_device_tokens: [{ device_type: DEVICE.device_type, account_refresh_token: { token: refreshToken } }],
      device_metadata: DEVICE,
    });
    const t = data?.device_tokens?.[0]?.actor_access_token;
    return { status, token: t?.token, expiresIn: Number(t?.expires_in) || 3600 };
  }

  async function mintActor() {
    if (!refreshToken) await login();
    let r = await fetchActor();
    if (!r.token) { await login(); r = await fetchActor(); }
    if (!r.token) throw new GammaError(`actor token failed (HTTP ${r.status})`);
    actor = { token: r.token, expiresAt: now() + r.expiresIn * 1000 };
  }

  async function ensureActor(force = false) {
    if (!force && actor && actor.expiresAt - now() > REFRESH_MARGIN_MS) return;
    inflight ||= mintActor().finally(() => { inflight = null; });
    await inflight;
  }

  async function send(doc, md5) {
    const url = new URL("/v1/nodes/multiform-upload", env.CAM_UPLOAD_BASE_URL);
    url.searchParams.set("name", doc.name);
    url.searchParams.set("fileSizeInBytes", String(doc.body.length));
    url.searchParams.set("conflictResolution", "RENAME");
    url.searchParams.set("commitUpload", "true");
    const form = new FormData();
    form.append("file", new Blob([doc.body], { type: doc.contentType }), doc.name);
    return fetchImpl(url, { method: "POST", headers: { Authorization: `Bearer ${actor.token}`, "x-amzn-file-md5": md5, "x-amzn-RequestId": crypto.randomUUID() }, body: form });
  }

  // doc: { name, contentType, body: Buffer }. Returns { nodeId, name }.
  async function upload(doc) {
    const absent = missing();
    if (absent.length) throw new GammaError(`gamma mode needs env: ${absent.join(", ")}`);
    const md5 = crypto.createHash("md5").update(doc.body).digest("hex");
    await ensureActor();
    let res = await send(doc, md5);
    if (res.status === 401) { await ensureActor(true); res = await send(doc, md5); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.nodeId) throw new GammaError(`upload failed (HTTP ${res.status}${data.message ? `: ${String(data.message).slice(0, 120)}` : ""})`);
    return { nodeId: data.nodeId, name: data.name || doc.name };
  }

  return { upload };
}
