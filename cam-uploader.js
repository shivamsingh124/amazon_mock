import crypto from "node:crypto";
import fs from "node:fs/promises";
import { docPath } from "./products.js";
import { createGammaClient, loadEnvFile } from "./gamma-client.js";

loadEnvFile();

const MODE = (process.env.UPLOAD_MODE || "mock").toLowerCase();
const DEMO_IDS = { principalId: "demo-person", rootPrincipalId: "demo-customer", processingConfigKey: "DEMO" };

export const ALLOWED_EXTENSIONS = new Set(["pdf", "txt", "doc", "png", "jpeg", "jpg", "docx", "ics", "html", "md"]);
export const MAX_FILE_BYTES = 30 * 1024 * 1024;

// The documents Buy Now uploads and the Download links serve: the PDFs under public/docs.
export async function buildDocuments(product) {
  const pdfs = await Promise.all(product.documents.map(async (d) => {
    const body = await fs.readFile(docPath(product, d));
    return { id: d.id, label: d.label, line: d.line, name: `${product.id}-${d.file}`, contentType: "application/pdf", body };
  }));
  return [...pdfs, serviceDetails(product)];
}

function serviceDetails(p) {
  const specs = Object.entries(p.specs).slice(0, 10).map(([k, v]) => `| ${k} | ${v} |`).join("\n");
  const md = `# ${p.name}\n\nBrand: ${p.brand}\nCategory: ${p.category}\nPrice: Rs ${p.price.toLocaleString("en-IN")}\n\n## Service and warranty\n\n- Warranty: ${p.service.warranty}\n- Recommended service interval: ${p.service.interval}\n- Extended warranty / AMC: ${p.service.extended}\n\n## Specifications\n\n| Specification | Value |\n|---|---|\n${specs}\n`;
  return { id: "details", label: "Product and service details", line: "Product and service details (Markdown)", name: `${p.id}-service-details.md`, contentType: "text/markdown; charset=utf-8", body: Buffer.from(md, "utf8") };
}

const gamma = MODE === "gamma" ? createGammaClient() : null;

// The one swappable function: mock mode posts to the local mock endpoint, gamma mode calls the
// real upload API (see gamma-client.js). Both take a doc { name, contentType, body } and return { nodeId, name }.
async function uploadFile(doc) {
  if (MODE === "gamma") return gamma.upload(doc);
  if (MODE !== "mock") throw new Error(`UPLOAD_MODE=${MODE} is not implemented`);
  const base = process.env.UPLOAD_MOCK_URL || `http://127.0.0.1:${process.env.PORT || 10000}`;
  const body = { ...DEMO_IDS, name: doc.name, fileSizeInBytes: doc.body.length, fileMd5: crypto.createHash("md5").update(doc.body).digest("hex"), conflictResolution: "RENAME", file: doc.body.toString("base64") };
  const res = await fetch(`${base}/mock/uploadFile`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${data.error || "UploadFailed"}: ${data.message || res.status}`);
  return data;
}

// doc: { name, contentType, body: Buffer }. Returns { ok, mode, nodeId, name }.
export async function uploadToCam(doc) {
  const result = await uploadFile(doc);
  return { ok: true, mode: MODE, nodeId: result.nodeId, name: result.name };
}
