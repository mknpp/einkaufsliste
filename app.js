const STORAGE_KEY = "shopping_pwa_v1";
const ALLOWED_UNITS = ["Stück", "g", "kg", "Pck"];
const FALLBACK_CATEGORY = "Sonstiges";
const DEFAULT_CATEGORIES = [
  "Obst & Gemüse",
  "Kühlregal",
  "Backwaren",
  "Trockensortiment",
  "Getränke",
  "Drogerie",
  FALLBACK_CATEGORY
];

const defaultState = {
  categories: [...DEFAULT_CATEGORIES],
  items: [],
  notes: {
    list: "",
    cart: ""
  },
  templates: [
    {
      id: crypto.randomUUID(),
      name: "Standard-Basics",
      items: [
        { name: "Milch", quantity: 1, unit: "Pck", category: "Kühlregal" },
        { name: "Brot", quantity: 1, unit: "Stück", category: "Backwaren" },
        { name: "Eier", quantity: 6, unit: "Stück", category: "Kühlregal" },
        { name: "Äpfel", quantity: 500, unit: "g", category: "Obst & Gemüse" }
      ]
    }
  ]
};

let state = loadState();
let selectedFilter = "ALLE";

// DOM
const viewList = document.getElementById("viewList");
const viewCart = document.getElementById("viewCart");
const viewTemplates = document.getElementById("viewTemplates");
const viewCategories = document.getElementById("viewCategories");

const addItemForm = document.getElementById("addItemForm");
const itemInput = document.getElementById("itemInput");
const quantityInput = document.getElementById("quantityInput");
const unitSelect = document.getElementById("unitSelect");
const categorySelect = document.getElementById("categorySelect");
const filterCategory = document.getElementById("filterCategory");

const activeListContainer = document.getElementById("activeListContainer");
const activeEmptyEl = document.getElementById("activeEmpty");
const checkedListContainer = document.getElementById("checkedListContainer");
const checkedEmptyEl = document.getElementById("checkedEmpty");
const cartCountEl = document.getElementById("cartCount");

const listNoteInput = document.getElementById("listNoteInput");
const cartNoteInput = document.getElementById("cartNoteInput");

const openCartBtn = document.getElementById("openCartBtn");
const backToListBtn = document.getElementById("backToListBtn");
const clearCheckedBtn = document.getElementById("clearCheckedBtn");

const templateNameInput = document.getElementById("templateNameInput");
const saveTemplateBtn = document.getElementById("saveTemplateBtn");
const templateListEl = document.getElementById("templateList");
const templatesEmptyEl = document.getElementById("templatesEmpty");

const addCategoryForm = document.getElementById("addCategoryForm");
const categoryNameInput = document.getElementById("categoryNameInput");
const categoryManageList = document.getElementById("categoryManageList");

const exportBtn = document.getElementById("exportBtn");
const importInput = document.getElementById("importInput");
const tabButtons = document.querySelectorAll(".tab-btn");

function normalizeUnit(unit) {
  return ALLOWED_UNITS.includes(unit) ? unit : "Stück";
}

function normalizeQuantity(value) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : 1;
}

function normalizeCategories(rawCategories) {
  const list = Array.isArray(rawCategories) ? rawCategories : DEFAULT_CATEGORIES;
  const cleaned = [];
  list.forEach((cat) => {
    const name = String(cat ?? "").trim();
    if (name && !cleaned.includes(name)) {
      cleaned.push(name);
    }
  });
  if (!cleaned.includes(FALLBACK_CATEGORY)) {
    cleaned.push(FALLBACK_CATEGORY);
  }
  return cleaned;
}

function normalizeCategory(category, categories = state?.categories ?? DEFAULT_CATEGORIES) {
  const name = String(category ?? "").trim();
  return categories.includes(name) ? name : FALLBACK_CATEGORY;
}

function normalizeTemplateItem(raw, categories) {
  if (typeof raw === "string") {
    return { name: raw, quantity: 1, unit: "Stück", category: FALLBACK_CATEGORY };
  }
  return {
    name: String(raw?.name ?? "").trim(),
    quantity: normalizeQuantity(raw?.quantity),
    unit: normalizeUnit(raw?.unit),
    category: normalizeCategory(raw?.category, categories)
  };
}

function normalizeState(parsed) {
  const categories = normalizeCategories(parsed?.categories);

  const items = Array.isArray(parsed?.items)
    ? parsed.items
        .map((item) => ({
          id: typeof item?.id === "string" ? item.id : crypto.randomUUID(),
          name: String(item?.name ?? "").trim(),
          quantity: normalizeQuantity(item?.quantity),
          unit: normalizeUnit(item?.unit),
          category: normalizeCategory(item?.category, categories),
          checked: Boolean(item?.checked)
        }))
        .filter((item) => item.name.length > 0)
    : [];

  const notes = {
    list: typeof parsed?.notes?.list === "string" ? parsed.notes.list : "",
    cart: typeof parsed?.notes?.cart === "string" ? parsed.notes.cart : ""
  };

  const templates = Array.isArray(parsed?.templates)
    ? parsed.templates.map((tpl) => ({
        id: typeof tpl?.id === "string" ? tpl.id : crypto.randomUUID(),
        name: String(tpl?.name ?? "Vorlage").trim() || "Vorlage",
        items: Array.isArray(tpl?.items)
          ? tpl.items
              .map((entry) => normalizeTemplateItem(entry, categories))
              .filter((i) => i.name.length > 0)
          : []
      }))
    : [];

  return { categories, items, notes, templates };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(defaultState);
    return normalizeState(JSON.parse(raw));
  } catch {
    return structuredClone(defaultState);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function showView(name) {
  viewList.classList.toggle("hidden", name !== "list");
  viewCart.classList.toggle("hidden", name !== "cart");
  viewTemplates.classList.toggle("hidden", name !== "templates");
  viewCategories.classList.toggle("hidden", name !== "categories");

  tabButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === name);
  });
}

function formatQuantity(item) {
  const qty = Number.isInteger(item.quantity)
    ? String(item.quantity)
    : String(item.quantity).replace(".", ",");
  return `${qty} ${item.unit}`;
}

function renderCategorySelects() {
  const previousSelected = categorySelect.value || FALLBACK_CATEGORY;
  categorySelect.innerHTML = "";
  state.categories.forEach((cat) => {
    const opt = document.createElement("option");
    opt.value = cat;
    opt.textContent = cat;
    categorySelect.appendChild(opt);
  });
  categorySelect.value = state.categories.includes(previousSelected)
    ? previousSelected
    : FALLBACK_CATEGORY;

  if (selectedFilter !== "ALLE" && !state.categories.includes(selectedFilter)) {
    selectedFilter = "ALLE";
  }
  filterCategory.innerHTML = "";
  const allOpt = document.createElement("option");
  allOpt.value = "ALLE";
  allOpt.textContent = "Alle Kategorien";
  filterCategory.appendChild(allOpt);
  state.categories.forEach((cat) => {
    const opt = document.createElement("option");
    opt.value = cat;
    opt.textContent = cat;
    filterCategory.appendChild(opt);
  });
  filterCategory.value = selectedFilter;
}

function renderGroupedList(container, items, isChecked) {
  container.innerHTML = "";

  state.categories.forEach((category) => {
    const groupItems = items.filter((item) => normalizeCategory(item.category) === category);
    if (groupItems.length === 0) return;

    const groupDiv = document.createElement("div");
    groupDiv.className = "category-group";

    const heading = document.createElement("div");
    heading.className = "category-heading";
    heading.textContent = category;
    groupDiv.appendChild(heading);

    const ul = document.createElement("ul");
    ul.className = "list";

    groupItems.forEach((item) => {
      const li = document.createElement("li");
      li.className = "item";
      li.innerHTML = `
        <input type="checkbox" ${isChecked ? "checked" : ""} aria-label="${escapeHtml(item.name)} ${isChecked ? "zurücklegen" : "abhaken"}" />
        <div class="item-main">
          <span class="item-name" style="${isChecked ? "text-decoration: line-through; color: #6b7280;" : ""}">${escapeHtml(item.name)}</span>
          <span class="item-qty">${escapeHtml(formatQuantity(item))}</span>
        </div>
        <button class="btn-secondary" type="button" aria-label="Löschen">✕</button>
      `;
      li.querySelector("input").addEventListener("change", () => toggleItem(item.id));
      li.querySelector("button").addEventListener("click", () => deleteItem(item.id));
      ul.appendChild(li);
    });

    groupDiv.appendChild(ul);
    container.appendChild(groupDiv);
  });
}

function renderCategoryManager() {
  categoryManageList.innerHTML = "";
  state.categories.forEach((cat, idx) => {
    const isFallback = cat === FALLBACK_CATEGORY;
    const row = document.createElement("div");
    row.className = "manage-item";
    row.innerHTML = `
      <span class="manage-name">${escapeHtml(cat)}</span>
      <div class="row" style="gap: 4px; flex-wrap: nowrap;">
        <button class="btn-secondary btn-sm" type="button" data-action="up" ${idx === 0 ? "disabled" : ""} aria-label="Nach oben">↑</button>
        <button class="btn-secondary btn-sm" type="button" data-action="down" ${idx === state.categories.length - 1 ? "disabled" : ""} aria-label="Nach unten">↓</button>
        <button class="btn-secondary btn-sm" type="button" data-action="rename" ${isFallback ? "disabled" : ""} aria-label="Umbenennen">✎</button>
        <button class="btn-danger btn-sm" type="button" data-action="delete" ${isFallback ? "disabled" : ""} aria-label="Löschen">✕</button>
      </div>
    `;
    row.querySelector('[data-action="up"]').addEventListener("click", () => moveCategory(idx, -1));
    row.querySelector('[data-action="down"]').addEventListener("click", () => moveCategory(idx, 1));
    row.querySelector('[data-action="rename"]').addEventListener("click", () => renameCategory(cat));
    row.querySelector('[data-action="delete"]').addEventListener("click", () => deleteCategory(cat));
    categoryManageList.appendChild(row);
  });
}

function render() {
  renderCategorySelects();

  const openItemsAll = state.items.filter((i) => !i.checked);
  const openItemsFiltered =
    selectedFilter === "ALLE"
      ? openItemsAll
      : openItemsAll.filter((i) => normalizeCategory(i.category) === selectedFilter);
  const checkedItems = state.items.filter((i) => i.checked);

  cartCountEl.textContent = String(checkedItems.length);

  renderGroupedList(activeListContainer, openItemsFiltered, false);
  activeEmptyEl.classList.toggle("hidden", openItemsFiltered.length > 0);
  activeEmptyEl.textContent =
    openItemsAll.length === 0
      ? "Alles eingekauft 🎉"
      : "Keine offenen Artikel in dieser Kategorie.";

  renderGroupedList(checkedListContainer, checkedItems, true);
  checkedEmptyEl.classList.toggle("hidden", checkedItems.length > 0);

  if (document.activeElement !== listNoteInput) {
    listNoteInput.value = state.notes.list;
  }
  if (document.activeElement !== cartNoteInput) {
    cartNoteInput.value = state.notes.cart;
  }

  // Vorlagen
  templateListEl.innerHTML = "";
  templatesEmptyEl.classList.toggle("hidden", state.templates.length > 0);
  state.templates.forEach((tpl) => {
    const row = document.createElement("div");
    row.className = "manage-item";
    row.innerHTML = `
      <div>
        <strong>${escapeHtml(tpl.name)}</strong>
        <div class="muted">${tpl.items.length} Artikel</div>
      </div>
      <div class="row">
        <button class="btn-primary btn-sm" type="button" data-action="load">Laden</button>
        <button class="btn-danger btn-sm" type="button" data-action="delete">Löschen</button>
      </div>
    `;
    row.querySelector('[data-action="load"]').addEventListener("click", () => loadTemplate(tpl.id));
    row.querySelector('[data-action="delete"]').addEventListener("click", () => deleteTemplate(tpl.id));
    templateListEl.appendChild(row);
  });

  renderCategoryManager();
}

function addItem(name, quantity, unit, category) {
  const clean = name.trim();
  if (!clean) return;
  state.items.push({
    id: crypto.randomUUID(),
    name: clean,
    quantity: normalizeQuantity(quantity),
    unit: normalizeUnit(unit),
    category: normalizeCategory(category),
    checked: false
  });
  saveState();
  render();
}

function toggleItem(id) {
  const target = state.items.find((i) => i.id === id);
  if (!target) return;
  target.checked = !target.checked;
  saveState();
  render();
}

function deleteItem(id) {
  state.items = state.items.filter((i) => i.id !== id);
  saveState();
  render();
}

function loadTemplate(id) {
  const tpl = state.templates.find((t) => t.id === id);
  if (!tpl) return;
  tpl.items.forEach((entry) => {
    const normalized = normalizeTemplateItem(entry, state.categories);
    state.items.push({
      id: crypto.randomUUID(),
      name: normalized.name,
      quantity: normalized.quantity,
      unit: normalized.unit,
      category: normalized.category,
      checked: false
    });
  });
  saveState();
  render();
  showView("list");
}

function deleteTemplate(id) {
  state.templates = state.templates.filter((t) => t.id !== id);
  saveState();
  render();
}

// Kategorien-Aktionen
function addCategory(name) {
  const clean = name.trim();
  if (!clean) return;
  if (state.categories.some((c) => c.toLowerCase() === clean.toLowerCase())) {
    alert("Diese Kategorie gibt es bereits.");
    return;
  }
  const fallbackIdx = state.categories.indexOf(FALLBACK_CATEGORY);
  if (fallbackIdx >= 0) {
    state.categories.splice(fallbackIdx, 0, clean);
  } else {
    state.categories.push(clean);
  }
  saveState();
  render();
}

function moveCategory(index, delta) {
  const targetIndex = index + delta;
  if (targetIndex < 0 || targetIndex >= state.categories.length) return;
  const [moved] = state.categories.splice(index, 1);
  state.categories.splice(targetIndex, 0, moved);
  saveState();
  render();
}

function renameCategory(oldName) {
  if (oldName === FALLBACK_CATEGORY) return;
  const next = prompt("Neuer Name für die Kategorie:", oldName);
  if (next === null) return;
  const clean = next.trim();
  if (!clean || clean === oldName) return;
  if (state.categories.some((c) => c.toLowerCase() === clean.toLowerCase())) {
    alert("Diese Kategorie gibt es bereits.");
    return;
  }
  state.categories = state.categories.map((c) => (c === oldName ? clean : c));
  state.items = state.items.map((item) =>
    item.category === oldName ? { ...item, category: clean } : item
  );
  state.templates = state.templates.map((tpl) => ({
    ...tpl,
    items: tpl.items.map((entry) =>
      entry.category === oldName ? { ...entry, category: clean } : entry
    )
  }));
  if (selectedFilter === oldName) {
    selectedFilter = clean;
  }
  saveState();
  render();
}

function deleteCategory(name) {
  if (name === FALLBACK_CATEGORY) return;
  const ok = confirm(`„${name}“ löschen? Artikel aus dieser Kategorie landen in „${FALLBACK_CATEGORY}“.`);
  if (!ok) return;
  state.categories = state.categories.filter((c) => c !== name);
  state.items = state.items.map((item) =>
    item.category === name ? { ...item, category: FALLBACK_CATEGORY } : item
  );
  state.templates = state.templates.map((tpl) => ({
    ...tpl,
    items: tpl.items.map((entry) =>
      entry.category === name ? { ...entry, category: FALLBACK_CATEGORY } : entry
    )
  }));
  if (selectedFilter === name) {
    selectedFilter = "ALLE";
  }
  saveState();
  render();
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[m]));
}

// Events
addItemForm.addEventListener("submit", (e) => {
  e.preventDefault();
  addItem(itemInput.value, quantityInput.value, unitSelect.value, categorySelect.value);
  itemInput.value = "";
  quantityInput.value = "1";
  unitSelect.value = "Stück";
  itemInput.focus();
});

listNoteInput.addEventListener("input", () => {
  state.notes.list = listNoteInput.value;
  saveState();
});

cartNoteInput.addEventListener("input", () => {
  state.notes.cart = cartNoteInput.value;
  saveState();
});

addCategoryForm.addEventListener("submit", (e) => {
  e.preventDefault();
  addCategory(categoryNameInput.value);
  categoryNameInput.value = "";
  categoryNameInput.focus();
});

filterCategory.addEventListener("change", () => {
  selectedFilter = filterCategory.value;
  render();
});

openCartBtn.addEventListener("click", () => showView("cart"));
backToListBtn.addEventListener("click", () => showView("list"));

clearCheckedBtn.addEventListener("click", () => {
  state.items = state.items.filter((i) => !i.checked);
  saveState();
  render();
});

saveTemplateBtn.addEventListener("click", () => {
  const name = templateNameInput.value.trim();
  if (!name || state.items.length === 0) return;
  state.templates.push({
    id: crypto.randomUUID(),
    name,
    items: state.items.map((i) => ({
      name: i.name,
      quantity: normalizeQuantity(i.quantity),
      unit: normalizeUnit(i.unit),
      category: normalizeCategory(i.category)
    }))
  });
  templateNameInput.value = "";
  saveState();
  render();
});

exportBtn.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "einkaufsliste-backup.json";
  a.click();
  URL.revokeObjectURL(url);
});

importInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed.items) && Array.isArray(parsed.templates)) {
      state = normalizeState(parsed);
      saveState();
      render();
    }
  } finally {
    importInput.value = "";
  }
});

tabButtons.forEach((btn) => {
  btn.addEventListener("click", () => showView(btn.dataset.view));
});

render();