import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  addDoc,
  deleteDoc,
  onSnapshot,
  writeBatch
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const ADMIN_CONFIG = {
  collectionName: "products",
  sessionKey: "el_roro_admin_auth_v1",
  defaultUser: "Roroshop",
  defaultPass: "Licette07"
};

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

const authSection = document.getElementById("adminAuthSection");
const panelContent = document.getElementById("adminPanelContent");
const loginForm = document.getElementById("adminLoginForm");
const userInput = document.getElementById("adminUserInput");
const passInput = document.getElementById("adminPassInput");
const togglePassBtn = document.getElementById("togglePassBtn");
const authError = document.getElementById("adminAuthError");
const lockBtn = document.getElementById("lockAdminBtn");

const formTitle = document.getElementById("adminFormTitle");
const productForm = document.getElementById("productForm");
const editIdInput = document.getElementById("editProductId");
const nameInput = document.getElementById("prodName");
const brandInput = document.getElementById("prodBrand");
const categorySelect = document.getElementById("prodCategory");
const subSectionInput = document.getElementById("prodSubSection");
const specInput = document.getElementById("prodSpec");
const priceInput = document.getElementById("prodPrice");
const stockInput = document.getElementById("prodStock");
const badgeInput = document.getElementById("prodBadge");
const imageFileInput = document.getElementById("prodImageFile");
const imageUrlInput = document.getElementById("prodImageUrl");
const previewBox = document.getElementById("imagePreviewBox");
const previewImg = document.getElementById("imagePreviewImg");
const clearImageBtn = document.getElementById("clearImageBtn");
const atTopInput = document.getElementById("prodAtTop");
const cancelEditBtn = document.getElementById("cancelEditBtn");

const countLabel = document.getElementById("adminCountLabel");
const productListEl = document.getElementById("adminProductList");
const exportCodeBtn = document.getElementById("exportCodeBtn");
const resetCatalogBtn = document.getElementById("resetCatalogBtn");

let products = [];
let currentImageData = "";
let unsubscribeProducts = null;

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

function isAuthenticated() {
  return sessionStorage.getItem(ADMIN_CONFIG.sessionKey) === "1";
}

function setAuthenticated(val) {
  if (val) {
    sessionStorage.setItem(ADMIN_CONFIG.sessionKey, "1");
  } else {
    sessionStorage.removeItem(ADMIN_CONFIG.sessionKey);
  }
  syncAuthUI();
}

function syncAuthUI() {
  const authed = isAuthenticated();
  if (authSection) authSection.hidden = authed;
  if (panelContent) panelContent.hidden = !authed;
  if (lockBtn) lockBtn.hidden = !authed;

  if (authed) {
    startProductsListener();
  } else if (unsubscribeProducts) {
    unsubscribeProducts();
    unsubscribeProducts = null;
  }
}

function setPreview(src) {
  const clean = String(src || "").trim();
  currentImageData = clean;
  if (previewBox && previewImg) {
    if (clean) {
      previewImg.src = clean;
      previewBox.hidden = false;
    } else {
      previewImg.removeAttribute("src");
      previewBox.hidden = true;
    }
  }
}

function resetForm() {
  editIdInput.value = "";
  productForm.reset();
  priceInput.value = "0";
  stockInput.value = "1";
  badgeInput.value = "Bajo pedido";
  formTitle.textContent = "Agregar producto al catálogo";
  cancelEditBtn.hidden = true;
  setPreview("");
}

function compressImageFile(file, maxSize = 800, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("No se pudo leer la imagen"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Imagen inválida"));
      img.onload = () => {
        let { width, height } = img;
        if (width > height && width > maxSize) {
          height = Math.round((height * maxSize) / width);
          width = maxSize;
        } else if (height > maxSize) {
          width = Math.round((width * maxSize) / height);
          height = maxSize;
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

function renderAdminList() {
  if (countLabel) {
    countLabel.textContent = `${products.length} ${products.length === 1 ? "producto" : "productos"} en catálogo`;
  }
  if (!productListEl) return;

  if (!products.length) {
    productListEl.innerHTML = `<p class="product-spec">Aún no hay productos en Firestore.</p>`;
    return;
  }

  const sorted = [...products].sort((a, b) => {
    const topDiff = Number(Boolean(b.atTop)) - Number(Boolean(a.atTop));
    if (topDiff !== 0) return topDiff;
    return (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0);
  });

  productListEl.innerHTML = sorted
    .map((p) => {
      const sub = String(p.subCategory || p.subSection || "").trim();
      const img = p.image || "logo/logo.png";
      return `
        <div class="cart-item" style="margin-bottom:10px;">
          <div style="display:flex;align-items:center;gap:12px;min-width:0;">
            <img
              src="${escapeHtml(img)}"
              alt="${escapeHtml(p.name || "Producto")}"
              style="width:52px;height:52px;object-fit:cover;border-radius:8px;border:1px solid var(--border);"
              onerror="this.onerror=null;this.src='logo/logo.png';"
            />
            <div style="min-width:0;">
              <strong style="display:block;font-size:14px;">
                ${escapeHtml(p.name || "Sin nombre")}
                ${p.atTop ? `<span class="badge-tag" style="margin-left:6px;">TOP</span>` : ""}
              </strong>
              <span class="product-spec">
                ${escapeHtml(p.category || "")}${sub ? ` · ${escapeHtml(sub)}` : ""} · Stock: ${Number(p.stock) || 0} · ${formatMoney(p.price)}
              </span>
            </div>
          </div>
          <div class="actions">
            <button class="secondary-btn" type="button" data-edit="${escapeHtml(p.id)}">Editar</button>
            <button class="secondary-btn" type="button" data-del="${escapeHtml(p.id)}">Borrar</button>
          </div>
        </div>
      `;
    })
    .join("");
}

function startProductsListener() {
  if (!db) {
    alert("Falta configurar window.__FIREBASE_CONFIG__ en firebase-config.js.");
    return;
  }
  if (unsubscribeProducts) unsubscribeProducts();

  unsubscribeProducts = onSnapshot(
    collection(db, ADMIN_CONFIG.collectionName),
    (snap) => {
      products = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      renderAdminList();
    },
    (err) => {
      console.error("[El Roro Shop Admin] Error al leer Firestore:", err);
      alert("Error al leer productos desde Firestore. Revisa la consola (F12).");
    }
  );
}

togglePassBtn?.addEventListener("click", () => {
  if (!passInput) return;
  const isHidden = passInput.type === "password";
  passInput.type = isHidden ? "text" : "password";
  togglePassBtn.textContent = isHidden ? "Ocultar" : "Ver";
});

loginForm?.addEventListener("submit", (e) => {
  e.preventDefault();
  const u = (userInput?.value || "").trim().toLowerCase();
  const p = (passInput?.value || "").trim();
  if (u === ADMIN_CONFIG.defaultUser.toLowerCase() && p === ADMIN_CONFIG.defaultPass) {
    if (authError) authError.textContent = "";
    setAuthenticated(true);
  } else if (authError) {
    authError.textContent = "Usuario o contraseña incorrectos.";
  }
});

lockBtn?.addEventListener("click", () => {
  setAuthenticated(false);
});

imageFileInput?.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const compressed = await compressImageFile(file);
    imageUrlInput.value = "";
    setPreview(compressed);
  } catch (err) {
    console.error(err);
    alert("No se pudo procesar la imagen seleccionada.");
  }
});

imageUrlInput?.addEventListener("input", (e) => {
  const val = e.target.value.trim();
  if (val) {
    imageFileInput.value = "";
    setPreview(val);
  } else if (!imageFileInput.files?.length) {
    setPreview("");
  }
});

clearImageBtn?.addEventListener("click", () => {
  imageFileInput.value = "";
  imageUrlInput.value = "";
  setPreview("");
});

cancelEditBtn?.addEventListener("click", resetForm);

productForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!db) {
    alert("Firebase no está configurado.");
    return;
  }

  const editId = editIdInput.value.trim();
  const existing = products.find((p) => p.id === editId);
  const subVal = subSectionInput.value.trim();
  const imageVal = currentImageData || imageUrlInput.value.trim() || existing?.image || "";

  const payload = {
    name: nameInput.value.trim(),
    brand: brandInput.value.trim() || "El Roro Shop",
    category: categorySelect.value || "Perfumes",
    subCategory: subVal,
    subSection: subVal,
    spec: specInput.value.trim(),
    price: Number(priceInput.value) || 0,
    stock: Math.max(0, Number(stockInput.value) || 0),
    badge: badgeInput.value.trim(),
    image: imageVal,
    atTop: Boolean(atTopInput.checked),
    order: existing?.order ?? products.length,
    updatedAt: Date.now()
  };

  try {
    if (editId) {
      await setDoc(doc(db, ADMIN_CONFIG.collectionName, editId), payload, { merge: true });
    } else {
      await addDoc(collection(db, ADMIN_CONFIG.collectionName), payload);
    }
    resetForm();
  } catch (err) {
    console.error("[El Roro Shop Admin] Error guardando:", err);
    alert("No se pudo guardar el producto en Firestore.");
  }
});

productListEl?.addEventListener("click", async (e) => {
  const btn = e.target.closest("button");
  if (!btn || !db) return;

  const editId = btn.dataset.edit;
  const delId = btn.dataset.del;

  if (editId) {
    const p = products.find((item) => item.id === editId);
    if (!p) return;
    editIdInput.value = p.id;
    nameInput.value = p.name || "";
    brandInput.value = p.brand || "";
    categorySelect.value = p.category || "Perfumes";
    subSectionInput.value = p.subCategory || p.subSection || "";
    specInput.value = p.spec || "";
    priceInput.value = String(Number(p.price) || 0);
    stockInput.value = String(Number(p.stock) ?? 1);
    badgeInput.value = p.badge || "";
    atTopInput.checked = Boolean(p.atTop);
    imageUrlInput.value = /^https?:\/\//i.test(p.image || "") ? p.image : "";
    setPreview(p.image || "");
    formTitle.textContent = "Editar producto";
    cancelEditBtn.hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
  } else if (delId) {
    const ok = confirm("¿Eliminar este producto del catálogo?");
    if (!ok) return;
    try {
      await deleteDoc(doc(db, ADMIN_CONFIG.collectionName, delId));
      if (editIdInput.value === delId) resetForm();
    } catch (err) {
      console.error("[El Roro Shop Admin] Error eliminando:", err);
      alert("No se pudo eliminar el producto.");
    }
  }
});

exportCodeBtn?.addEventListener("click", async () => {
  const clean = products.map(({ id, ...rest }) => rest);
  const code = `const PRODUCTS = ${JSON.stringify(clean, null, 2)};`;
  await navigator.clipboard?.writeText(code);
  alert("Arreglo PRODUCTS copiado al portapapeles.");
});

resetCatalogBtn?.addEventListener("click", async () => {
  if (!db) return;
  const ok = confirm("¿Borrar todos los productos actuales de Firestore?");
  if (!ok) return;
  try {
    const batch = writeBatch(db);
    for (const p of products) {
      batch.delete(doc(db, ADMIN_CONFIG.collectionName, p.id));
    }
    await batch.commit();
    resetForm();
  } catch (err) {
    console.error("[El Roro Shop Admin] Error limpiando:", err);
    alert("No se pudo limpiar el catálogo.");
  }
});

syncAuthUI();