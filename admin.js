import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  getDocs
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const STORE_CONFIG = {
  currency: "RD$",
  adminPin: "roro2026"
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

const DEFAULT_PRODUCTS = [
  { id: "p0", name: "Cuatro Libras", brand: "El Roro Shop", category: "Accesorios", subCategory: "Otros", spec: "Presentación 4 lb", price: 0, stock: 5, badge: "Bajo pedido", image: "", order: 0 },
  { id: "p1", name: "212 VIP Women", brand: "Carolina Herrera", category: "Perfumes", subCategory: "", spec: "EDT · 100ml", price: 5200, stock: 3, badge: "Bajo pedido", image: "", order: 1 },
  { id: "p2", name: "9 AM Coral Pour Femme", brand: "Afnan", category: "Perfumes", subCategory: "", spec: "EDP · 100ml", price: 2800, stock: 4, badge: "Bajo pedido", image: "", order: 2 },
  { id: "p3", name: "9 AM Dive EDP", brand: "Afnan", category: "Perfumes", subCategory: "", spec: "EDP · 100ml", price: 2800, stock: 2, badge: "Bajo pedido", image: "", order: 3 },
  { id: "p4", name: "Acqua Di Giò EDP", brand: "Emporio Armani", category: "Perfumes", subCategory: "", spec: "EDP · 100ml", price: 6300, stock: 2, badge: "Bajo pedido", image: "", order: 4 },
  { id: "a1", name: "AirPods Pro 2da Generación", brand: "Apple", category: "Accesorios", subCategory: "Auriculares", spec: "Auriculares inalámbricos", price: 6000, stock: 3, badge: "Bajo pedido", image: "", order: 5 },
  { id: "a2", name: "Cable USB-C a Lightning", brand: "Apple", category: "Accesorios", subCategory: "Cables", spec: "Carga rápida · 1m", price: 0, stock: 10, badge: "Bajo pedido", image: "", order: 6 },
  { id: "a3", name: "iPhone / Smartphone", brand: "Apple", category: "Accesorios", subCategory: "Teléfonos", spec: "Consultar modelo y capacidad", price: 0, stock: 1, badge: "Bajo pedido", image: "", order: 7 },
  { id: "a4", name: "Smartwatch Deportivo", brand: "Genérico / Smart", category: "Accesorios", subCategory: "Relojes", spec: "Pantalla táctil · Correa intercambiable", price: 0, stock: 4, badge: "Bajo pedido", image: "", order: 8 }
];

const SESSION_KEY = "el_roro_admin_auth";

let PRODUCTS = [];
let currentFormImage = "";
let seededOnce = false;

const els = {
  authGate: document.getElementById("adminAuthGate"),
  pinForm: document.getElementById("adminPinForm"),
  pinInput: document.getElementById("adminPinInput"),
  lockBtn: document.getElementById("lockAdminBtn"),
  panelContent: document.getElementById("adminPanelContent"),
  formTitle: document.getElementById("adminFormTitle"),
  productForm: document.getElementById("productForm"),
  editId: document.getElementById("editProductId"),
  name: document.getElementById("prodName"),
  brand: document.getElementById("prodBrand"),
  category: document.getElementById("prodCategory"),
  subCategory: document.getElementById("prodSubSection"),
  spec: document.getElementById("prodSpec"),
  price: document.getElementById("prodPrice"),
  stock: document.getElementById("prodStock"),
  badge: document.getElementById("prodBadge"),
  imageFile: document.getElementById("prodImageFile"),
  imageUrl: document.getElementById("prodImageUrl"),
  previewBox: document.getElementById("imagePreviewBox"),
  previewImg: document.getElementById("imagePreviewImg"),
  clearImageBtn: document.getElementById("clearImageBtn"),
  atTop: document.getElementById("prodAtTop"),
  saveBtn: document.getElementById("saveProductBtn"),
  cancelBtn: document.getElementById("cancelEditBtn"),
  countLabel: document.getElementById("adminCountLabel"),
  listEl: document.getElementById("adminProductList"),
  exportBtn: document.getElementById("exportCodeBtn"),
  resetBtn: document.getElementById("resetCatalogBtn")
};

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

function setAuthState(unlocked) {
  sessionStorage.setItem(SESSION_KEY, unlocked ? "1" : "0");
  els.authGate.hidden = unlocked;
  els.panelContent.hidden = !unlocked;
  els.lockBtn.hidden = !unlocked;
  if (unlocked) subscribeToFirestore();
}

async function seedDefaultProductsIfEmpty() {
  if (seededOnce) return;
  seededOnce = true;
  const snap = await getDocs(productsCol);
  if (snap.empty) {
    for (let i = 0; i < DEFAULT_PRODUCTS.length; i++) {
      const item = normalizeProduct(DEFAULT_PRODUCTS[i], i);
      await setDoc(doc(db, "products", item.id), item);
    }
  }
}

function subscribeToFirestore() {
  seedDefaultProductsIfEmpty().catch((err) => console.warn(err));
  onSnapshot(productsCol, (snapshot) => {
    const items = snapshot.docs.map((d, idx) =>
      normalizeProduct({ id: d.id, order: idx, ...d.data() }, idx)
    );
    items.sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
    PRODUCTS = items;
    renderAdminList();
  });
}

function updateImagePreview(src) {
  currentFormImage = src || "";
  if (currentFormImage) {
    els.previewImg.src = currentFormImage;
    els.previewBox.hidden = false;
  } else {
    els.previewImg.src = "";
    els.previewBox.hidden = true;
  }
}

function compressImageFile(file, maxSize = 550, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > height && width > maxSize) {
          height = Math.round((height * maxSize) / width);
          width = maxSize;
        } else if (height >= width && height > maxSize) {
          width = Math.round((width * maxSize) / height);
          height = maxSize;
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        canvas.getContext("2d").drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function resetForm() {
  els.editId.value = "";
  els.formTitle.textContent = "Agregar producto al catálogo";
  els.saveBtn.textContent = "Guardar producto";
  els.cancelBtn.hidden = true;
  els.productForm.reset();
  els.category.value = "Accesorios";
  els.stock.value = "1";
  els.badge.value = "Bajo pedido";
  els.atTop.checked = true;
  updateImagePreview("");
}

function renderAdminList() {
  els.countLabel.textContent = `${PRODUCTS.length} productos en catálogo`;
  els.listEl.innerHTML = PRODUCTS.map(
    (p) => `
      <div class="admin-item">
        <div class="admin-item-left">
          ${p.image ? `<img class="admin-item-thumb" src="${p.image}" alt="${p.name}" />` : ""}
          <div class="admin-item-meta">
            <strong>${p.name}</strong>
            <span class="product-spec">${p.category}${p.subCategory ? ` › ${p.subCategory}` : ""} · ${p.brand} · <strong>${formatStockLabel(p.stock)}</strong> — <strong>${formatMoney(p.price)}</strong></span>
          </div>
        </div>
        <div class="admin-item-btns">
          <button class="secondary-btn small-btn" type="button" data-edit="${p.id}">Editar</button>
          <button class="danger-btn small-btn" type="button" data-delete="${p.id}">Eliminar</button>
        </div>
      </div>
    `
  ).join("");
}

els.pinForm.addEventListener("submit", (e) => {
  e.preventDefault();
  if (els.pinInput.value.trim() !== STORE_CONFIG.adminPin) {
    alert("Clave incorrecta.");
    return;
  }
  els.pinInput.value = "";
  setAuthState(true);
});

els.lockBtn.addEventListener("click", () => setAuthState(false));

els.imageFile.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const compressed = await compressImageFile(file);
    els.imageUrl.value = "";
    updateImagePreview(compressed);
  } catch {
    alert("No se pudo cargar esa imagen.");
  }
});

els.imageUrl.addEventListener("input", (e) => {
  const val = e.target.value.trim();
  if (val) {
    els.imageFile.value = "";
    updateImagePreview(val);
  } else if (!currentFormImage.startsWith("data:image/")) {
    updateImagePreview("");
  }
});

els.clearImageBtn.addEventListener("click", () => {
  els.imageFile.value = "";
  els.imageUrl.value = "";
  updateImagePreview("");
});

els.cancelBtn.addEventListener("click", resetForm);

document.addEventListener("click", async (e) => {
  const editBtn = e.target.closest("[data-edit]");
  if (editBtn) {
    const prod = PRODUCTS.find((item) => item.id === editBtn.dataset.edit);
    if (!prod) return;
    els.editId.value = prod.id;
    els.name.value = prod.name;
    els.brand.value = prod.brand;
    els.category.value = prod.category;
    els.subCategory.value = prod.subCategory || "";
    els.spec.value = prod.spec;
    els.price.value = prod.price;
    els.stock.value = prod.stock ?? 0;
    els.badge.value = prod.badge || "Bajo pedido";
    els.imageFile.value = "";
    const imgSrc = prod.image || "";
    els.imageUrl.value = imgSrc.startsWith("data:image/") ? "" : imgSrc;
    updateImagePreview(imgSrc);
    els.atTop.checked = PRODUCTS[0]?.id === prod.id;
    els.formTitle.textContent = `Editando: ${prod.name}`;
    els.saveBtn.textContent = "Actualizar producto";
    els.cancelBtn.hidden = false;
    return;
  }

  const delBtn = e.target.closest("[data-delete]");
  if (delBtn) {
    try {
      await deleteDoc(doc(db, "products", delBtn.dataset.delete));
    } catch (err) {
      alert("No se pudo eliminar: " + err.message);
    }
  }
});

els.productForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const editingId = els.editId.value.trim();
  const categoryVal = els.category.value === "Perfumes" ? "Perfumes" : "Accesorios";
  const subVal = categoryVal === "Accesorios" ? (els.subCategory.value.trim() || "Otros") : "";
  const minOrder = PRODUCTS.reduce((m, p) => Math.min(m, p.order ?? 0), 0);
  const maxOrder = PRODUCTS.reduce((m, p) => Math.max(m, p.order ?? 0), 0);
  const id = editingId || `p_${Date.now()}`;

  const itemData = normalizeProduct(
    {
      id,
      name: els.name.value.trim(),
      brand: els.brand.value.trim(),
      category: categoryVal,
      subCategory: subVal,
      spec: els.spec.value.trim(),
      price: els.price.value,
      stock: els.stock.value,
      badge: els.badge.value.trim() || "Bajo pedido",
      image: els.imageUrl.value.trim() || currentFormImage || "",
      order: els.atTop.checked ? minOrder - 1 : maxOrder + 1
    },
    0
  );

  try {
    await setDoc(doc(db, "products", id), itemData);
    resetForm();
  } catch (err) {
    alert("No se pudo guardar en Firestore: " + err.message);
  }
});

els.exportBtn.addEventListener("click", async () => {
  await navigator.clipboard.writeText(`const DEFAULT_PRODUCTS = ${JSON.stringify(PRODUCTS, null, 2)};`);
  els.exportBtn.textContent = "¡DEFAULT_PRODUCTS copiado!";
  setTimeout(() => {
    els.exportBtn.textContent = "Copiar arreglo PRODUCTS";
  }, 1500);
});

els.resetBtn.addEventListener("click", async () => {
  if (!confirm("¿Restaurar los productos originales en Firestore?")) return;
  try {
    const currentSnap = await getDocs(productsCol);
    for (const d of currentSnap.docs) await deleteDoc(doc(db, "products", d.id));
    for (let i = 0; i < DEFAULT_PRODUCTS.length; i++) {
      const item = normalizeProduct(DEFAULT_PRODUCTS[i], i);
      await setDoc(doc(db, "products", item.id), item);
    }
    resetForm();
  } catch (err) {
    alert("Error al restaurar base: " + err.message);
  }
});

setAuthState(sessionStorage.getItem(SESSION_KEY) === "1");