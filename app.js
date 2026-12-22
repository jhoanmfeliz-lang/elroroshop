import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  collection,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const STORE_CONFIG = {
  name: "El Roro Shop",
  currency: "RD$",
  phone: "849-620-1648",
  whatsapp: "18496201648",
  collectionName: "products",
  cartKey: "el_roro_cart_v1"
};

const FALLBACK_PRODUCTS = [
  {
    id: "sample-1",
    name: "Perfume Árabe Lattafa",
    brand: "Lattafa",
    category: "Perfumes",
    subCategory: "",
    spec: "EDP · 100ml",
    price: 2650,
    stock: 5,
    badge: "Destacado",
    image: "logo/logo.png",
    atTop: true,
    order: 0,
    updatedAt: 1
  },
  {
    id: "sample-2",
    name: "Cable USB-C Carga Rápida",
    brand: "Genérico",
    category: "Accesorios",
    subCategory: "Cables",
    spec: "2M · 60W",
    price: 650,
    stock: 10,
    badge: "Disponible",
    image: "logo/logo.png",
    atTop: false,
    order: 1,
    updatedAt: 0
  }
];

const firebaseConfig = window.__FIREBASE_CONFIG__ || {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
};

const hasFirebaseConfig = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
let db = null;

if (hasFirebaseConfig) {
  const app = initializeApp(firebaseConfig);
  db = getFirestore(app);
}

let catalogProducts = [...FALLBACK_PRODUCTS];
let cart = loadCart();
let selectedCategory = "Todos";
let searchQuery = "";
let sortMode = "default";

const searchInput = document.getElementById("searchInput");
const categoryChips = document.getElementById("categoryChips");
const sortSelect = document.getElementById("sortSelect");
const resultsCount = document.getElementById("resultsCount");
const catalogSections = document.getElementById("catalogSections");
const whatsappLink = document.getElementById("whatsappLink");
const phoneDisplay = document.getElementById("phoneDisplay");

const cartCountEl = document.getElementById("cartCount");
const cartItemsEl = document.getElementById("cartItems");
const cartSubtotalEl = document.getElementById("cartSubtotal");
const openCartBtn = document.getElementById("openCartBtn");
const closeCartBtn = document.getElementById("closeCartBtn");
const cartDrawer = document.getElementById("cartDrawer");
const cartBackdrop = document.getElementById("cartBackdrop");
const customerNameInput = document.getElementById("customerName");
const deliveryNoteInput = document.getElementById("deliveryNote");
const sendWhatsappBtn = document.getElementById("sendWhatsappBtn");
const copyOrderBtn = document.getElementById("copyOrderBtn");

function getSubCat(p) {
  return String(p.subCategory || p.subSection || "").trim();
}

function escapeHtml(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatMoney(value) {
  const num = Number(value) || 0;
  return `${STORE_CONFIG.currency} ${num.toLocaleString("es-DO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

function loadCart() {
  try {
    const raw = localStorage.getItem(STORE_CONFIG.cartKey);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveCart() {
  localStorage.setItem(STORE_CONFIG.cartKey, JSON.stringify(cart));
}

function getCartQty(productId) {
  return Number(cart[productId]?.qty) || 0;
}

function addToCart(product) {
  const current = cart[product.id];
  const maxStock = Number.isFinite(Number(product.stock)) ? Math.max(0, Number(product.stock)) : 999;
  const nextQty = (current?.qty || 0) + 1;
  if (maxStock > 0 && nextQty > maxStock) return;

  cart[product.id] = {
    id: product.id,
    name: product.name || "Producto",
    brand: product.brand || "",
    price: Number(product.price) || 0,
    image: product.image || "logo/logo.png",
    qty: nextQty
  };
  saveCart();
  renderAll();
}

function changeCartQty(productId, delta) {
  const item = cart[productId];
  if (!item) return;
  const nextQty = (Number(item.qty) || 0) + delta;
  if (nextQty <= 0) {
    delete cart[productId];
  } else {
    item.qty = nextQty;
  }
  saveCart();
  renderAll();
}

function sortProducts(list) {
  const copy = [...list];
  if (sortMode === "name-asc") {
    return copy.sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "es"));
  }
  if (sortMode === "price-asc") {
    return copy.sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0));
  }
  if (sortMode === "price-desc") {
    return copy.sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0));
  }
  return copy.sort((a, b) => {
    const topDiff = Number(Boolean(b.atTop)) - Number(Boolean(a.atTop));
    if (topDiff !== 0) return topDiff;
    const updDiff = (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0);
    if (updDiff !== 0) return updDiff;
    return (Number(a.order) || 0) - (Number(b.order) || 0);
  });
}

function getFilteredProducts() {
  const q = searchQuery.trim().toLowerCase();
  const filtered = catalogProducts.filter((p) => {
    const matchesCategory =
      selectedCategory === "Todos" ||
      String(p.category || "").toLowerCase() === selectedCategory.toLowerCase();
    if (!matchesCategory) return false;

    if (!q) return true;
    const haystack = [p.name, p.brand, p.category, getSubCat(p), p.spec, p.badge]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
  return sortProducts(filtered);
}

function renderChips() {
  const categories = ["Todos", "Perfumes", "Accesorios"];
  const extraCats = catalogProducts
    .map((p) => String(p.category || "").trim())
    .filter(Boolean);
  for (const cat of extraCats) {
    if (!categories.some((c) => c.toLowerCase() === cat.toLowerCase())) {
      categories.push(cat);
    }
  }

  categoryChips.innerHTML = categories
    .map((cat) => {
      const active = cat.toLowerCase() === selectedCategory.toLowerCase() ? "active" : "";
      return `<button class="chip ${active}" type="button" data-category="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`;
    })
    .join("");
}

function renderProductCard(product) {
  const qty = getCartQty(product.id);
  const stock = Number(product.stock ?? 1);
  const soldOut = stock <= 0;
  const imgSrc = product.image || "logo/logo.png";

  const thumbHtml = `
    <img
      src="${escapeHtml(imgSrc)}"
      alt="${escapeHtml(product.name || "Producto")}"
      loading="lazy"
      onerror="this.onerror=null;this.src='logo/logo.png';"
    />
  `;

  let actionHtml = "";
  if (soldOut) {
    actionHtml = `<button class="secondary-btn" type="button" disabled>Agotado</button>`;
  } else if (qty > 0) {
    actionHtml = `
      <div class="qty-control">
        <button type="button" data-dec="${escapeHtml(product.id)}" aria-label="Restar">−</button>
        <span>${qty}</span>
        <button type="button" data-inc="${escapeHtml(product.id)}" aria-label="Sumar">+</button>
      </div>
    `;
  } else {
    actionHtml = `<button class="add-btn" type="button" data-add="${escapeHtml(product.id)}">Agregar al pedido</button>`;
  }

  return `
    <article class="product-card">
      <div>
        <div class="product-thumb">${thumbHtml}</div>
        ${product.badge ? `<span class="badge-tag">${escapeHtml(product.badge)}</span>` : ""}
        <div class="product-brand">${escapeHtml(product.brand || "El Roro Shop")}</div>
        <h3 class="product-title">${escapeHtml(product.name || "Producto")}</h3>
        <p class="product-spec">${escapeHtml(product.spec || getSubCat(product) || "")}</p>
      </div>
      <div>
        <p class="product-price">${formatMoney(product.price)}</p>
        ${actionHtml}
      </div>
    </article>
  `;
}

function renderCatalog() {
  const items = getFilteredProducts();
  resultsCount.textContent = `${items.length} ${items.length === 1 ? "producto" : "productos"}`;

  if (!items.length) {
    catalogSections.innerHTML = `
      <div class="product-card">
        <p class="product-spec" style="margin:0;">No se encontraron productos con ese filtro.</p>
      </div>
    `;
    return;
  }

  const groups = new Map();
  for (const item of items) {
    const sub = getSubCat(item);
    const sectionName =
      item.category === "Accesorios" && sub
        ? `${item.category} · ${sub}`
        : item.category || "Catálogo";
    if (!groups.has(sectionName)) groups.set(sectionName, []);
    groups.get(sectionName).push(item);
  }

  catalogSections.innerHTML = Array.from(groups.entries())
    .map(([sectionName, sectionItems]) => `
      <section>
        <div class="section-header">
          <h2 class="section-title">${escapeHtml(sectionName)}</h2>
          <span class="section-count">${sectionItems.length}</span>
        </div>
        <div class="catalog-grid">
          ${sectionItems.map(renderProductCard).join("")}
        </div>
      </section>
    `)
    .join("");
}

function buildOrderMessage() {
  const entries = Object.values(cart);
  const lines = ["Hola *El Roro Shop*, quiero hacer este pedido:"];
  let subtotal = 0;

  for (const item of entries) {
    const lineTotal = (Number(item.price) || 0) * (Number(item.qty) || 0);
    subtotal += lineTotal;
    lines.push(`• ${item.qty}x ${item.name} (${item.brand || "General"}) — ${formatMoney(lineTotal)}`);
  }

  lines.push(`Subtotal: *${formatMoney(subtotal)}*`);
  const name = customerNameInput?.value.trim();
  const note = deliveryNoteInput?.value.trim();
  if (name) lines.push(`Cliente: ${name}`);
  if (note) lines.push(`Entrega/Nota: ${note}`);

  return lines.join("\n");
}

function renderCart() {
  const entries = Object.values(cart);
  const totalQty = entries.reduce((acc, item) => acc + (Number(item.qty) || 0), 0);
  const subtotal = entries.reduce((acc, item) => acc + (Number(item.price) || 0) * (Number(item.qty) || 0), 0);

  cartCountEl.textContent = String(totalQty);
  cartSubtotalEl.textContent = formatMoney(subtotal);

  if (!entries.length) {
    cartItemsEl.innerHTML = `<p class="product-spec">Tu pedido está vacío. Agrega productos desde el catálogo.</p>`;
    return;
  }

  cartItemsEl.innerHTML = entries
    .map((item) => `
      <div class="cart-item">
        <div style="display:flex;align-items:center;gap:10px;min-width:0;">
          <img
            src="${escapeHtml(item.image || "logo/logo.png")}"
            alt="${escapeHtml(item.name)}"
            style="width:44px;height:44px;object-fit:cover;border-radius:8px;border:1px solid var(--border);"
            onerror="this.onerror=null;this.src='logo/logo.png';"
          />
          <div style="min-width:0;">
            <strong style="display:block;font-size:13px;">${escapeHtml(item.name)}</strong>
            <span class="product-spec">${formatMoney(item.price)} c/u</span>
          </div>
        </div>
        <div class="qty-control" style="gap:6px;">
          <button type="button" data-cart-dec="${escapeHtml(item.id)}">−</button>
          <span>${item.qty}</span>
          <button type="button" data-cart-inc="${escapeHtml(item.id)}">+</button>
        </div>
      </div>
    `)
    .join("");
}

function renderAll() {
  renderChips();
  renderCatalog();
  renderCart();
}

function setCartOpen(open) {
  cartDrawer.hidden = !open;
  cartBackdrop.hidden = !open;
}

setCartOpen(false);

if (phoneDisplay) phoneDisplay.textContent = STORE_CONFIG.phone;
if (whatsappLink) {
  whatsappLink.href = `https://wa.me/${STORE_CONFIG.whatsapp}?text=${encodeURIComponent("Hola El Roro Shop, quiero consultar el catálogo.")}`;
}

searchInput?.addEventListener("input", (e) => {
  searchQuery = e.target.value || "";
  renderCatalog();
});

sortSelect?.addEventListener("change", (e) => {
  sortMode = e.target.value || "default";
  renderCatalog();
});

categoryChips?.addEventListener("click", (e) => {
  const chip = e.target.closest("[data-category]");
  if (!chip) return;
  selectedCategory = chip.dataset.category || "Todos";
  renderAll();
});

catalogSections?.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const addId = btn.dataset.add;
  const incId = btn.dataset.inc;
  const decId = btn.dataset.dec;

  if (addId) {
    const product = catalogProducts.find((p) => p.id === addId);
    if (product) addToCart(product);
  } else if (incId) {
    changeCartQty(incId, 1);
  } else if (decId) {
    changeCartQty(decId, -1);
  }
});

cartItemsEl?.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const incId = btn.dataset.cartInc;
  const decId = btn.dataset.cartDec;
  if (incId) changeCartQty(incId, 1);
  if (decId) changeCartQty(decId, -1);
});

openCartBtn?.addEventListener("click", () => setCartOpen(true));
closeCartBtn?.addEventListener("click", () => setCartOpen(false));
cartBackdrop?.addEventListener("click", () => setCartOpen(false));

sendWhatsappBtn?.addEventListener("click", () => {
  if (!Object.keys(cart).length) {
    alert("Agrega al menos un producto antes de enviar el pedido.");
    return;
  }
  const url = `https://wa.me/${STORE_CONFIG.whatsapp}?text=${encodeURIComponent(buildOrderMessage())}`;
  window.open(url, "_blank", "noopener,noreferrer");
});

copyOrderBtn?.addEventListener("click", async () => {
  if (!Object.keys(cart).length) {
    alert("Tu pedido está vacío.");
    return;
  }
  await navigator.clipboard?.writeText(buildOrderMessage());
  alert("Resumen del pedido copiado.");
});

renderAll();

if (db) {
  onSnapshot(
    collection(db, STORE_CONFIG.collectionName),
    (snap) => {
      if (!snap.empty) {
        catalogProducts = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      }
      renderAll();
    },
    (err) => {
      console.error("[El Roro Shop] Error Firestore:", err);
      catalogProducts = [...FALLBACK_PRODUCTS];
      renderAll();
    }
  );
}