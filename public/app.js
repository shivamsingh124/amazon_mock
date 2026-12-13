let current = devices[0];
const inr = n => "₹" + n.toLocaleString("en-IN");

function art(d, cls = "") {
  return `<div class="dev-art ${cls}">${d.img ? `<img src="${d.img}" alt="${escapeHtml(d.name)}"/>` : d.icon}</div>`;
}
function iotRows(d) {
  const i = d.iot;
  return [["Model", i.model], ["Connectivity", i.wifi], ["Setup radio", i.ble], ["Alexa integration", i.cloud],
    ["Discovery", i.setup], ["Account linking", i.auth], ["Alexa interfaces", i.interfaces], ["Events sent to Alexa", i.events]];
}
function iotBox(d) {
  return `<div class="iot-box"><h3>IoT specs · Works with Alexa</h3><table>${iotRows(d).map(([k, v]) => `<tr><td>${k}</td><td>${escapeHtml(v)}</td></tr>`).join("")}</table>
  <p class="voice">Try: ${d.iot.voice.map(v => `"${escapeHtml(v)}"`).join(" · ")}</p></div>`;
}
function renderHome() {
  document.getElementById("device-grid").innerHTML = devices.map(d => `<article class="category dev-card">${art(d)}<span class="badge">Works with Alexa</span>
    <h3 title="${escapeHtml(d.name)}">${escapeHtml(d.name)}</h3><div class="rating">★ ${d.rating} <span>(${d.ratings})</span></div><div class="price">${inr(d.price)} ${d.mrp > d.price ? `<small class="mrp">M.R.P: <del>${inr(d.mrp)}</del></small>` : ""}</div>
    <button class="yellow" onclick="openProduct('${d.id}')">View product</button></article>`).join("");
}
function openProduct(id) {
  current = devices.find(d => d.id === id);
  const d = current;
  document.getElementById("p-image").innerHTML = art(d, "p-art");
  document.getElementById("p-info").innerHTML = `<small class="muted">Visit the ${escapeHtml(d.brand)} Store</small><h1>${escapeHtml(d.name)}</h1>
    <div class="rating">★ ${d.rating} <span>(${d.ratings} ratings)</span></div><hr/><span class="deal">Limited time deal</span> <span class="badge">Works with Alexa</span>
    <div class="price large">${inr(d.price)} ${d.mrp > d.price ? `<del>${inr(d.mrp)}</del> <span class="off">-${Math.round((1 - d.price / d.mrp) * 100)}%</span>` : ""}</div><small class="muted">Inclusive of all taxes</small>
    <ul>${d.bullets.map(b => `<li>${escapeHtml(b)}</li>`).join("")}</ul>${iotBox(d)}
    <p class="delivery">FREE delivery <b>Wednesday</b> · In stock</p>
    <button class="yellow wide" onclick="showPage('checkout')">Buy Now</button><p class="tiny muted">Demo storefront – no real purchase or payment will occur.</p>`;
  document.querySelectorAll(".d-price").forEach(el => el.textContent = inr(d.price));
  showPage("product");
}
function docsFor(d) {
  const i = d.iot;
  return [
    { name: `${d.file}-user-manual.pdf`, label: "User manual · Troubleshooting", content: `DEMO USER MANUAL\nProduct: ${d.name}\nModel: ${i.model}\nFeatures: ${d.bullets.join("; ")}` },
    { name: `${d.file}-warranty.pdf`, label: "Warranty certificate · 2 years (demo)", content: `DEMO WARRANTY CERTIFICATE\nProduct: ${d.name}\nWarranty: 2 years from delivery date.\nService: Contact authorized service center.` },
    { name: `${d.file}-installation-sop.pdf`, label: "Installation instructions", content: `DEMO INSTALLATION SOP\nProduct: ${d.name}\nStep 1: Unpack and inspect.\nStep 2: Install and power on.\nStep 3: Say "Alexa, discover devices" if it is not auto-discovered.` },
    { name: `${d.file}-iot-specs.pdf`, label: "IoT specs · Alexa interfaces", content: `DEMO IOT SPEC SHEET\nProduct: ${d.name}\n${iotRows(d).map(([k, v]) => `${k}: ${v}`).join("\n")}\nVoice examples: ${i.voice.join(" | ")}` }
  ];
}
function renderConfirmation() {
  const d = current;
  document.getElementById("c-line").innerHTML = `<div class="dev-art" style="width:110px;height:110px;flex:none">${d.img ? `<img src="${d.img}"/>` : d.icon}</div><div><b>${escapeHtml(d.name)}</b><p>Qty: 1 · ${inr(d.price)}</p><p class="green">Arriving in 2–4 days (simulated)</p></div>`;
  document.getElementById("doc-list").innerHTML = docsFor(d).map(x => `<div class="doc"><span class="pdf">PDF</span><div><b>${x.name}</b><small>${x.label}</small></div><span class="attached">Ingested to Alexa</span></div>`).join("");
  document.getElementById("track-results").innerHTML = "";
  const steps = ["Order linked to your Amazon account", "Device registered with Alexa Smart Home (" + d.iot.model + ")", "IoT specs and interfaces published to your Alexa account", "Device appears in the Alexa app, ready for voice control"];
  const ol = document.getElementById("connect-steps");
  ol.innerHTML = steps.map(t => `<li><i>✓</i>${escapeHtml(t)}</li>`).join("");
  [...ol.children].forEach((li, n) => setTimeout(() => li.classList.add("on"), 600 * (n + 1)));
}
renderHome();

function showPage(id) {
  document.querySelectorAll(".page").forEach(el => el.classList.add("hidden"));
  document.getElementById(id).classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function toast(message) {
  const el = document.getElementById("toast");
  el.textContent = message;
  el.classList.remove("hidden");
  setTimeout(() => el.classList.add("hidden"), 2600);
}
function placeOrder() {
  document.getElementById("order-id").textContent = "408-" + Math.floor(1000000 + Math.random() * 8999999) + "-" + Math.floor(100000 + Math.random() * 899999);
  renderConfirmation();
  showPage("confirmation");
}
async function sendDocuments() {
  const button = document.getElementById("ingest-btn");
  const results = document.getElementById("track-results");
  button.disabled = true;
  button.textContent = "Connecting to Alexa…";
  results.innerHTML = "";
  const allResults = [];
  try {
    const demoDocs = docsFor(current);
    for (const doc of demoDocs) {
      // These are lightweight text fixtures named .pdf for demo wiring only.
      // Replace with valid PDF assets before testing actual document processing.
      const blob = new Blob([doc.content], { type: "application/pdf" });
      const form = new FormData();
      form.append("file", blob, doc.name);
      const response = await fetch("/api/cam/ingest", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `Request failed with HTTP ${response.status}`);
      allResults.push(data);
    }
    results.innerHTML = `<h3>Alexa is tracking your product</h3>` + allResults.map((item, i) => `
      <div class="result"><b>${escapeHtml(item.fileName || demoDocs[i].name)}</b>
      <span class="${item.ok ? "green" : "red"}">${item.ok ? "Ingested to Alexa" : "Failed (HTTP " + escapeHtml(item.upstreamStatus || "error") + ")"}</span></div>`).join("") +
      `<p class="muted">Ask Alexa about your ${escapeHtml(current.brand)} product: warranty, setup, troubleshooting or service reminders.</p>`;
    toast("Alexa is now tracking this product.");
  } catch (error) {
    results.innerHTML = `<div class="result red">Upload failed: ${escapeHtml(error.message)}</div>`;
  } finally {
    button.disabled = false;
    button.textContent = "Track product with Alexa";
  }
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[ch]));
}
