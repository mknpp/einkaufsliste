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
let editingTemplateId = null;
let editTarget = null; // { type: "list", id } oder { type: "template", templateId, index }

// DOM
const viewList = document.getElementById("viewList");
const viewCart = document.getElementById("viewCart");
const viewTemplates = document.getElementById("viewTemplates");
const viewTemplateEditor = document.getElementById("viewTemplateEditor");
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
const createEmptyTemplateBtn = document.getElementById("createEmptyTemplateBtn");
const saveTemplateBtn = document.getElementById("saveTemplateBtn");
const templateListEl = document.getElementById("templateList");
const templatesEmptyEl = document.getElementById("templatesEmpty");

const backToTemplatesBtn = document.getElementById("backToTemplatesBtn");
const loadEditedTemplateBtn = document.getElementById("loadEditedTemplateBtn");
const editTemplateNameInput = document.getElementById("editTemplateNameInput");
const addTemplateItemForm = document.getElementById("addTemplateItemForm");
const tplItemInput = document.getElementById("tplItemInput");
const tplQuantityInput = document.getElementById("tplQuantityInput");
const tplUnitSelect = document.getElementById("tplUnitSelect");
const tplCategorySelect = document.getElementById("tplCategorySelect");
const templateEditorItems = document.getElementById("templateEditorItems");
const templateEditorEmpty = document.getElementById("templateEditorEmpty");

const addCategoryForm = document.getElementById("addCategoryForm");
const categoryNameInput = document.getElementById("categoryNameInput");
const categoryManageList = document.getElementById("categoryManageList");

const editItemModal = document.getElementById("editItemModal");
const editItemForm = document.getElementById("editItemForm");
const editItemName = document.getElementById("editItemName");
const editItemQuantity = document.getElementById("editItemQuantity");
const editItemUnit = document.getElementById("editItemUnit");
const editItemCategory = document.getElementById("editItemCategory");
const cancelEditItemBtn = document.getElementById("cancelEditItemBtn");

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
  viewTemplateEditor.classList.toggle("hidden", name !== "templateEditor");
  viewCategories.classList.toggle("hidden", name !== "categories");

  const activeTab = name === "templateEditor" ? "templates" : name;
  tabButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === activeTab);
  });
}

function formatQuantity(item) {
  const qty = Number.isInteger(item.quantity)
    ? String(item.quantity)
    : String(item.quantity).replace(".", ",");
  return `${qty} ${item.unit}`;
}

function fillCategorySelect(selectEl, preserveValue = true) {
  const previousSelected = preserveValue ? (selectEl.value || FALLBACK_CATEGORY) : FALLBACK_CATEGORY;
  selectEl.innerHTML = "";
  state.categories.forEach((cat) => {
    const opt = document.createElement("option");
    opt.value = cat;
    opt.textContent = cat;
    selectEl.appendChild(opt);
  });
  selectEl.value = state.categories.includes(previousSelected)
    ? previousSelected
    : FALLBACK_CATEGORY;
}

function renderCategorySelects() {
  fillCategorySelect(categorySelect);
  fillCategorySelect(tplCategorySelect);
  fillCategorySelect(editItemCategory);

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
        <div class="item-actions">
          <button class="btn-secondary btn-sm" type="button" data-action="edit" aria-label="Bearbeiten">✎</button>
          <button class="btn-secondary btn-sm" type="button" data-action="delete" aria-label="Löschen">✕</button>
        </div>
      `;
      li.querySelector("input").addEventListener("change", () => toggleItem(item.id));
      li.querySelector('[data-action="edit"]').addEventListener("click", () => openEditListItemModal(item.id));
      li.querySelector('[data-action="delete"]').addEventListener("click", () => deleteItem(item.id));
      ul.appendChild(li);
    });

    groupDiv.appendChild(ul);
    container.appendChild(groupDiv);
  });
}

function renderTemplateEditor() {
  const tpl = state.templates.find((t) => t.id === editingTemplateId);
  if (!tpl) {
    editingTemplateId = null;
    templateEditorItems.innerHTML = "";
    templateEditorEmpty.classList.remove("hidden");
    return;
  }

  if (document.activeElement !== editTemplateNameInput) {
    editTemplateNameInput.value = tpl.name;
  }

  templateEditorItems.innerHTML = "";
  templateEditorEmpty.classList.toggle("hidden", tpl.items.length > 0);

  if (tpl.items.length === 0) return;

  state.categories.forEach((category) => {
    const entries = tpl.items
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => normalizeCategory(item.category) === category);

    if (entries.length === 0) return;

    const groupDiv = document.createElement("div");
    groupDiv.className = "category-group";

    const heading = document.createElement("div");
    heading.className = "category-heading";
    heading.textContent = category;
    groupDiv.appendChild(heading);

    const ul = document.createElement("ul");
    ul.className = "list";

    entries.forEach(({ item, index }) => {
      const li = document.createElement("li");
      li.className = "item";
      li.innerHTML = `
        <div class="item-main">
          <span class="item-name">${escapeHtml(item.name)}</span>
          <span class="item-qty">${escapeHtml(formatQuantity(item))}</span>
        </div>
        <div class="item-actions">
          <button class="btn-secondary btn-sm" type="button" data-action="edit" aria-label="Bearbeiten">✎</button>
          <button class="btn-secondary btn-sm" type="button" data-action="delete" aria-label="Löschen">✕</button>
        </div>
      `;
      li.querySelector('[data-action="edit"]').addEventListener("click", () =>
        openEditTemplateItemModal(tpl.id, index)
      );
      li.querySelector('[data-action="delete"]').addEventListener("click", () =>
        deleteTemplateItem(tpl.id, index)
      );
      ul.appendChild(li);
    });

    groupDiv.appendChild(ul);
    templateEditorItems.appendChild(groupDiv);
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
      <div class="row" style="gap: 6px;">
        <button class="btn-primary btn-sm" type="button" data-action="load">Laden</button>
        <button class="btn-secondary btn-sm" type="button" data-action="edit">Bearbeiten</button>
        <button class="btn-danger btn-sm" type="button" data-action="delete">Löschen</button>
      </div>
    `;
    row.querySelector('[data-action="load"]').addEventListener("click", () => loadTemplate(tpl.id));
    row.querySelector('[data-action="edit"]').addEventListener("click", () => openTemplateEditor(tpl.id));
    row.querySelector('[data-action="delete"]').addEventListener("click", () => deleteTemplate(tpl.id));
    templateListEl.appendChild(row);
  });

  renderTemplateEditor();
  renderCategoryManager();
}

// Artikel-Modal öffnen / schließen
function openEditListItemModal(id) {
  const item = state.items.find((i) => i.id === id);
  if (!item) return;
  editTarget = { type: "list", id };
  fillCategorySelect(editItemCategory, false);
  editItemName.value = item.name;
  editItemQuantity.value = item.quantity;
  editItemUnit.value = normalizeUnit(item.unit);
  editItemCategory.value = normalizeCategory(item.category);
  editItemModal.classList.remove("hidden");
  editItemName.focus();
}

function openEditTemplateItemModal(templateId, index) {
  const tpl = state.templates.find((t) => t.id === templateId);
  const item = tpl?.items[index];
  if (!item) return;
  editTarget = { type: "template", templateId, index };
  fillCategorySelect(editItemCategory, false);
  editItemName.value = item.name;
  editItemQuantity.value = item.quantity;
  editItemUnit.value = normalizeUnit(item.unit);
  editItemCategory.value = normalizeCategory(item.category);
  editItemModal.classList.remove("hidden");
  editItemName.focus();
}

function closeEditModal() {
  editTarget = null;
  editItemModal.classList.add("hidden");
}

// Listen-Aktionen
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

// Vorlagen-Aktionen
function openTemplateEditor(id) {
  editingTemplateId = id;
  renderTemplateEditor();
  showView("templateEditor");
}

function addTemplateItem(templateId, name, quantity, unit, category) {
  const tpl = state.templates.find((t) => t.id === templateId);
  const clean = name.trim();
  if (!tpl || !clean) return;
  tpl.items.push({
    name: clean,
    quantity: normalizeQuantity(quantity),
    unit: normalizeUnit(unit),
    category: normalizeCategory(category)
  });
  saveState();
  render();
}

function deleteTemplateItem(templateId, index) {
  const tpl = state.templates.find((t) => t.id === templateId);
  if (!tpl) return;
  tpl.items.splice(index, 1);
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
  if (editingTemplateId === id) {
    editingTemplateId = null;
  }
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
  return String(str).replace(/[&<>"']/g, (m) => ({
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

editItemForm.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!editTarget) return;

  const cleanName = editItemName.value.trim();
  if (!cleanName) return;

  const updated = {
    name: cleanName,
    quantity: normalizeQuantity(editItemQuantity.value),
    unit: normalizeUnit(editItemUnit.value),
    category: normalizeCategory(editItemCategory.value)
  };

  if (editTarget.type === "list") {
    const target = state.items.find((i) => i.id === editTarget.id);
    if (target) {
      Object.assign(target, updated);
    }
  } else if (editTarget.type === "template") {
    const tpl = state.templates.find((t) => t.id === editTarget.templateId);
    if (tpl && tpl.items[editTarget.index]) {
      tpl.items[editTarget.index] = updated;
    }
  }

  saveState();
  closeEditModal();
  render();
});

cancelEditItemBtn.addEventListener("click", closeEditModal);
editItemModal.addEventListener("click", (e) => {
  if (e.target === editItemModal) closeEditModal();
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

createEmptyTemplateBtn.addEventListener("click", () => {
  const name = templateNameInput.value.trim();
  if (!name) {
    templateNameInput.focus();
    return;
  }
  const newTemplate = {
    id: crypto.randomUUID(),
    name,
    items: []
  };
  state.templates.push(newTemplate);
  templateNameInput.value = "";
  saveState();
  render();
  openTemplateEditor(newTemplate.id);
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

backToTemplatesBtn.addEventListener("click", () => {
  editingTemplateId = null;
  render();
  showView("templates");
});

loadEditedTemplateBtn.addEventListener("click", () => {
  if (editingTemplateId) {
    loadTemplate(editingTemplateId);
  }
});

editTemplateNameInput.addEventListener("input", () => {
  const tpl = state.templates.find((t) => t.id === editingTemplateId);
  if (!tpl) return;
  tpl.name = editTemplateNameInput.value.trim() || "Vorlage";
  saveState();
});

addTemplateItemForm.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!editingTemplateId) return;
  addTemplateItem(
    editingTemplateId,
    tplItemInput.value,
    tplQuantityInput.value,
    tplUnitSelect.value,
    tplCategorySelect.value
  );
  tplItemInput.value = "";
  tplQuantityInput.value = "1";
  tplUnitSelect.value = "Stück";
  tplItemInput.focus();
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