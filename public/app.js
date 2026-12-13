let products = [];
let current = null;
const $ = (id) => document.getElementById(id);
const inr = (n) => `₹${n.toLocaleString("en-IN")}`;
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const stars = (r) => `<span class="stars" style="--p:${(r / 5) * 100}%" aria-label="${r} out of 5"></span>`;
const off = (p) => Math.round(((p.mrp - p.price) / p.mrp) * 100);
const short = (p) => p.name.split(/[|,(]/)[0].trim();
const deliveryDate = (days) => new Date(Date.now() + days * 864e5).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });

function showPage(id) {
  document.querySelectorAll(".page").forEach((el) => el.classList.add("hidden"));
  $(id).classList.remove("hidden");
  window.scrollTo({ top: 0 });
}
function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.remove("hidden");
  setTimeout(() => el.classList.add("hidden"), 2600);
}

const ratingRow = (p) => `<div class="rating">${stars(p.rating)} <span class="link">${esc(p.ratings)}</span></div>`;
const priceRow = (p, big) => `<div class="price${big ? " big" : ""}"><span class="sym">₹</span>${p.price.toLocaleString("en-IN")}${p.mrp > p.price ? ` <span class="mrp">M.R.P.: <del>${inr(p.mrp)}</del></span> <span class="pct">(${off(p)}% off)</span>` : ""}</div>`;
const primeBadge = '<span class="prime"><i></i>prime</span>';
const alexaBadge = (p) => `<span class="alexa">${p.alexa ? "Works with Alexa" : esc(p.smartLabel)}</span>`;

function card(p) {
  return `<a class="card" href="#product/${p.id}"><div class="imgbox"><img src="${esc(p.images[0])}" alt="${esc(short(p))}" loading="lazy"/></div>
    <h3>${esc(p.name)}</h3>${ratingRow(p)}${priceRow(p)}<div class="badges">${primeBadge}${alexaBadge(p)}</div></a>`;
}

const SLIDES = [
  { cls: "s1", h: "Smart appliances, backed by service", t: "Appliances that come with service, warranty and renewal plans", cat: "Air Conditioners" },
  { cls: "s2", h: "Beat the heat with BLDC fans", t: "Energy-saving smart ceiling fans with remote and Alexa support", cat: "Ceiling Fans" },
  { cls: "s3", h: "Keep it covered", t: "Extended warranty plans and service reminders for your appliances", cat: "Washing Machines" },
];
let slide = 0;
function renderCarousel() {
  $("carousel").innerHTML = SLIDES.map((s, i) => `<a class="slide ${s.cls}${i === slide ? " on" : ""}" href="#cat/${encodeURIComponent(s.cat)}"><div><h2>${s.h}</h2><p>${s.t}</p></div></a>`).join("")
    + '<button class="arrow l" aria-label="Previous">&#10094;</button><button class="arrow r" aria-label="Next">&#10095;</button>';
  const go = (d) => { slide = (slide + d + SLIDES.length) % SLIDES.length; document.querySelectorAll(".slide").forEach((el, i) => el.classList.toggle("on", i === slide)); };
  $("carousel").querySelector(".l").onclick = () => go(-1);
  $("carousel").querySelector(".r").onclick = () => go(1);
}

function renderHome() {
  const cats = [...new Set(products.map((p) => p.category))];
  $("cat-cards").innerHTML = cats.map((c) => {
    const items = products.filter((p) => p.category === c).slice(0, 4);
    return `<article class="catcard"><h2>${esc(c)}</h2><div class="tiles n${Math.min(items.length, 4)}">${items.map((p) => `<a href="#product/${p.id}"><img src="${esc(p.images[0])}" alt="${esc(short(p))}" loading="lazy"/><span>${esc(short(p).slice(0, 28))}</span></a>`).join("")}</div><a class="link" href="#cat/${encodeURIComponent(c)}">See all</a></article>`;
  }).join("") + `<article class="catcard promo"><h2>Sign in for the best experience</h2><a class="btn buy-btn" href="#home">Sign in securely</a></article>`;
  const byDeal = [...products].sort((a, b) => off(b) - off(a));
  const byRating = [...products].sort((a, b) => b.rating - a.rating);
  $("rails").innerHTML = [["Top deals on smart home", byDeal], ["Best sellers in Works with Alexa", byRating], ["Inspired by your browsing", products]]
    .map(([t, list]) => `<div class="railbox"><h2>${t}</h2><div class="track">${list.map((p) => `<a class="mini" href="#product/${p.id}"><div class="imgbox"><img src="${esc(p.images[0])}" alt="${esc(short(p))}" loading="lazy"/></div><span class="pct">${off(p) ? `${off(p)}% off` : "Great price"}</span><div class="price"><span class="sym">₹</span>${p.price.toLocaleString("en-IN")}</div><div class="t">${esc(short(p))}</div></a>`).join("")}</div></div>`).join("");
}

function renderResults(list, title) {
  $("results-title").textContent = title;
  $("grid").innerHTML = list.length ? list.map(card).join("") : "<p>No products match your search.</p>";
  showPage("results");
}

function renderProduct(p) {
  current = p;
  const monthly = Math.ceil(p.price / 6).toLocaleString("en-IN");
  $("product-view").innerHTML = `
    <div class="crumbs">${esc(p.category)} &rsaquo; ${esc(p.brand)}</div>
    <div class="pdp">
      <div class="gallery"><div class="thumbs">${p.images.map((u, i) => `<button class="${i ? "" : "on"}" data-src="${esc(u)}"><img src="${esc(u)}" alt=""/></button>`).join("")}</div><div class="main-img"><img id="main-img" src="${esc(p.images[0])}" alt="${esc(short(p))}"/></div></div>
      <section class="info"><h1>${esc(p.name)}</h1><a class="link" href="#cat/${encodeURIComponent(p.category)}">Visit the ${esc(p.brand)} Store</a>
        <div class="rating">${p.rating} ${stars(p.rating)} <span class="link">${esc(p.ratings)} ratings</span></div>
        <div class="badges">${p.choice ? '<span class="choice">Amazon\'s <b>Choice</b></span>' : ""}${alexaBadge(p)}</div><hr/>
        ${p.mrp > p.price ? `<div class="deal">-${off(p)}%</div>` : ""}${priceRow(p, true)}
        <p class="tiny">Inclusive of all taxes</p>
        <p><b>EMI</b> from ₹${monthly}/month. <span class="link">EMI options</span></p>
        <div class="offers"><div><b>Bank Offer</b> 5% instant discount on eligible cards <span class="link">T&amp;C</span></div><div><b>Cashback</b> Up to ₹50 on first Pay Later order <span class="link">T&amp;C</span></div></div>
        <h3>About this item</h3><ul class="bullets">${p.bullets.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>
        <h3>Service and warranty</h3>${serviceBlock(p)}
        <h3>Technical details</h3><table class="specs">${Object.entries(p.specs).slice(0, 10).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</table>
        <h3>Product documents</h3><div class="doc-list">${[...p.documents, DETAILS_DOC(p)].map((d) => docRow(p, d, null)).join("")}</div>
      </section>
      <aside class="buybox">${priceRow(p, true)}
        <p class="delivery"><span class="link">FREE delivery</span> <b>${deliveryDate(3)}</b></p><p class="instock">In stock</p>
        <label class="qty">Quantity: <select id="qty">${[1, 2, 3, 4, 5].map((n) => `<option>${n}</option>`).join("")}</select></label>
        <button class="btn cart-btn" id="add-btn">Add to Cart</button><button class="btn buy-btn" id="buy-btn">Buy Now</button>
        <p class="tiny">Ships from and sold by demo seller. Demo storefront, no payment is taken.</p></aside>
    </div>`;
  document.querySelectorAll(".thumbs button").forEach((b) => b.onclick = () => {
    $("main-img").src = b.dataset.src;
    document.querySelectorAll(".thumbs button").forEach((x) => x.classList.toggle("on", x === b));
  });
  $("add-btn").onclick = () => toast("Added to cart (demo).");
  $("buy-btn").onclick = buyNow;
}

const DETAILS_DOC = (p) => ({ id: "details", line: "Product and service details (Markdown)", file: "service-details.md" });
const serviceBlock = (p) => `<table class="specs"><tr><th>Warranty period</th><td>${esc(p.service.warranty)}</td></tr><tr><th>Recommended service interval</th><td>${esc(p.service.interval)}</td></tr><tr><th>Extended warranty / AMC</th><td>${esc(p.service.extended)}</td></tr></table>`;
const kb = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`);
function docRow(p, d, result) {
  const status = result ? (result.upload.ok ? `<span class="attached">Uploaded</span>` : `<span class="failed">Failed</span>`) : "";
  const failure = result && !result.upload.ok ? ` · <span class="failed">${esc(result.upload.error || "Upload failed")}</span>` : "";
  const meta = result ? `${esc(d.line)} · ${kb(result.sizeInBytes)}${result.upload.ok ? ` · node ${esc(result.upload.nodeId)}` : failure}` : esc(d.line);
  const name = result ? (result.upload.name || result.name) : `${p.id}-${d.file}`;
  return `<div class="doc"><span class="pdf">${name.endsWith(".md") ? "MD" : "PDF"}</span><div><b>${esc(name)}</b><small>${meta}</small></div>${status}<a class="download" href="/api/products/${p.id}/documents/${d.id}" download>Download</a></div>`;
}

async function buyNow() {
  const btn = $("buy-btn");
  btn.disabled = true;
  btn.textContent = "Placing order…";
  try {
    const res = await fetch("/api/buy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId: current.id }) });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    const qty = Number($("qty").value);
    $("conf-delivery").innerHTML = `Arriving <b>${deliveryDate(3)}</b>. A confirmation email is simulated.`;
    $("conf-order").textContent = data.orderId;
    $("conf-total").textContent = inr(current.price * qty);
    $("conf-item").innerHTML = `<img src="${esc(current.images[0])}" alt=""/><div><b>${esc(short(current))}</b><p>Qty: ${qty} · ${inr(current.price)}</p><p class="green">Estimated delivery: ${deliveryDate(3)}</p></div>`;
    $("conf-service").innerHTML = serviceBlock(current);
    $("doc-list").innerHTML = data.documents.map((d) => docRow(current, d, d)).join("");
    location.hash = "#confirmation";
  } catch (e) {
    toast(`Order failed: ${e.message}`);
  } finally {
    btn.disabled = false;
    btn.textContent = "Buy Now";
  }
}

function route() {
  const hash = location.hash.slice(1);
  if (hash.startsWith("product/")) {
    const p = products.find((x) => x.id === hash.slice(8));
    if (p) { renderProduct(p); return showPage("product"); }
  }
  if (hash === "confirmation" && $("doc-list").children.length) return showPage("confirmation");
  if (hash.startsWith("cat/")) {
    const cat = decodeURIComponent(hash.slice(4));
    return renderResults(products.filter((p) => p.category === cat), cat);
  }
  showPage("home");
}

async function init() {
  products = await (await fetch("/api/products")).json();
  const cats = [...new Set(products.map((p) => p.category))];
  $("search-cat").innerHTML += cats.map((c) => `<option>${esc(c)}</option>`).join("");
  $("subnav").innerHTML = `<a href="#home">&#9776; All</a><a href="#home">Today's Deals</a>` + cats.map((c) => `<a href="#cat/${encodeURIComponent(c)}">${esc(c)}</a>`).join("") + "<a>Customer Service</a><a>Prime</a>";
  $("search-form").onsubmit = (e) => {
    e.preventDefault();
    const q = $("search-input").value.trim().toLowerCase();
    const cat = $("search-cat").value;
    renderResults(products.filter((p) => (!cat || p.category === cat) && `${p.name} ${p.brand} ${p.category}`.toLowerCase().includes(q)), q ? `Results for "${q}"` : cat || "All products");
  };
  renderCarousel();
  setInterval(() => { if (!$("home").classList.contains("hidden")) $("carousel").querySelector(".r").click(); }, 6000);
  renderHome();
  window.addEventListener("hashchange", route);
  route();
}
init();
