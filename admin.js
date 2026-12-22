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
const CUSTOM_PASS_KEY = "el_roro_admin_pass_v1";
const COLLECTION_NAME = "products";

const firebaseConfig = window.__FIREBASE_CONFIG__ || {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const productsCol = collection(db, COLLECTION_NAME);

let products = [];
let unsubscribeProducts = null;
let currentImageData = "";

const authSection = document.getElementById("adminAuthSection");
const panelContent = document.getElementById("adminPanelContent");
const loginForm = document.getElementById("adminLoginForm");
const userInput = document.getElementById("adminUserInput");
const passInput = document.getElementById("adminPassInput");
const authError = document.getElementById("adminAuthError");
const openPassBtn = document.getElementById("openPasswordModalBtn");
const lockBtn = document.getElementById("lockAdminBtn");

const passModal = document.getElementById("passwordModal");
const passBackdrop = document.getElementById("passwordModalBackdrop");
const closePassModalBtn = document.getElementById("closePasswordModalBtn");
const changePassForm = document.getElementById("changePasswordForm");
const currentPassInput = document.getElementById("currentPassInput");
const newPassInput = document.getElementById("newPassInput");
const confirmPassInput = document.getElementById("confirmPassInput");
const changePassError = document.getElementById("changePassError");
const resetCustomPassBtn = document.getElementById("resetCustomPassBtn");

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

function getActiveAdminPass() {
  return localStorage.getItem(CUSTOM_PASS_KEY) || STORE_CONFIG.adminPass;
}

function setPasswordModal(open) {
  passModal.hidden = !open;
  passBackdrop.hidden = !open;
  changePassError.textContent = "";
  if (open) changePassForm.reset();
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
  if (unsubscribeProducts) unsubscribeProducts();
  unsubscribeProducts = onSnapshot(productsCol, (snap) => {
    products = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderAdminList();
  });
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
    openPassBtn.hidden = false;
    lockBtn.hidden = false;
    authError.textContent = "";
    startProductsListener();
  } else {
    sessionStorage.removeItem(SESSION_KEY);
    setPasswordModal(false);
    stopProductsListener();
    panelContent.hidden = true;
    authSection.hidden = false;
    openPassBtn.hidden = true;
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
              <span class="product-spec">${escapeHtml(p.brand || "")} · ${escapeHtml(p.category || "")} · Stock: ${Number(p.stock ?? 0)}</span>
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
  if (u === STORE_CONFIG.adminUser && p === getActiveAdminPass()) {
    setAuthState(true);
  } else {
    authError.textContent = "Usuario o contraseña incorrectos.";
  }
});

openPassBtn?.addEventListener("click", () => setPasswordModal(true));
closePassModalBtn?.addEventListener("click", () => setPasswordModal(false));
passBackdrop?.addEventListener("click", () => setPasswordModal(false));

changePassForm?.addEventListener("submit", (e) => {
  e.preventDefault();
  const currentVal = currentPassInput.value;
  const nextVal = newPassInput.value;
  const confirmVal = confirmPassInput.value;

  if (currentVal !== getActiveAdminPass()) {
    changePassError.textContent = "La contraseña actual no coincide.";
    return;
  }
  if (nextVal !== confirmVal) {
    changePassError.textContent = "La confirmación no coincide.";
    return;
  }

  localStorage.setItem(CUSTOM_PASS_KEY, nextVal);
  setPasswordModal(false);
  alert("Contraseña actualizada en este navegador.");
});

resetCustomPassBtn?.addEventListener("click", () => {
  localStorage.removeItem(CUSTOM_PASS_KEY);
  setPasswordModal(false);
  alert("Se restauró la contraseña base del código.");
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
  const id = editIdInput.value || `prod_${Date.now()}`;
  const payload = {
    name: document.getElementById("prodName").value.trim(),
    brand: document.getElementById("prodBrand").value.trim(),
    category: document.getElementById("prodCategory").value,
    subSection: document.getElementById("prodSubSection").value.trim(),
    spec: document.getElementById("prodSpec").value.trim(),
    price: Number(document.getElementById("prodPrice").value) || 0,
    stock: Number(document.getElementById("prodStock").value) || 0,
    badge: document.getElementById("prodBadge").value.trim() || "Bajo pedido",
    image: currentImageData || imageUrlInput.value.trim() || "logo/logo.png",
    atTop: Boolean(document.getElementById("prodAtTop").checked),
    updatedAt: Date.now()
  };

  await setDoc(doc(productsCol, id), payload, { merge: true });
  resetForm();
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
    document.getElementById("prodSubSection").value = prod.subSection || "";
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
    await deleteDoc(doc(productsCol, deleteId));
  }
});

exportCodeBtn?.addEventListener("click", async () => {
  const serialized = `const PRODUCTS = ${JSON.stringify(products, null, 2)};`;
  await navigator.clipboard?.writeText(serialized);
  alert("Arreglo PRODUCTS copiado al portapapeles.");
});

resetCatalogBtn?.addEventListener("click", async () => {
  if (!confirm("¿Vaciar todos los productos de Firestore?")) return;
  const batch = writeBatch(db);
  products.forEach((p) => batch.delete(doc(productsCol, p.id)));
  await batch.commit();
  resetForm();
});

setAuthState(sessionStorage.getItem(SESSION_KEY) === "1");