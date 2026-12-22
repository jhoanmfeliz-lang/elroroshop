import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  collection,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const WHATSAPP_NUMBER = "18496201648";
const COLLECTION_NAME = "products";
const CART_KEY = "el_roro_cart_v1";

const FALLBACK_PRODUCTS = [
  {
    id: "fallback-1",
    name: "Khamrah Lattafa",
    brand: "Lattafa",
    category: "Perfumes",
    subCategory: "",
    spec: "EDP · 100ml",
    price: 2650,
    stock: 5,
    badge: "Disponible",
    image: "logo/logo.png",
    atTop: true,
    order: 0,
    updatedAt: 0
  }
];

const firebaseConfig = window.__FIREBASE_CONFIG__ || {};
const hasFirebaseConfig = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

let db = null;
if (hasFirebaseConfig) {
  const app = initializeApp(firebaseConfig);
  db = getFirestore(app);
}

const statusPill = document.getElementById("statusPill");
const openCartBtn = document.getElementById("openCartBtn");
const cartCountEl = document.getElementById("cartCount");
const whatsappLink = document.getElementById("whatsappLink");
const searchInput = document.getElementById("searchInput");
const categoryChipsEl = document.getElementById("categoryChips");
const brandChipsEl = document.getElementById("brandChips");
const resultsCountEl = document.getElementById("resultsCount");
const sortSelect = document.getElementById("sortSelect");
const catalogSectionsEl = document.getElementById("catalogSections");

const cartBackdrop = document.getElementById("cartBackdrop");
const cartDrawer = document.getElementById("cartDrawer");
const closeCartBtn = document.getElementById("closeCartBtn");
const cartItemsEl = document.getElementById("cartItems");
const cartSubtotalEl = document.getElementById("cartSubtotal");
const customerNameInput = document.getElementById("customerName");
const deliveryNoteInput = document.getElementById("deliveryNote");
const sendWhatsappBtn = document.getElementById("sendWhatsappBtn");
const copyOrderBtn = document.getElementById("copyOrderBtn");

let allProducts = [];
let activeCategory = "Todos";
let activeBrand = "Todas";
let searchQuery = "";
let sortMode = sortSelect?.value || "default";
let cart = loadCart();

if (whatsappLink) {
  whatsappLink.href = `https://wa.me/${WHATSAPP_NUMBER}`;
}

function loadCart() {
  try {
    const raw = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function saveCart() {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  renderCartBadge();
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
  return `RD$ ${num.toLocaleString("es-DO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

function normalizeProduct(docId, data) {
  const sub = String(data.subCategory || data.subSection || "").trim();
  return {
    id: docId,
    name: String(data.name || "Producto").trim(),
    brand: String(data.brand || "El Roro Shop").trim(),
    category: String(data.category || "General").trim(),
    subCategory: sub,
    spec: String(data.spec || "").trim(),
    price: Number(data.price) || 0,
    stock: Number(data.stock) || 0,
    badge: String(data.badge || "").trim(),
    image: String(data.image || "").trim(),
    atTop: Boolean(data.atTop),
    order: Number.isFinite(Number(data.order)) ? Number(data.order) : 999,
    updatedAt: Number(data.updatedAt) || 0
  };
}

function sortProducts(list) {
  const copy = [...list];
  if (sortMode === "price-asc") return copy.sort((a, b) => a.price - b.price);
  if (sortMode === "price-desc") return copy.sort((a, b) => b.price - a.price);
  if (sortMode === "name-asc") return copy.sort((a, b) => a.name.localeCompare(b.name, "es"));

  return copy.sort((a, b) => {
    const topDiff = Number(b.atTop) - Number(a.atTop);
    if (topDiff !== 0) return topDiff;
    if (a.order !== b.order) return a.order - b.order;
    return b.updatedAt - a.updatedAt;
  });
}

function renderChips() {
  const categories = ["Todos", ...new Set(allProducts.map((p) => p.category).filter(Boolean))];
  const brands = ["Todas", ...new Set(allProducts.map((p) => p.brand).filter(Boolean))];

  if (categoryChipsEl) {
    categoryChipsEl.innerHTML = categories
      .map(
        (cat) =>
          `<button class="chip ${cat === activeCategory ? "active" : ""}" type="button" data-cat="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`
      )
      .join("");
  }

  if (brandChipsEl) {
    brandChipsEl.innerHTML = brands
      .map(
        (brand) =>
          `<button class="chip ${brand === activeBrand ? "active" : ""}" type="button" data-brand="${escapeHtml(brand)}">${escapeHtml(brand)}</button>`
      )
      .join("");
  }
}

function getFilteredProducts() {
  const q = searchQuery.trim().toLowerCase();
  return allProducts.filter((p) => {
    if (activeCategory !== "Todos" && p.category.toLowerCase() !== activeCategory.toLowerCase()) {
      return false;
    }
    if (activeBrand !== "Todas" && p.brand.toLowerCase() !== activeBrand.toLowerCase()) {
      return false;
    }
    if (!q) return true;
    const hay = `${p.name} ${p.brand} ${p.category} ${p.subCategory} ${p.spec}`.toLowerCase();
    return hay.includes(q);
  });
}

function renderCard(p) {
  const inCart = cart.find((item) => item.id === p.id);
  const qty = inCart ? inCart.qty : 0;
  const imgSrc = p.image || "logo/logo.png";
  const subText = p.subCategory ? ` · ${escapeHtml(p.subCategory)}` : "";

  return `
    <article class="product-card">
      <div>
        ${p.badge ? `<span class="badge-tag">${escapeHtml(p.badge)}</span>` : ""}
        <div class="product-thumb">
          <img
            src="${escapeHtml(imgSrc)}"
            alt="${escapeHtml(p.name)}"
            loading="lazy"
            onerror="this.onerror=null;this.src='logo/logo.png';"
          />
        </div>
        <div class="product-brand-upper">${escapeHtml(p.brand)}${subText}</div>
        <h3 class="product-title">${escapeHtml(p.name)}</h3>
        ${p.spec ? `<p class="product-spec">${escapeHtml(p.spec)}</p>` : ""}
      </div>

      <div>
        <p class="product-price">${formatMoney(p.price)}</p>
        ${
          qty > 0
            ? `
              <div class="qty-control">
                <button type="button" data-dec="${escapeHtml(p.id)}">−</button>
                <span>${qty} en carrito</span>
                <button type="button" data-inc="${escapeHtml(p.id)}">+</button>
              </div>
            `
            : `<button class="add-btn" type="button" data-add="${escapeHtml(p.id)}">Agregar al carrito</button>`
        }
      </div>
    </article>
  `;
}

function renderCatalog() {
  const filtered = sortProducts(getFilteredProducts());

  if (resultsCountEl) {
    resultsCountEl.textContent = `${filtered.length} ${filtered.length === 1 ? "producto" : "productos"}`;
  }

  if (!catalogSectionsEl) return;

  if (!filtered.length) {
    catalogSectionsEl.innerHTML = `<p class="product-spec">No hay productos que coincidan con el filtro.</p>`;
    return;
  }

  const grouped = new Map();
  for (const p of filtered) {
    const key = p.category || "General";
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(p);
  }

  catalogSectionsEl.innerHTML = [...grouped.entries()]
    .map(
      ([sectionName, items]) => `
        <section>
          <div class="section-header">
            <h2 class="section-title">${escapeHtml(sectionName)}</h2>
            <span class="section-count">${items.length}</span>
          </div>
          <div class="catalog-grid">
            ${items.map(renderCard).join("")}
          </div>
        </section>
      `
    )
    .join("");
}

function renderCartBadge() {
  const totalQty = cart.reduce((acc, item) => acc + (Number(item.qty) || 0), 0);
  if (cartCountEl) cartCountEl.textContent = String(totalQty);
}

function renderCartDrawer() {
  if (!cartItemsEl || !cartSubtotalEl) return;

  if (!cart.length) {
    cartItemsEl.innerHTML = `<p class="product-spec">Tu carrito está vacío.</p>`;
    cartSubtotalEl.textContent = formatMoney(0);
    return;
  }

  let subtotal = 0;
  cartItemsEl.innerHTML = cart
    .map((item) => {
      const lineTotal = (Number(item.price) || 0) * (Number(item.qty) || 0);
      subtotal += lineTotal;
      return `
        <div class="cart-item">
          <div>
            <strong style="display:block;font-size:13px;">${escapeHtml(item.name)}</strong>
            <span class="product-spec">${item.qty} × ${formatMoney(item.price)}</span>
          </div>
          <div class="qty-control">
            <button type="button" data-dec="${escapeHtml(item.id)}">−</button>
            <button type="button" data-inc="${escapeHtml(item.id)}">+</button>
          </div>
        </div>
      `;
    })
    .join("");

  cartSubtotalEl.textContent = formatMoney(subtotal);
}

function openCart() {
  renderCartDrawer();
  if (cartBackdrop) cartBackdrop.hidden = false;
  if (cartDrawer) cartDrawer.hidden = false;
}

function closeCart() {
  if (cartBackdrop) cartBackdrop.hidden = true;
  if (cartDrawer) cartDrawer.hidden = true;
}

function changeQty(productId, delta) {
  const prod = allProducts.find((p) => p.id === productId);
  const existing = cart.find((item) => item.id === productId);

  if (!existing && delta > 0 && prod) {
    cart.push({ id: prod.id, name: prod.name, price: prod.price, qty: 1 });
  } else if (existing) {
    existing.qty += delta;
    if (existing.qty <= 0) {
      cart = cart.filter((item) => item.id !== productId);
    }
  }

  saveCart();
  renderCatalog();
  renderCartDrawer();
}

function buildOrderMessage() {
  const name = (customerNameInput?.value || "").trim();
  const note = (deliveryNoteInput?.value || "").trim();
  const lines = cart.map(
    (i) => `• ${i.qty}x ${i.name} (${formatMoney(i.price * i.qty)})`
  );
  const total = cart.reduce((acc, i) => acc + i.price * i.qty, 0);
  return [
    "Hola El Roro Shop, quiero hacer este pedido:",
    name ? `Cliente: ${name}` : null,
    note ? `Entrega/Nota: ${note}` : null,
    ...lines,
    `Total: ${formatMoney(total)}`
  ]
    .filter(Boolean)
    .join("\n");
}

categoryChipsEl?.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-cat]");
  if (!btn) return;
  activeCategory = btn.dataset.cat;
  renderChips();
  renderCatalog();
});

brandChipsEl?.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-brand]");
  if (!btn) return;
  activeBrand = btn.dataset.brand;
  renderChips();
  renderCatalog();
});

searchInput?.addEventListener("input", (e) => {
  searchQuery = e.target.value || "";
  renderCatalog();
});

sortSelect?.addEventListener("change", (e) => {
  sortMode = e.target.value || "default";
  renderCatalog();
});

catalogSectionsEl?.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  if (btn.dataset.add) changeQty(btn.dataset.add, 1);
  if (btn.dataset.inc) changeQty(btn.dataset.inc, 1);
  if (btn.dataset.dec) changeQty(btn.dataset.dec, -1);
});

cartItemsEl?.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  if (btn.dataset.inc) changeQty(btn.dataset.inc, 1);
  if (btn.dataset.dec) changeQty(btn.dataset.dec, -1);
});

openCartBtn?.addEventListener("click", openCart);
closeCartBtn?.addEventListener("click", closeCart);
cartBackdrop?.addEventListener("click", closeCart);

sendWhatsappBtn?.addEventListener("click", () => {
  if (!cart.length) return;
  const msg = buildOrderMessage();
  window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
});

copyOrderBtn?.addEventListener("click", async () => {
  if (!cart.length) return;
  await navigator.clipboard?.writeText(buildOrderMessage());
  copyOrderBtn.textContent = "Resumen copiado";
  setTimeout(() => {
    copyOrderBtn.textContent = "Copiar resumen";
  }, 1600);
});

renderCartBadge();

if (!db) {
  allProducts = FALLBACK_PRODUCTS;
  if (statusPill) statusPill.textContent = "Catálogo local";
  renderChips();
  renderCatalog();
} else {
  if (statusPill) statusPill.textContent = "Sincronizando...";
  onSnapshot(
    collection(db, COLLECTION_NAME),
    (snap) => {
      allProducts = snap.docs.map((d) => normalizeProduct(d.id, d.data()));
      if (statusPill) {
        statusPill.textContent = allProducts.length ? "En vivo" : "Sin productos";
      }
      renderChips();
      renderCatalog();
    },
    (err) => {
      console.error("[El Roro Shop] Error leyendo Firestore:", err);
      allProducts = FALLBACK_PRODUCTS;
      if (statusPill) statusPill.textContent = "Error de sync";
      renderChips();
      renderCatalog();
    }
  );
}