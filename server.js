import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { products } from "./products.js";
import { buildDocuments, uploadToCam } from "./cam-uploader.js";
import { mockUploadFile } from "./mock-upload.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const byId = new Map(products.map((p) => [p.id, p]));

app.use(express.json({ limit: "45mb" }));
app.use(express.static(path.join(__dirname, "public")));

app.post("/mock/uploadFile", (req, res, next) => mockUploadFile(req, res).catch(next));

app.get("/health", (_req, res) => res.json({ ok: true }));

app.get("/api/products", (_req, res) => res.json(products));

app.get("/api/products/:id", (req, res) => {
  const product = byId.get(req.params.id);
  return product ? res.json(product) : res.status(404).json({ error: "Unknown product." });
});

const docUrl = (productId, doc) => `/api/products/${productId}/documents/${doc.id}`;

app.get("/api/products/:id/documents/:docId", async (req, res) => {
  const product = byId.get(req.params.id);
  try {
    const doc = product && (await buildDocuments(product)).find((d) => d.id === req.params.docId);
    if (!doc) return res.status(404).json({ error: "Unknown document." });
    res.set("Content-Type", doc.contentType);
    res.set("Content-Disposition", `attachment; filename="${doc.name}"`);
    return res.send(doc.body);
  } catch (error) {
    console.error("Document read error:", error);
    return res.status(500).json({ error: "Document unavailable." });
  }
});

app.post("/api/buy", async (req, res) => {
  const product = byId.get(req.body?.productId);
  if (!product) return res.status(400).json({ error: "Unknown productId." });
  try {
    const documents = [];
    for (const doc of await buildDocuments(product)) {
      const upload = await uploadToCam(doc).catch((error) => ({ ok: false, error: error.message }));
      documents.push({ id: doc.id, label: doc.label, line: doc.line, file: doc.name, name: doc.name, sizeInBytes: doc.body.length, downloadUrl: docUrl(product.id, doc), upload });
    }
    const orderId = `408-${Math.floor(1000000 + Math.random() * 8999999)}-${Math.floor(100000 + Math.random() * 899999)}`;
    return res.json({ ok: true, orderId, productId: product.id, documents });
  } catch (error) {
    console.error("CAM upload error:", error);
    return res.status(502).json({ error: "CAM upload failed", detail: error.message });
  }
});

const port = process.env.PORT || 10000;
app.listen(port, "0.0.0.0", () => console.log(`App listening on ${port}`));
