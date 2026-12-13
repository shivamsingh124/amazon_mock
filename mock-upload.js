import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ALLOWED_EXTENSIONS, MAX_FILE_BYTES } from "./cam-uploader.js";

const UPLOAD_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "uploads");
const fail = (res, status, error, message) => res.status(status).json({ error, message });

// Local stand-in for an UploadFile-style API. JSON body, `file` is base64.
export async function mockUploadFile(req, res) {
  const b = req.body || {};
  const required = ["name", "fileSizeInBytes", "fileMd5", "principalId", "rootPrincipalId", "file"];
  const missing = required.filter((k) => b[k] === undefined || b[k] === "");
  if (missing.length) return fail(res, 400, "InvalidInput", `Missing: ${missing.join(", ")}`);
  if (typeof b.name !== "string" || typeof b.file !== "string" || b.name !== path.basename(b.name) || /[\x00-\x1f\\]/.test(b.name) || b.name.startsWith(".")) {
    return fail(res, 400, "InvalidInput", "Invalid name.");
  }

  const ext = path.extname(b.name).slice(1).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) return fail(res, 400, "UnsupportedContentType", `Extension .${ext} is not allowed.`);

  const bytes = Buffer.from(b.file, "base64");
  if (!(bytes.length > 0)) return fail(res, 400, "InvalidFileSize", "Empty file.");
  if (bytes.length > MAX_FILE_BYTES) return fail(res, 413, "FileSizeTooLarge", "File exceeds 30 MB.");
  if (bytes.length !== Number(b.fileSizeInBytes)) return fail(res, 400, "FileSizeMismatch", `Expected ${b.fileSizeInBytes} bytes, got ${bytes.length}.`);
  if (crypto.createHash("md5").update(bytes).digest("hex") !== String(b.fileMd5).toLowerCase()) return fail(res, 400, "Md5Mismatch", "fileMd5 does not match the file.");

  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  const base = path.basename(b.name, path.extname(b.name));
  let name = b.name;
  for (let n = 1; ; n++) {
    try {
      await fs.writeFile(path.join(UPLOAD_DIR, name), bytes, { flag: "wx" });
      break;
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
      if (b.conflictResolution !== "RENAME") return fail(res, 409, "NameAlreadyExists", `${b.name} already exists.`);
      name = `${base} (${n}).${ext}`;
    }
  }
  return res.json({ nodeId: crypto.randomUUID(), name });
}
