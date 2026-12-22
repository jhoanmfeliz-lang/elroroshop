import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  writeBatch
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const STORE_CONFIG = {
  currency: "RD$",
  adminUser: "roroshop",
  adminPass: "Licette07"
};

const SESSION_KEY = "el_roro_admin_auth_v1";
const COLLECTION_NAME = "products";

const firebaseConfig = window.__FIREBASE_CONFIG__ || {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
};

const hasFirebaseConfig = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
const app = hasFirebaseConfig ? initializeApp(firebaseConfig) : null;
const db = app ? getFirestore(app) : null;
const productsCol = db ? collection(db, COLLECTION_NAME) : null;

let products = [];
let unsubscribeProducts = null;
let currentImageData = "";

const authSection = document.getElementById("adminAuthSection");
const panelContent = document.getElementById("adminPanelContent");
const loginForm = document.getElementById("adminLoginForm");
const userInput = document.getElementById("adminUserInput");
const passInput = document.getElementById("adminPassInput");
const authError = document.getElementById("adminAuthError");
const lockBtn = document.getElementById("lockAdminBtn");

const productForm = document.getElementById("productForm");
const formTitle = document.getElementById("adminFormTitle");
const editIdInput = document.getElementById("editProductId");
const cancelEditBtn = document.getElementById("cancelEditBtn");
const listEl = document.getElementById("adminProductList");
const countLabel = document.getElementById("adminCountLabel");
const imageFileInput = document.getElementById("prodImageFile");
const imageUrlInput = document.getElementById("prodImageUrl");
const previewBox = document.getElementById("imagePreviewBox");
const previewImg = document.getElementById("imagePreviewImg");
const clearImageBtn = document.getElementById("clearImageBtn");
const exportCodeBtn = document.getElementById("exportCodeBtn");
const resetCatalogBtn = document.getElementById("resetCatalogBtn");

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

function setPreview(src) {
  currentImageData = src || "";
  if (currentImageData) {
    previewImg.src = currentImageData;
    previewBox.hidden = false;
  } else {
    previewImg.removeAttribute("src");
    previewBox.hidden = true;
  }
}

function startProductsListener() {
  if (!productsCol) {
    alert("Falta firebaseConfig (apiKey / projectId) en firebase-config.js.");
    return;
  }
  if (unsubscribeProducts) unsubscribeProducts();
  unsubscribeProducts = onSnapshot(
    productsCol,
    (snap) => {
      products = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      renderAdminList();
    },
    (err) => {
      console.error("[Admin] Error leyendo Firestore:", err);
      alert("Error leyendo productos: " + err.message);
    }
  );
}

function stopProductsListener() {
  if (unsubscribeProducts) {
    unsubscribeProducts();
    unsubscribeProducts = null;
  }
}

function setAuthState(isAuthenticated) {
  if (isAuthenticated) {
    sessionStorage.setItem(SESSION_KEY, "1");
    authSection.hidden = true;
    panelContent.hidden = false;
    lockBtn.hidden = false;
    authError.textContent = "";
    startProductsListener();
  } else {
    sessionStorage.removeItem(SESSION_KEY);
    stopProductsListener();
    panelContent.hidden = true;
    authSection.hidden = false;
    lockBtn.hidden = true;
    loginForm?.reset();
  }
}

function resetForm() {
  productForm.reset();
  editIdInput.value = "";
  formTitle.textContent = "Agregar producto al catálogo";
  cancelEditBtn.hidden = true;
  setPreview("");
}

function renderAdminList() {
  countLabel.textContent = `${products.length} productos en catálogo`;
  if (!products.length) {
    listEl.innerHTML = `<p class="product-spec">No hay productos registrados todavía.</p>`;
    return;
  }

  listEl.innerHTML = products
    .map((p) => {
      const thumb = p.image || "logo/logo.png";
      const sub = getSubCat(p);
      return `
        <div class="admin-item">
          <div class="admin-item-left">
            <img
              class="admin-item-thumb"
              src="${escapeHtml(thumb)}"
              alt="${escapeHtml(p.name || "Producto")}"
              onerror="this.onerror=null;this.src='logo/logo.png';"
            />
            <div class="admin-item-meta">
              <strong>${escapeHtml(p.name || "Sin nombre")}</strong>
              <span class="product-spec">${escapeHtml(p.brand || "")} · ${escapeHtml(p.category || "")}${sub ? ` · ${escapeHtml(sub)}` : ""} · Stock: ${Number(p.stock ?? 0)}</span>
              <span class="product-price">${formatMoney(p.price)}</span>
            </div>
          </div>
          <div class="admin-item-btns">
            <button class="secondary-btn small-btn" type="button" data-edit="${escapeHtml(p.id)}">Editar</button>
            <button class="danger-btn small-btn" type="button" data-delete="${escapeHtml(p.id)}">Eliminar</button>
          </div>
        </div>
      `;
    })
    .join("");
}

loginForm?.addEventListener("submit", (e) => {
  e.preventDefault();
  const u = (userInput.value || "").trim();
  const p = passInput.value || "";
  if (u === STORE_CONFIG.adminUser && p === STORE_CONFIG.adminPass) {
    setAuthState(true);
  } else {
    authError.textContent = "Usuario o contraseña incorrectos.";
  }
});

lockBtn?.addEventListener("click", () => setAuthState(false));
cancelEditBtn?.addEventListener("click", resetForm);

imageFileInput?.addEventListener("change", () => {
  const file = imageFileInput.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    imageUrlInput.value = "";
    setPreview(String(reader.result || ""));
  };
  reader.readAsDataURL(file);
});

imageUrlInput?.addEventListener("input", () => {
  const url = imageUrlInput.value.trim();
  setPreview(url);
});

clearImageBtn?.addEventListener("click", () => {
  imageFileInput.value = "";
  imageUrlInput.value = "";
  setPreview("");
});

productForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!productsCol) {
    alert("No se puede guardar: falta firebaseConfig en firebase-config.js.");
    return;
  }

  const id = editIdInput.value || `p_${Date.now()}`;
  const subVal = document.getElementById("prodSubSection").value.trim();
  const existing = products.find((item) => item.id === id);

  const payload = {
    id,
    name: document.getElementById("prodName").value.trim(),
    brand: document.getElementById("prodBrand").value.trim(),
    category: document.getElementById("prodCategory").value,
    subCategory: subVal,
    subSection: subVal,
    spec: document.getElementById("prodSpec").value.trim(),
    price: Number(document.getElementById("prodPrice").value) || 0,
    stock: Number(document.getElementById("prodStock").value) || 0,
    badge: document.getElementById("prodBadge").value.trim() || "Bajo pedido",
    image: currentImageData || imageUrlInput.value.trim() || "logo/logo.png",
    atTop: Boolean(document.getElementById("prodAtTop").checked),
    order: existing?.order ?? -1,
    updatedAt: Date.now()
  };

  try {
    await setDoc(doc(productsCol, id), payload, { merge: true });
    resetForm();
    alert("Producto guardado.");
  } catch (err) {
    console.error("[Admin] Error guardando:", err);
    alert("No se pudo guardar: " + err.message);
  }
});

listEl?.addEventListener("click", async (e) => {
  const target = e.target;
  if (!(target instanceof HTMLElement)) return;

  const editId = target.dataset.edit;
  if (editId) {
    const prod = products.find((item) => item.id === editId);
    if (!prod) return;
    editIdInput.value = prod.id;
    document.getElementById("prodName").value = prod.name || "";
    document.getElementById("prodBrand").value = prod.brand || "";
    document.getElementById("prodCategory").value = prod.category || "Accesorios";
    document.getElementById("prodSubSection").value = getSubCat(prod);
    document.getElementById("prodSpec").value = prod.spec || "";
    document.getElementById("prodPrice").value = prod.price ?? 0;
    document.getElementById("prodStock").value = prod.stock ?? 0;
    document.getElementById("prodBadge").value = prod.badge || "Bajo pedido";
    document.getElementById("prodImageUrl").value = prod.image?.startsWith("data:") ? "" : (prod.image || "");
    document.getElementById("prodAtTop").checked = Boolean(prod.atTop);
    setPreview(prod.image || "");
    formTitle.textContent = "Editar producto";
    cancelEditBtn.hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }

  const deleteId = target.dataset.delete;
  if (deleteId && confirm("¿Eliminar este producto del catálogo?")) {
    try {
      await deleteDoc(doc(productsCol, deleteId));
    } catch (err) {
      console.error("[Admin] Error eliminando:", err);
      alert("No se pudo eliminar: " + err.message);
    }
  }
});

exportCodeBtn?.addEventListener("click", async () => {
  const serialized = `const PRODUCTS = ${JSON.stringify(products, null, 2)};`;
  await navigator.clipboard?.writeText(serialized);
  alert("Arreglo PRODUCTS copiado al portapapeles.");
});

resetCatalogBtn?.addEventListener("click", async () => {
  if (!productsCol) return;
  if (!confirm("¿Vaciar todos los productos de Firestore?")) return;
  const batch = writeBatch(db);
  products.forEach((p) => batch.delete(doc(productsCol, p.id)));
  await batch.commit();
  resetForm();
});

setAuthState(sessionStorage.getItem(SESSION_KEY) === "1");