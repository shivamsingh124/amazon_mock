import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
export const products = JSON.parse(fs.readFileSync(path.join(root, "data", "products.json"), "utf8"));
export const docPath = (product, doc) => path.join(root, "public", "docs", product.docDir, doc.file);
