import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  collection,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const STORE_CONFIG = {
  name: "El Roro Shop",
  whatsapp: "18496201648",
  phoneLabel: "849-620-1648",
  hoursLabel: "Abierto hoy hasta 11:50 p. m.",
  closingHour: 23,
  closingMinute: 50,
  currency: "RD$"
};

const firebaseConfig = {
  apiKey: "AIzaSyDsfsE53hdzEkLYirrzk3QSkm4LKwS8bHA",
  authDomain: "elroroshop.firebaseapp.com",
  projectId: "elroroshop",
  storageBucket: "elroroshop.firebasestorage.app",
  messagingSenderId: "147592276743",
  appId: "1:147592276743:web:a6c19b356218102df933a2",
  measurementId: "G-7V6RNCLKV7"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const productsCol = collection(db, "products");

function normalizeProduct(raw, idx = 0) {
  return {
    id: raw.id || `p_${idx}`,
    name: raw.name || "Producto",
    brand: raw.brand || "El Roro Shop",
    category: raw.category === "Perfumes" ? "Perfumes" : "Accesorios",
    subCategory: raw.subCategory || "",
    spec: raw.spec || "",
    price: Math.max(0, Number(raw.price) || 0),
    stock: Math.max(0, Number.isFinite(Number(raw.stock)) ? Number(raw.stock) : 0),
    badge: raw.badge || "Bajo pedido",
    image: raw.image || "",
    order: raw.order ?? idx
  };
}

function loadCachedProducts() {
  try {
    const saved = localStorage.getItem("el_roro_shop_products_cache");
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed.map((p, i) => normalizeProduct(p, i));
    }
  } catch (err) {
    console.warn("No se pudo leer caché local:", err);
  }
  return [];
}

let PRODUCTS = loadCachedProducts();

const state = {
  search: "",
  category: "Todo",
  sort: "default",
  cart: JSON.parse(localStorage.getItem("el_roro_shop_cart") || "{}"),
  customerName: localStorage.getItem("el_roro_shop_name") || "",
  deliveryNote: localStorage.getItem("el_roro_shop_note") || ""
};

const els = {
  statusPill: document.getElementById("statusPill"),
  hoursText: document.getElementById("hoursText"),
  phoneDisplay: document.getElementById("phoneDisplay"),
  whatsappLink: document.getElementById("whatsappLink"),
  searchInput: document.getElementById("searchInput"),
  categoryChips: document.getElementById("categoryChips"),
  resultsCount: document.getElementById("resultsCount"),
  sortSelect: document.getElementById("sortSelect"),
  catalogSections: document.getElementById("catalogSections"),
  cartCount: document.getElementById("cartCount"),
  cartDrawer: document.getElementById("cartDrawer"),
  cartBackdrop: document.getElementById("cartBackdrop"),
  cartItems: document.getElementById("cartItems"),
  cartSubtotal: document.getElementById("cartSubtotal"),
  customerName: document.getElementById("customerName"),
  deliveryNote: document.getElementById("deliveryNote"),
  sendWhatsappBtn: document.getElementById("sendWhatsappBtn"),
  copyOrderBtn: document.getElementById("copyOrderBtn")
};

function formatMoney(amount) {
  return `${STORE_CONFIG.currency} ${Number(amount).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

function formatStockLabel(stock) {
  if (stock <= 0) return "Agotado";
  if (stock === 1) return "1 disponible";
  return `${stock} disponibles`;
}

function saveState() {
  localStorage.setItem("el_roro_shop_cart", JSON.stringify(state.cart));
  localStorage.setItem("el_roro_shop_name", state.customerName);
  localStorage.setItem("el_roro_shop_note", state.deliveryNote);
}

function pruneInvalidCartItems() {
  let changed = false;
  for (const id of Object.keys(state.cart)) {
    const product = PRODUCTS.find((p) => p.id === id);
    if (!product || product.stock <= 0 || state.cart[id] <= 0) {
      delete state.cart[id];
      changed = true;
    } else if (state.cart[id] > product.stock) {
      state.cart[id] = product.stock;
      changed = true;
    }
  }
  if (changed) saveState();
}

function cacheProductsLocally(list) {
  try {
    localStorage.setItem("el_roro_shop_products_cache", JSON.stringify(list));
  } catch (err) {
    console.warn("No se pudo guardar caché local:", err);
  }
}

function subscribeToFirestoreProducts() {
  onSnapshot(
    productsCol,
    (snapshot) => {
      const items = snapshot.docs.map((d, idx) =>
        normalizeProduct({ id: d.id, order: idx, ...d.data() }, idx)
      );
      items.sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
      PRODUCTS = items;
      cacheProductsLocally(PRODUCTS);
      pruneInvalidCartItems();
      renderChips();
      renderCatalog();
      renderCart();
    },
    (err) => {
      console.error("Error escuchando Firestore:", err);
      pruneInvalidCartItems();
      renderChips();
      renderCatalog();
      renderCart();
    }
  );
}

function initHeaderInfo() {
  if (els.hoursText) els.hoursText.textContent = STORE_CONFIG.hoursLabel;
  if (els.phoneDisplay) els.phoneDisplay.textContent = STORE_CONFIG.phoneLabel;
  if (els.whatsappLink) {
    els.whatsappLink.href = `https://wa.me/${STORE_CONFIG.whatsapp}?text=${encodeURIComponent(
      `Hola ${STORE_CONFIG.name}, quiero consultar disponibilidad.`
    )}`;
  }
  if (els.statusPill) {
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const closeMinutes = STORE_CONFIG.closingHour * 60 + STORE_CONFIG.closingMinute;
    els.statusPill.textContent = currentMinutes <= closeMinutes ? "Abierto hoy" : "Cerrado por hoy";
  }
}

function sortProductList(list) {
  const copy = [...list];
  if (state.sort === "name-asc") copy.sort((a, b) => a.name.localeCompare(b.name, "es"));
  else if (state.sort === "price-asc") copy.sort((a, b) => a.price - b.price);
  else if (state.sort === "price-desc") copy.sort((a, b) => b.price - a.price);
  return copy;
}

function getFilteredProducts() {
  const query = state.search.trim().toLowerCase();
  const filtered = PRODUCTS.filter((item) => {
    const matchesCategory = state.category === "Todo" || item.category === state.category;
    const matchesSearch =
      !query ||
      item.name.toLowerCase().includes(query) ||
      item.brand.toLowerCase().includes(query) ||
      item.category.toLowerCase().includes(query) ||
      (item.subCategory || "").toLowerCase().includes(query) ||
      item.spec.toLowerCase().includes(query);
    return matchesCategory && matchesSearch;
  });
  return sortProductList(filtered);
}

function renderChips() {
  const tabs = ["Todo", "Accesorios", "Perfumes"];
  els.categoryChips.innerHTML = tabs
    .map((tab) => {
      const count =
        tab === "Todo" ? PRODUCTS.length : PRODUCTS.filter((p) => p.category === tab).length;
      const active = state.category === tab ? "active" : "";
      return `<button class="chip ${active}" type="button" data-category="${tab}">${tab} · ${count}</button>`;
    })
    .join("");
}

function renderCardHtml(item) {
  const qty = state.cart[item.id] || 0;
  const outOfStock = item.stock <= 0;
  const atMaxStock = qty >= item.stock;

  let actionHtml = "";
  if (outOfStock) {
    actionHtml = `<button class="add-btn" type="button" disabled>Agotado</button>`;
  } else if (qty > 0) {
    actionHtml = `
      <div class="qty-control">
        <button type="button" data-action="dec" data-id="${item.id}">−</button>
        <span>${qty}</span>
        <button type="button" data-action="inc" data-id="${item.id}" ${atMaxStock ? "disabled" : ""}>+</button>
      </div>
    `;
  } else {
    actionHtml = `<button class="add-btn" type="button" data-action="inc" data-id="${item.id}">+ Agregar</button>`;
  }

  const tipoLabel =
    item.category === "Accesorios" && item.subCategory ? ` · ${item.subCategory}` : "";
  const thumbContent = item.image
    ? `<img src="${item.image}" alt="${item.name}" loading="lazy" />`
    : `<span>${item.brand}</span>`;

  return `
    <article class="product-card">
      <span class="badge-tag">${item.badge}</span>
      <div class="product-thumb">${thumbContent}</div>
      <div>
        <div class="product-brand">${item.brand}${tipoLabel}</div>
        <h3 class="product-title">${item.name}</h3>
        <p class="product-spec">${item.spec}</p>
        <p class="product-spec">${formatStockLabel(item.stock)}</p>
        <p class="product-price">${formatMoney(item.price)}</p>
      </div>
      ${actionHtml}
    </article>
  `;
}

function orderAccessoriesForRow(items) {
  if (state.sort !== "default") return items;
  const subRank = { Cables: 1, Teléfonos: 2, Auriculares: 3, Relojes: 4, Otros: 5 };
  return [...items].sort((a, b) => {
    if (a.id === "p0") return -1;
    if (b.id === "p0") return 1;
    return (subRank[a.subCategory] ?? 9) - (subRank[b.subCategory] ?? 9);
  });
}

function renderCatalog() {
  const items = getFilteredProducts();
  els.resultsCount.textContent = `${items.length} ${items.length === 1 ? "producto" : "productos"}`;

  if (!items.length) {
    els.catalogSections.innerHTML = `<p class="results-count">No se encontraron productos.</p>`;
    return;
  }

  const sectionsToRender =
    state.category === "Todo" ? ["Accesorios", "Perfumes"] : [state.category];

  els.catalogSections.innerHTML = sectionsToRender
    .map((secName) => {
      let secItems = items.filter((p) => p.category === secName);
      if (!secItems.length) return "";
      if (secName === "Accesorios") secItems = orderAccessoriesForRow(secItems);

      return `
        <section class="category-section" data-section="${secName}">
          <div class="section-header">
            <h2 class="section-title">${secName}</h2>
            <span class="section-count">${secItems.length} ${secItems.length === 1 ? "artículo" : "artículos"}</span>
          </div>
          <div class="catalog-grid">${secItems.map(renderCardHtml).join("")}</div>
        </section>
      `;
    })
    .join("");
}

function updateQty(id, delta) {
  const product = PRODUCTS.find((p) => p.id === id);
  if (!product) return;

  const current = state.cart[id] || 0;
  const next = current + delta;

  if (delta > 0 && product.stock <= 0) return;
  if (next > product.stock) {
    alert(`Solo hay ${formatStockLabel(product.stock)} de ${product.name}.`);
    state.cart[id] = product.stock;
  } else if (next <= 0) {
    delete state.cart[id];
  } else {
    state.cart[id] = next;
  }

  saveState();
  renderCatalog();
  renderCart();
}

function buildOrderSummary() {
  pruneInvalidCartItems();
  const entries = Object.entries(state.cart);
  const lines = [`*Pedido — ${STORE_CONFIG.name}*`];
  if (state.customerName.trim()) lines.push(`Cliente: ${state.customerName.trim()}`);
  if (state.deliveryNote.trim()) lines.push(`Entrega / Nota: ${state.deliveryNote.trim()}`);
  lines.push("");

  let subtotal = 0;
  let totalQty = 0;

  for (const [id, qty] of entries) {
    const product = PRODUCTS.find((p) => p.id === id);
    if (!product) continue;
    const lineTotal = product.price * qty;
    subtotal += lineTotal;
    totalQty += qty;
    lines.push(`• ${qty}x ${product.name} (${product.brand}) — ${formatMoney(lineTotal)}`);
  }

  lines.push("", `*Subtotal: ${formatMoney(subtotal)}*`);
  return { text: lines.join("\n"), subtotal, totalQty };
}

function renderCart() {
  const { subtotal, totalQty } = buildOrderSummary();
  els.cartCount.textContent = totalQty;
  els.cartSubtotal.textContent = formatMoney(subtotal);

  const validEntries = Object.entries(state.cart).filter(([id]) =>
    PRODUCTS.some((p) => p.id === id && p.stock > 0)
  );

  if (!validEntries.length) {
    els.cartItems.innerHTML = `<p class="results-count">Tu pedido está vacío. Agrega productos desde el catálogo.</p>`;
    return;
  }

  els.cartItems.innerHTML = validEntries
    .map(([id, qty]) => {
      const product = PRODUCTS.find((p) => p.id === id);
      if (!product) return "";
      const atMax = qty >= product.stock;
      return `
        <div class="cart-item">
          <div>
            <strong>${product.name}</strong>
            <div class="product-spec">${formatMoney(product.price)} c/u · ${formatStockLabel(product.stock)}</div>
          </div>
          <div class="qty-control">
            <button type="button" data-action="dec" data-id="${id}">−</button>
            <span>${qty}</span>
            <button type="button" data-action="inc" data-id="${id}" ${atMax ? "disabled" : ""}>+</button>
          </div>
        </div>
      `;
    })
    .join("");
}

function toggleDrawer(open) {
  if (els.cartDrawer) {
    els.cartDrawer.hidden = !open;
    els.cartDrawer.style.display = open ? "flex" : "none";
  }
  if (els.cartBackdrop) {
    els.cartBackdrop.hidden = !open;
    els.cartBackdrop.style.display = open ? "block" : "none";
  }
}

els.searchInput?.addEventListener("input", (e) => {
  state.search = e.target.value;
  renderCatalog();
});

els.sortSelect?.addEventListener("change", (e) => {
  state.sort = e.target.value;
  renderCatalog();
});

els.categoryChips?.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-category]");
  if (!btn) return;
  state.category = btn.dataset.category;
  renderChips();
  renderCatalog();
});

document.addEventListener("click", (e) => {
  if (e.target.closest("#openCartBtn")) return toggleDrawer(true);
  if (e.target.closest("#closeCartBtn") || e.target.id === "cartBackdrop") return toggleDrawer(false);

  const actionBtn = e.target.closest("[data-action][data-id]");
  if (!actionBtn || actionBtn.disabled) return;
  updateQty(actionBtn.dataset.id, actionBtn.dataset.action === "inc" ? 1 : -1);
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") toggleDrawer(false);
});

if (els.customerName) {
  els.customerName.value = state.customerName;
  els.customerName.addEventListener("input", (e) => {
    state.customerName = e.target.value;
    saveState();
  });
}

if (els.deliveryNote) {
  els.deliveryNote.value = state.deliveryNote;
  els.deliveryNote.addEventListener("input", (e) => {
    state.deliveryNote = e.target.value;
    saveState();
  });
}

els.sendWhatsappBtn?.addEventListener("click", () => {
  const { text, totalQty } = buildOrderSummary();
  if (!totalQty) return;
  window.open(
    `https://wa.me/${STORE_CONFIG.whatsapp}?text=${encodeURIComponent(text)}`,
    "_blank",
    "noopener,noreferrer"
  );
});

els.copyOrderBtn?.addEventListener("click", async () => {
  const { text, totalQty } = buildOrderSummary();
  if (!totalQty) return;
  await navigator.clipboard.writeText(text);
  els.copyOrderBtn.textContent = "¡Copiado!";
  setTimeout(() => {
    els.copyOrderBtn.textContent = "Copiar resumen del pedido";
  }, 1500);
});

initHeaderInfo();
toggleDrawer(false);
pruneInvalidCartItems();
renderChips();
renderCatalog();
renderCart();
subscribeToFirestoreProducts();