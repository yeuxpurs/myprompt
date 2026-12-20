/* myprompt — no build step, no API keys, no network calls with prompt content. */
(() => {
  "use strict";
  const core = window.MYPROMPT_CORE;
  const formats = window.MYPROMPT_FORMATS;
  const catalog = window.MYPROMPT_PROMPTS;
  const locales = window.MYPROMPT_I18N;
  const store = core.createStore();
  let state = store.load();
  let language = locales[state.language] ? state.language : "ja";
  let route = readRoute();
  let category =
    new URLSearchParams(location.hash.split("?")[1] || "").get("category") ||
    "";
  let tagFilter = "",
    editorTags = [],
    editingTagIndex = null,
    editorCategory = "",
    editorCategoryDisplay = "";
  let query = "",
    sort = "recommended",
    selected = null,
    variables = Object.create(null),
    deleted = null;
  let managing = false, selectedIds = new Set(), duplicateIds = new Set(), duplicateSnapshot = new Map();
  let duplicateMode = "body", pendingDelete = [], pendingDeleteSnapshot = new Map(), editorSnapshot = null;
  let editingClassifications = false, classificationTarget = null;
  // "Organize" keeps reordering, bulk selection and classification editing out of the reading view.
  let organizing = false, tagsExpanded = false, pendingTag = "";
  const featuredCount = 6;
  const textSizes = { small: 14, medium: 16, large: 18, xlarge: 20 };
  const reading = loadReadingPreferences();
  const deleteBackupKey = "myprompt.delete-backup";
  const fieldKeys = ["goal", "context", "constraints", "output", "criteria"];
  let toastTimer,
    generated = "",
    draft = loadDraft(),
    editorId = null;
  let editorMetadata = {},
    sourceFormat = "json",
    drag = null;
  const layoutBackupKey = "myprompt.layout-backup";
  const mobileQuery = window.matchMedia("(max-width: 800px)");
  const categories = [
    "writing",
    "research",
    "work",
    "coding",
    "engineering",
    "creative",
  ];
  const app = document.getElementById("app");
  const dialog = document.getElementById("prompt-dialog");
  const paths = {
    home: '<path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-7h6v7"/>',
    library:
      '<rect x="3" y="3" width="7" height="18" rx="1"/><path d="m14 3 5-1 4 18-5 1zM6 7h1M6 17h1"/>',
    studio:
      '<path d="m4 20 4-1L20 7l-3-3L5 16zM14 7l3 3M4 4v4M2 6h4M18 15v6M15 18h6"/>',
    workflows:
      '<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="15" y="15" width="6" height="6" rx="1"/><path d="M6 9v9h9M9 6h9v9"/>',
    guide: '<path d="M3 4h7l2 2 2-2h7v15h-7l-2 2-2-2H3zM12 6v15"/>',
    star: '<path d="m12 3 2.8 5.8 6.4.9-4.6 4.5 1.1 6.3-5.7-3-5.7 3 1.1-6.3-4.6-4.5 6.4-.9z"/>',
    folder: '<path d="M3 6h7l2 3h9v11H3zM3 6V4h7l2 2h9v3"/>',
    trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
    search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
    copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    writing: '<path d="M5 3h10l4 4v14H5zM14 3v5h5M8 12h8M8 16h5"/>',
    research:
      '<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5M7 10h6M10 7v6"/>',
    work: '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V3h8v4M3 12h18M10 12v3h4v-3"/>',
    coding: '<path d="m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18"/>',
    engineering: '<path d="m12 3 8 4v10l-8 4-8-4V7zM4 7l8 5 8-5M12 12v9"/>',
    creative: '<path d="m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/>',
    grip: '<path d="M8 5h.01M16 5h.01M8 12h.01M16 12h.01M8 19h.01M16 19h.01" stroke-width="3"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    pencil: '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>',
    sliders:
      '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h7M15 18h5"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="13" cy="18" r="2"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    list: '<path d="M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5" stroke-width="2"/>',
    globe:
      '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18"/>',
  };
  function icon(name) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${Object.hasOwn(paths, name) ? paths[name] : paths.writing}</svg>`;
  }
  function escape(value = "") {
    return String(value).replace(
      /[&<>"']/g,
      (char) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[char],
    );
  }
  function t(key, params = {}) {
    let value = locales[language][key] || key;
    for (const [name, replacement] of Object.entries(params))
      value = value.replaceAll(`{${name}}`, String(replacement));
    return value;
  }
  function readRoute() {
    const value = location.hash.slice(1).split("?")[0];
    return [
      "home",
      "library",
      "studio",
      "workflows",
      "guide",
      "favorites",
      "my",
    ].includes(value)
      ? value
      : "home";
  }
  function routeLabel() {
    return t(route === "my" ? "myPrompts" : route);
  }
  function tagKey(label) {
    const identity = core.tagIdentity(label);
    return "tag:" + (tagAliases.get(identity) || identity);
  }
  function catalogItems(current = state) {
    const metadata = new Map((current.layout.catalogMetadata || []).map((row) => [row.id, row]));
    return catalog.map((item) => {
      const localized = item.translations[language], meta = metadata.get(item.id) || {};
      const edits = new Map((meta.tagEdits || []).map((entry) => [entry.key, entry.value]));
      const entries = item.tags.flatMap((original, index) => {
        const key = core.tagIdentity(original);
        if (edits.get(key) === "") return [];
        const label = edits.has(key) ? edits.get(key) : localized.tags[index];
        return [[edits.has(key) ? tagKey(label) : "tag:" + key, label, key]];
      });
      return { ...item, ...localized, builtIn: true,
        category: Object.hasOwn(meta, "category") ? meta.category : item.category,
        tags: [...new Map(entries.map(([key, label]) => [key, label])).values()],
        catalogTagEntries: entries };
    });
  }
  function items(current = state) {
    const overrides = new Set(current.prompts.map((p) => p.id));
    return [
      ...catalogItems(current).filter((item) => !current.hiddenBuiltIns.includes(item.id) && !overrides.has(item.id)),
      ...current.prompts.map((item) => ({ ...item, builtIn: false })),
    ];
  }
  function itemById(id) {
    return items().find((item) => item.id === id);
  }
  function categoryName(value) {
    return categories.includes(value) ? t(value) : value || t("custom");
  }
  function ordered(values, saved = []) {
    const unique = [...new Set(values)];
    return [
      ...saved.filter((v, i) => unique.includes(v) && saved.indexOf(v) === i),
      ...unique.filter((v) => !saved.includes(v)),
    ];
  }
  function categoryOptions() {
    return ordered(
      [
        ...items().map((p) => p.category).filter(Boolean),
        ...state.layout.categoryOrder.filter(Boolean),
      ],
      state.layout.categoryOrder,
    );
  }
  function categorySequence() {
    return ordered(["", ...categoryOptions()], state.layout.categoryOrder);
  }
  const tagAliases = new Map();
  for (const item of catalog)
    for (const translation of Object.values(item.translations)) {
      translation.tags.forEach((label, index) => {
        const identity = core.tagIdentity(label);
        if (!tagAliases.has(identity))
          tagAliases.set(identity, core.tagIdentity(item.tags[index]));
      });
    }
  function promptTagEntries(p) {
    if (p.builtIn && p.catalogTagEntries)
      return [...new Map(p.catalogTagEntries.map(([key, label]) => [key, [key, label]])).values()];
    return [...new Map((p.tags || []).map((tag) => [tagKey(tag), [tagKey(tag), tag]])).values()];
  }
  function subtagOptions(cat = category) {
    const entries = new Map();
    for (const p of items().filter((p) => !cat || p.category === cat)) {
      if (p.section) entries.set(p.section, p.section);
      for (const [key, label] of promptTagEntries(p))
        if (!entries.has(key)) entries.set(key, label);
    }
    const saved =
      state.layout.tagOrder.find((row) => row.category === cat)?.tags || [];
    for (const key of saved)
      if (!key.startsWith("tag:") && !entries.has(key)) entries.set(key, key);
    return ordered([...entries.keys()], saved).map((key) => [
      key,
      entries.get(key),
    ]);
  }
  function tagOptions() {
    return subtagOptions("").filter(([key]) => key.startsWith("tag:"));
  }
  function orderAttrs(kind, key, group = "") {
    return `data-order-kind="${kind}" data-order-key="${escape(key)}" data-order-group="${escape(group)}"`;
  }
  function arranging() {
    return organizing && route !== "home";
  }
  function dragHandle(name, always = false) {
    if (!always && !arranging()) return "";
    return `<button type="button" class="drag-handle" data-drag-handle aria-label="${escape(t("moveItem", { name }))}" title="${escape(t("arrangementHint"))}">${icon("grip")}</button>`;
  }
  function tagChips(tags, clickable = false, prompt) {
    const entries = prompt
      ? promptTagEntries(prompt)
      : (tags || []).map((tag) => [`tag:${core.tagIdentity(tag)}`, tag]);
    return `<div class="prompt-tags">${entries
      .map(([key, tag]) =>
        clickable
          ? `<button class="prompt-tag" data-filter-tag="${escape(key)}" aria-label="${escape(t("filterTag"))}: ${escape(tag)}">#${highlighted(tag)}</button>`
          : `<span class="prompt-tag">#${escape(tag)}</span>`,
      )
      .join("")}</div>`;
  }
  function classificationControls(kind, key) {
    if (!editingClassifications || (kind === "category" && !key)) return "";
    return `<span class="classification-actions"><button class="classification-button" data-classification-action="rename" aria-label="${escape(t("renameClassification"))}" title="${escape(t("renameClassification"))}">${icon("pencil")}</button><button class="classification-button danger" data-classification-action="delete" aria-label="${escape(t("delete"))}" title="${escape(t("delete"))}">${icon("trash")}</button></span>`;
  }
  function mergeCatalogMetadata(existing, incoming) {
    const rows = new Map(existing.map((row) => [row.id, { ...row }]));
    for (const row of incoming) {
      const previous = rows.get(row.id) || {};
      const edits = new Map((previous.tagEdits || []).map((entry) => [entry.key, entry.value]));
      for (const entry of row.tagEdits || []) edits.set(entry.key, entry.value);
      const merged = { ...previous, ...row };
      if (previous.tagEdits || row.tagEdits) merged.tagEdits = [...edits].map(([key, value]) => ({key, value}));
      rows.set(row.id, merged);
    }
    return [...rows.values()];
  }
  function classificationSnapshot() {
    return JSON.stringify({prompts: state.prompts, layout: state.layout, hiddenBuiltIns: state.hiddenBuiltIns, language});
  }
  function matchesClassification(p, target) {
    if (target.kind === "category") return p.category === target.key;
    if (target.group && p.category !== target.group) return false;
    return target.key.startsWith("tag:")
      ? promptTagEntries(p).some(([key]) => key === target.key)
      : p.section === target.key;
  }
  function openClassification(kind, key, group = "", action = "rename") {
    if (!["category", "subtag"].includes(kind) || !key) return;
    const label = kind === "category" ? categoryName(key) : subtagOptions(group).find(([id]) => id === key)?.[1];
    if (label === undefined || (kind === "category" && !categoryOptions().includes(key))) return;
    classificationTarget = {kind, key, group, action, label, snapshot: classificationSnapshot()};
    const scope = group ? t("classificationScopeCategory", {name: categoryName(group)}) : t("classificationScopeAll");
    const count = items().filter((p) => matchesClassification(p, classificationTarget)).length;
    const deleting = action === "delete";
    const hint = deleting
      ? t(kind === "category" ? "classificationDeleteCategory" : "classificationDeleteTag", {name: label, scope})
      : t("classificationEditHint");
    const maximum = kind === "category" ? core.limits.category : key.startsWith("tag:") ? core.limits.tag : core.limits.section;
    openDialog(dialogHeader(t(deleting ? "classificationDeleteTitle" : "classificationEditTitle"), hint) +
      `${deleting ? "" : '<form id="classification-form">'}<div class="dialog-content"><p class="classification-summary">${escape(t("classificationAffected", {count}))}${kind === "subtag" ? `<br>${escape(scope)}` : ""}</p>${deleting ? "" : `<div class="field"><label for="classification-name">${escape(t("classificationName"))}</label><input id="classification-name" value="${escape(label)}" maxlength="${maximum}" required></div>`}<p class="error-text" id="classification-error" role="alert"></p></div><footer class="dialog-actions"><button class="btn" type="button" data-action="close">${escape(t("cancel"))}</button>${deleting ? `<button class="btn danger" data-action="confirm-classification-delete">${escape(t("delete"))}</button>` : `<button class="btn primary" type="submit">${escape(t("save"))}</button>`}</footer>${deleting ? "" : "</form>"}`);
    if (!deleting) document.getElementById("classification-name").focus();
    else dialog.querySelector('[data-action="close"]')?.focus();
  }
  function changeClassification(current, target, name) {
    const next = JSON.parse(JSON.stringify(current));
    const deleting = name === null;
    let value = deleting ? "" : String(name).trim();
    const isTag = target.kind === "subtag" && target.key.startsWith("tag:");
    const maximum = target.kind === "category" ? core.limits.category : isTag ? core.limits.tag : core.limits.section;
    if (!deleting && (!value || value.length > maximum || /[\u0000-\u001f\u007f-\u009f]/.test(value))) throw new Error("name");
    if (!deleting && target.kind === "subtag" && !isTag && value.startsWith("tag:")) throw new Error("reserved section name");
    if (isTag && !deleting) value = core.normalizeTags([value])[0];
    if (target.kind === "category" && !deleting)
      value = categoryOptions().find((key) => categoryName(key) === value) || value;
    const metadata = new Map((next.layout.catalogMetadata || []).map((row) => [row.id, row]));
    const metadataFor = (id) => {
      if (!metadata.has(id)) metadata.set(id, {id});
      return metadata.get(id);
    };
    const now = new Date().toISOString();
    next.prompts = next.prompts.map((p) => {
      if (!matchesClassification(p, target)) return p;
      if (target.kind === "category") return {...p, category: value, updatedAt: now};
      if (!isTag) return {...p, section: value, updatedAt: now};
      const changed = core.normalizeTags(p.tags.flatMap((tag) => tagKey(tag) === target.key || (!deleting && tagKey(tag) === tagKey(value)) ? deleting ? [] : [value] : [tag]));
      const tags = [...new Map(changed.map((tag) => [tagKey(tag), tag])).values()];
      return {...p, tags, updatedAt: now};
    });
    // Catalog metadata changes stay separate from its seven translated bodies.
    for (const p of catalogItems(current)) {
      if (!matchesClassification(p, target)) continue;
      const meta = metadataFor(p.id);
      if (target.kind === "category") meta.category = value;
      else if (isTag) {
        const edits = new Map((meta.tagEdits || []).map((entry) => [entry.key, entry.value]));
        for (const [key, , originalKey] of p.catalogTagEntries)
          if (key === target.key || (!deleting && key === tagKey(value))) edits.set(originalKey, value);
        meta.tagEdits = [...edits].map(([key, value]) => ({key, value}));
      }
    }
    next.layout.catalogMetadata = [...metadata.values()];
    if (target.kind === "category") {
      next.layout.categoryOrder = [...new Set(next.layout.categoryOrder.flatMap((key) => key === target.key ? deleting ? [] : [value] : [key]))];
      if (!deleting && !next.layout.categoryOrder.includes(value)) next.layout.categoryOrder.push(value);
      const rows = new Map();
      for (const row of next.layout.tagOrder) {
        if (deleting && row.category === target.key) continue;
        const key = row.category === target.key ? value : row.category;
        rows.set(key, [...new Set([...(rows.get(key) || []), ...row.tags])]);
      }
      next.layout.tagOrder = [...rows].map(([category, tags]) => ({category, tags}));
    } else {
      const replacement = deleting ? "" : isTag ? tagKey(value) : value;
      const updateKeys = (keys) => [...new Set(keys.flatMap((key) => key === target.key ? deleting ? [] : [replacement] : [key]))];
      next.layout.tagOrder = next.layout.tagOrder.map((row) =>
        !target.group || row.category === target.group ? {...row, tags: updateKeys(row.tags)} : row);
      if (target.group) {
        const stillUsed = items(next).some((p) => matchesClassification(p, {...target, group: ""})) ||
          next.layout.tagOrder.some((row) => row.category && row.tags.includes(target.key));
        if (!stillUsed) next.layout.tagOrder = next.layout.tagOrder.map((row) => row.category === "" ? {...row, tags: updateKeys(row.tags)} : row);
      }
    }
    next.layout = core.normalizeLayout(next.layout);
    return next;
  }
  function saveClassification(name) {
    if (!classificationTarget) return;
    if (classificationSnapshot() !== classificationTarget.snapshot) {
      document.getElementById("classification-error").textContent = t("classificationStale");
      return;
    }
    if (name !== null && String(name).trim() === classificationTarget.label) {
      classificationTarget = null;
      dialog.close();
      return;
    }
    let next;
    try { next = changeClassification(state, classificationTarget, name); }
    catch (_) {
      document.getElementById("classification-error").textContent = t("classificationInvalid");
      return;
    }
    if (!store.save(next)) {
      store.save(state);
      document.getElementById("classification-error").textContent = t("storageError");
      return;
    }
    const old = classificationTarget;
    state = next;
    if (old.kind === "category" && category === old.key) {
      category = name === null ? "" : categoryOptions().find((key) => categoryName(key) === String(name).trim()) || String(name).trim();
    }
    tagFilter = "";
    classificationTarget = null;
    dialog.close();
    render();
    notify(t("classificationChanged"));
  }
  function routeItems() {
    let list = items();
    if (route === "my") list = list.filter((p) => !p.builtIn);
    if (route === "favorites")
      list = list.filter((p) => state.favorites.includes(p.id));
    return list;
  }
  function filterRows() {
    const edit = arranging(),
      base = routeItems(),
      subtags = subtagOptions();
    const count = (cat) =>
      (cat ? base.filter((p) => p.category === cat) : base).length;
    const categoryChips = categorySequence()
      .map((cat) => {
        const name = cat ? categoryName(cat) : t("all");
        return `<span class="sortable-chip ${category === cat ? "active" : ""}" ${orderAttrs("category", cat)}>${dragHandle(name)}<button class="filter" data-category="${escape(cat)}" aria-pressed="${category === cat}">${escape(name)}<span class="chip-count">${count(cat)}</span></button>${classificationControls("category", cat)}</span>`;
      })
      .join("");
    const subtagChips = subtags
      .map(
        ([key, label]) =>
          `<span class="sortable-chip subtag ${tagFilter === key ? "active" : ""}" ${orderAttrs("subtag", key, category)}>${dragHandle(label)}<button class="filter" data-filter-tag="${escape(key)}" aria-pressed="${tagFilter === key}">${key.startsWith("tag:") ? "#" : ""}${escape(label)}</button>${classificationControls("subtag", key)}</span>`,
      )
      .join("");
    // Sub-tags stay on one line until asked for; organizing always shows every drop target.
    const toggle = edit
      ? ""
      : `<button class="subtag-toggle" data-action="toggle-tags" aria-expanded="${tagsExpanded}" aria-controls="subtag-filters" hidden><span>${escape(tagsExpanded ? t("showFewerTags") : t("showAllTags", { count: subtags.length }))}</span>${icon("chevron")}</button>`;
    return `<div class="filter-panel ${edit ? "organizing" : ""}">
      <div class="filters" id="category-filters" role="group" aria-label="${escape(t("categoryLabel"))}">${categoryChips}</div>
      ${subtags.length ? `<div class="subtag-row ${tagsExpanded || edit ? "expanded" : ""}"><span class="subtag-label">${escape(t("subcategories"))}</span><div class="subtag-filters" id="subtag-filters" role="group" aria-label="${escape(t("subcategories"))}"><button class="subtag-all ${!tagFilter ? "active" : ""}" data-filter-tag="" aria-pressed="${!tagFilter}">${escape(t("allSubtags"))}</button>${subtagChips}</div>${toggle}</div>` : ""}</div>`;
  }
  function syncFilters() {
    const categoriesRow = document.getElementById("category-filters");
    const activeCategory = categoriesRow?.querySelector?.(".sortable-chip.active");
    // On narrow screens the category row scrolls sideways; keep the current one in view.
    if (activeCategory && categoriesRow.scrollWidth > categoriesRow.clientWidth)
      categoriesRow.scrollLeft =
        activeCategory.offsetLeft - categoriesRow.offsetLeft - 12;
    const box = document.getElementById("subtag-filters");
    const toggle = box?.parentElement?.querySelector?.(".subtag-toggle");
    if (!box || !toggle) return;
    const chips = [...box.children];
    if (!tagsExpanded) box.scrollTop = 0;
    toggle.hidden = tagsExpanded
      ? chips.length < 2 ||
        chips[chips.length - 1].offsetTop === chips[0].offsetTop
      : box.scrollHeight <= box.clientHeight + 4;
    // Showing the toggle can wrap another chip, so measure after its layout settles.
    const bottom = box.getBoundingClientRect().bottom;
    const active = box.querySelector(".sortable-chip.active");
    if (
      active &&
      !tagsExpanded &&
      active.getBoundingClientRect().bottom > bottom + 1
    ) {
      // Never leave the selected sub-tag folded out of sight.
      tagsExpanded = true;
      renderPage();
      return;
    }
    // Clipped tags must not remain hidden stops in keyboard or screen-reader navigation.
    for (const chip of chips)
      chip.inert = !tagsExpanded && chip.getBoundingClientRect().bottom > bottom + 1;
  }
  function persist() {
    state.language = language;
    const ok = store.save(state);
    if (!ok) notify(t("storageError"));
    updateStorageNotice();
    return ok;
  }
  function updateStorageNotice() {
    const el = document.getElementById("storage-notice");
    if (el) {
      el.hidden = !store.error;
      el.textContent = store.error ? t("storageError") : "";
    }
  }
  function notify(message, undo = false) {
    const toast = document.getElementById("toast");
    toast.innerHTML = `${escape(message)}${undo ? `<button data-action="undo">${escape(t("undo"))}</button>` : ""}`;
    toast.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(
      () => toast.classList.remove("visible"),
      undo ? 12000 : 5000,
    );
  }
  function loadReadingPreferences() {
    // Read the old library's settings once as defaults. Leave its keys intact.
    try {
      const saved = JSON.parse(localStorage.getItem("myprompt.reading") || "null");
      const size = saved?.size ?? localStorage.getItem("fontSizePreference");
      const compact = saved?.list ?? (localStorage.getItem("promptDensity") === "compact");
      return { size: Object.hasOwn(textSizes, size) ? size : "medium", list: compact === true };
    } catch (_) {
      return { size: "medium", list: false };
    }
  }
  function applyReadingPreferences() {
    document.documentElement.setAttribute("data-text-size", reading.size);
    document.getElementById("prompt-grid")?.classList.toggle("list-view", reading.list);
    for (const button of document.querySelectorAll("[data-view]"))
      button.setAttribute("aria-pressed", String((button.dataset.view === "list") === reading.list));
    try {
      localStorage.setItem("myprompt.reading", JSON.stringify(reading));
    } catch (_) {
      notify(t("storageError"));
    }
    syncFilters();
  }
  function textSizeControl() {
    const label = escape(t("textSize"));
    return `<label class="text-size" title="${label}"><span aria-hidden="true">Aa</span>
      <select id="text-size" aria-label="${label}">${Object.entries(textSizes)
        .map(([key, px]) => `<option value="${key}" ${reading.size === key ? "selected" : ""}>${px}</option>`)
        .join("")}</select></label>`;
  }
  function viewControl() {
    return `<div class="view-control">${["grid", "list"].map((view) => {
      const label = escape(t(view + "View"));
      return `<button data-view="${view}" title="${label}" aria-label="${label}" aria-controls="prompt-grid" aria-pressed="${(view === "list") === reading.list}">${icon(view)}</button>`;
    }).join("")}</div>`;
  }
  function navLink(id, glyph, key, count) {
    return `<a class="nav-link ${route === id ? "active" : ""}" href="#${id}" ${route === id ? 'aria-current="page"' : ""}>${icon(glyph)}<span>${escape(t(key))}</span>${count !== undefined ? `<span class="count">${count}</span>` : ""}</a>`;
  }
  function render() {
    document.documentElement.lang = language;
    document.documentElement.setAttribute("data-text-size", reading.size);
    document.title = `${routeLabel()} · myprompt · GPT-6`;
    app.innerHTML = `<a class="skip" href="#main-content">${escape(t("skipContent"))}</a>
      <aside class="sidebar" id="sidebar"><a class="brand" href="#home"><span class="brand-mark">m</span>myprompt</a><div class="brand-sub">${escape(t("tagline"))}</div>
      <nav aria-label="${escape(t("workspace"))}"><p class="nav-label">${escape(t("workspace"))}</p>${navLink("home", "home", "home")}${navLink("library", "library", "library")}${navLink("studio", "studio", "studio")}${navLink("workflows", "workflows", "workflows")}${navLink("guide", "guide", "guide")}
      <p class="nav-label">${escape(t("personal"))}</p>${navLink("favorites", "star", "favorites", state.favorites.length)}${navLink("my", "folder", "myPrompts", state.prompts.length)}</nav>
      <div class="sidebar-bottom"><div class="storage-card"><strong>${icon("lock")}${escape(t("backup"))}</strong>${escape(t("localNote"))}<button class="source-link" data-action="layout-editor">${escape(t("layoutEditor"))} ↗</button><div class="backup-actions"><button data-action="export">${escape(t("export"))} ↗</button><button data-action="import">${escape(t("import"))} ↙</button></div></div><div class="sidebar-foot"><span class="live-dot"></span>GPT-6 · 2026 EDITION</div></div></aside>
      <div class="shell"><header class="topbar"><button class="menu-button" data-action="menu" aria-label="${escape(t("mobileMenu"))}" aria-expanded="false" aria-controls="sidebar">${icon("menu")}</button><div class="crumb"><span>myprompt</span><span aria-hidden="true">/</span><strong>${escape(routeLabel())}</strong></div><div class="language-bar" role="group" aria-label="${escape(t("languageLabel"))}">${core.languages.map((lang) => `<button lang="${lang.code}" data-language="${lang.code}" aria-pressed="${language === lang.code}">${escape(lang.name)}</button>`).join("")}</div><label class="language-select">${icon("globe")}<select id="language-select" aria-label="${escape(t("languageLabel"))}">${core.languages.map((lang) => `<option lang="${lang.code}" value="${lang.code}" ${language === lang.code ? "selected" : ""}>${escape(lang.name)}</option>`).join("")}</select></label>${textSizeControl()}</header>
      <main id="main-content" class="main" tabindex="-1"><div class="notice" id="storage-notice" role="alert" ${store.error ? "" : "hidden"}>${store.error ? escape(t("storageError")) : ""}</div><div id="page"></div><footer class="bottom-note"><span>${icon("lock")}${escape(t("footer"))}</span><a href="https://github.com/yeuxpurs/myprompt" target="_blank" rel="noopener noreferrer">GitHub ↗</a></footer></main></div>`;
    renderPage();
    syncSidebar();
  }
  function header(title, description) {
    return `<header class="page-header"><h1>${escape(t(title))}</h1><p>${escape(t(description))}</p></header>`;
  }
  function renderPage() {
    const page = document.getElementById("page");
    if (route === "studio") {
      page.innerHTML = studioPage();
      updateStudio();
      return;
    }
    if (route === "workflows") {
      page.innerHTML = workflowsPage();
      return;
    }
    if (route === "guide") {
      page.innerHTML = guidePage();
      return;
    }
    if (tagFilter && !subtagOptions().some(([key]) => key === tagFilter))
      tagFilter = "";
    if (category && !categoryOptions().includes(category)) category = "";
    const home = route === "home";
    const titles = {
      library: ["library", "libraryDescription"],
      my: ["myPrompts", "myDescription"],
      favorites: ["favorites", "favoritesDescription"],
    };
    const grid = `<div class="prompt-grid ${arranging() ? "organizing" : ""} ${reading.list ? "list-view" : ""}" id="prompt-grid"></div>`;
    const searchBox = `<div class="search-box">${icon("search")}<input id="search" type="search" aria-label="${escape(t("searchPlaceholder"))}" placeholder="${escape(t("searchPlaceholder"))}" value="${escape(query)}" autocomplete="off"><kbd aria-hidden="true">/</kbd></div>`;
    if (home) {
      // Home is a starting point: a few prompts and shortcuts. Filters and tools live in the library.
      category = "";
      tagFilter = "";
      page.innerHTML = `<header class="home-head">
          <h1>${escape(t("explore"))}</h1>
          <div class="home-actions"><a class="btn" href="#studio">${icon("studio")}${escape(t("studio"))}</a>
            <button class="btn primary" data-action="new">${icon("plus")}${escape(t("addPrompt"))}</button></div>
        </header>
        <div class="tools-row home-search">${searchBox}</div>
        ${categoryTiles()}
        <div class="section-head">
          <h2 id="home-results" role="status"></h2>
          <a href="#library">${escape(t("viewAll"))}${icon("arrow")}</a>
          ${viewControl()}
        </div>${grid}`;
    } else {
      const edit = arranging();
      page.innerHTML = `${header(...titles[route])}<div class="tools-row">${searchBox}<button class="btn ${edit ? "active" : ""}" data-action="organize" aria-pressed="${edit}">${icon(edit ? "check" : "sliders")}<span>${escape(t(edit ? "finishOrganizing" : "organize"))}</span></button><button class="btn primary" data-action="new">${icon("plus")}<span>${escape(t("addPrompt"))}</span></button></div>
      <div id="management-toolbar"></div>${filterRows()}<div class="result-meta"><span id="result-count" role="status"></span><select class="sort" id="sort" aria-label="${escape(t("sortLabel"))}"><option value="recommended" ${sort === "recommended" ? "selected" : ""}>${escape(t("promptOrder"))}</option><option value="newest" ${sort === "newest" ? "selected" : ""}>${escape(t("sortNewest"))}</option></select>${viewControl()}</div>${grid}`;
    }
    renderGrid();
    syncFilters();
  }
  function categoryTiles() {
    const all = items();
    return `<nav class="category-tiles" id="category-tiles" aria-label="${escape(t("categoryLabel"))}">${categoryOptions()
      .map(
        (cat) =>
          `<a class="category-tile" title="${escape(categoryName(cat))}" href="#library?category=${encodeURIComponent(cat)}"><span class="category-icon ${categories.includes(cat) ? cat : ""}">${icon(cat)}</span><strong>${escape(categoryName(cat))}</strong><small>${all.filter((p) => p.category === cat).length}</small></a>`,
      )
      .join("")}</nav>`;
  }
  function filteredItems() {
    let list = routeItems();
    if (category) list = list.filter((p) => p.category === category);
    if (tagFilter)
      list = list.filter(
        (p) =>
          p.section === tagFilter ||
          promptTagEntries(p).some(([key]) => key === tagFilter),
      );
    const order = ordered(
      list.map((p) => p.id),
      state.layout.promptOrder,
    );
    list.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    const needle = query.trim().toLocaleLowerCase(language);
    if (needle)
      list = list.filter((p) =>
        [
          p.title,
          p.description,
          p.body,
          categoryName(p.category),
          p.section || "",
          ...(p.tags || []),
        ]
          .join(" ")
          .toLocaleLowerCase(language)
          .includes(needle),
      );
    if (sort === "newest" && route !== "home")
      list.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
    return list;
  }
  function renderGrid() {
    const grid = document.getElementById("prompt-grid");
    if (!grid) return;
    const availableIds = new Set(items().map((p) => p.id));
    selectedIds = new Set([...selectedIds].filter((id) => availableIds.has(id)));
    renderManagement();
    const matches = filteredItems();
    // Without a search, home shows only the first few prompts of the saved order.
    const list =
      route === "home" && !query.trim()
        ? matches.slice(0, featuredCount)
        : matches;
    if (route === "home") {
      const searching = !!query.trim();
      document.getElementById("category-tiles").hidden = searching;
      document.getElementById("home-results").textContent = searching
        ? `${t("searchResults")} · ${t("resultCount", { count: list.length })}`
        : t("featured");
    }
    const counter = document.getElementById("result-count");
    if (counter)
      counter.textContent = t("resultCount", {
        count: list.length,
      });
    grid.innerHTML = list.length
      ? list.map(card).join("")
      : `<div class="empty">${icon("search")}<h3>${escape(t("noResults"))}</h3><p>${escape(t("noResultsHint"))}</p><button class="btn" data-action="reset">${escape(t("resetFilters"))}</button> <button class="btn primary" data-action="new">${escape(t("addPrompt"))}</button></div>`;
  }
  function hasDeleteBackup() {
    try { return !!localStorage.getItem(deleteBackupKey); } catch (_) { return false; }
  }
  function renderManagement() {
    const toolbar = document.getElementById("management-toolbar");
    if (!toolbar) return;
    if (!arranging()) {
      toolbar.innerHTML = "";
      return;
    }
    toolbar.innerHTML = `<section class="organize-panel" aria-label="${escape(t("organize"))}"><p class="organize-hint">${icon("grip")}<span>${escape(t("arrangementHint"))}</span></p><div class="management-toolbar"><button class="btn" data-action="manage" aria-pressed="${managing}">${icon("check")}${escape(t(managing ? "finishManaging" : "managePrompts"))}</button><button class="btn" data-action="review-duplicates">${icon("copy")}${escape(t("reviewDuplicates"))}</button><button class="btn" data-action="manage-classifications" aria-pressed="${editingClassifications}">${icon("pencil")}${escape(t(editingClassifications ? "finishClassification" : "manageClassification"))}</button><button class="btn" data-action="layout-editor">${icon("coding")}${escape(t("layoutEditor"))}</button>${hasDeleteBackup() ? `<button class="btn quiet" data-action="undo">${escape(t("restoreDeleted"))}</button>` : ""}</div>${editingClassifications ? `<p class="classification-help">${escape(t("classificationHint"))}</p>` : ""}${managing ? `<div class="selection-bar"><span role="status">${escape(t("selectedCount", {count: selectedIds.size}))}</span><button class="btn quiet" data-action="select-visible">${escape(t("selectVisible"))}</button><button class="btn quiet" data-action="clear-selection">${escape(t("clearSelection"))}</button><button class="btn danger" data-action="delete-selected" ${selectedIds.size ? "" : "disabled"}>${icon("trash")}${escape(t("deleteSelected"))}</button></div>` : ""}</section>`;
  }
  function openDuplicates() {
    const groups = core.findDuplicateGroups(items(), duplicateMode);
    duplicateSnapshot = new Map(groups.flat().map((p) => [p.id, JSON.stringify(p)]));
    const available = new Set(groups.flat().map((p) => p.id));
    duplicateIds = new Set([...duplicateIds].filter((id) => available.has(id)));
    openDialog(dialogHeader(t("reviewDuplicates"), t("duplicatesDescription")) +
      `<div class="dialog-content"><div class="management-toolbar"><label for="duplicate-mode">${escape(t("duplicateMode"))}</label><select id="duplicate-mode"><option value="body" ${duplicateMode === "body" ? "selected" : ""}>${escape(t("sameBody"))}</option><option value="title" ${duplicateMode === "title" ? "selected" : ""}>${escape(t("sameTitle"))}</option></select>${duplicateMode === "body" && groups.length ? `<button class="btn" data-action="select-extra-copies">${escape(t("selectExtraCopies"))}</button>` : ""}</div><p class="duplicate-summary">${escape(t("duplicateGroups", {count: groups.length}))}</p>${groups.length ? groups.map((group, index) => `<section class="duplicate-group"><h3>${escape(t("duplicateGroup", {number: index + 1, count: group.length}))}</h3>${group.map((p) => `<div class="duplicate-row"><label class="selection-label"><input type="checkbox" data-duplicate-id="${escape(p.id)}" ${duplicateIds.has(p.id) ? "checked" : ""}><span><strong>${escape(p.title)}</strong><small>${escape(categoryName(p.category))}${p.section ? " / " + escape(p.section) : ""} · ${escape(t(p.builtIn ? "curated" : catalog.some((item) => item.id === p.id) ? "customizedTemplate" : "custom"))}${state.favorites.includes(p.id) ? " ★" : ""}</small></span></label>${tagChips(p.tags)}<details><summary>${escape(t("previewBody"))}</summary><pre>${escape(p.body)}</pre></details></div>`).join("")}</section>`).join("") : `<p class="empty">${escape(t("noDuplicates"))}</p>`}<p id="duplicate-error" class="error-text" role="alert"></p></div><footer class="dialog-actions duplicate-footer"><span id="duplicate-selected-count" class="push-left" role="status"></span><button class="btn" data-action="close">${escape(t("close"))}</button><button class="btn danger" data-action="delete-duplicates">${escape(t("deleteSelected"))}</button></footer>`);
    updateDuplicateSelection();
  }
  function updateDuplicateSelection() {
    document.getElementById("duplicate-selected-count").textContent = t("selectedCount", {count: duplicateIds.size});
    dialog.querySelector('[data-action="delete-duplicates"]').disabled = !duplicateIds.size;
    document.getElementById("duplicate-error").textContent = "";
  }
  function requestDelete(ids) {
    pendingDelete = [...new Set(ids)].filter((id) => itemById(id));
    if (!pendingDelete.length) { notify(t("noSelection")); return; }
    pendingDeleteSnapshot = new Map(pendingDelete.map((id) => [id, JSON.stringify(itemById(id))]));
    openDialog(dialogHeader(t("deleteSelected"), t("bulkDeleteConfirm", {count: pendingDelete.length})) +
      `<div class="dialog-content"><ul>${pendingDelete.map((id) => `<li>${escape(itemById(id).title)}</li>`).join("")}</ul><p class="hint">${escape(t("localNote"))}</p><p id="deletion-error" class="error-text" role="alert"></p></div><footer class="dialog-actions"><button class="btn" data-action="close">${escape(t("cancel"))}</button><button class="btn danger" data-action="confirm-delete">${escape(t("delete"))}</button></footer>`);
    dialog.querySelector('[data-action="close"]')?.focus();
  }
  function deletePending() {
    const ids = pendingDelete.filter((id) => itemById(id));
    if (!ids.length) { dialog.close(); render(); return; }
    if (ids.some((id) => JSON.stringify(itemById(id)) !== pendingDeleteSnapshot.get(id))) {
      requestDelete(ids);
      document.getElementById("deletion-error").textContent = t("staleEditor");
      return;
    }
    let result, previousBackup;
    try {
      previousBackup = localStorage.getItem(deleteBackupKey);
      result = core.removePrompts(state, ids, catalog.map((p) => p.id));
      // A deletion only proceeds once an undo record has been stored successfully.
      localStorage.setItem(deleteBackupKey, JSON.stringify(result.undo));
    } catch (_) {
      document.getElementById("deletion-error").textContent = t("deleteBackupError");
      return;
    }
    if (!store.save(result.state)) {
      store.save(state);
      try {
        if (previousBackup === null) localStorage.removeItem(deleteBackupKey);
        else localStorage.setItem(deleteBackupKey, previousBackup);
      } catch (_) {}
      document.getElementById("deletion-error").textContent = t("storageError");
      return;
    }
    state = result.state;
    deleted = result.undo;
    selectedIds.clear();
    duplicateIds.clear();
    pendingDelete = [];
    dialog.close();
    render();
    notify(t("deletedCount", {count: ids.length}), true);
  }
  function undoDeletion() {
    try {
      const raw = localStorage.getItem(deleteBackupKey);
      const undo = raw ? JSON.parse(raw) : deleted;
      if (!undo) return;
      const next = core.restoreDeleted(state, undo);
      if (!store.save(next)) { store.save(state); throw new Error("storage"); }
      state = next;
      // Successful restoration is idempotent if removing the backup is unavailable.
      try { localStorage.removeItem(deleteBackupKey); } catch (_) {}
      deleted = null;
      if (dialog.open) dialog.close();
      render();
      notify(t("saved"));
    } catch (_) {
      notify(t("storageError"));
    }
  }
  // Decorate displayed text only. Escape the match as well as its surroundings.
  function highlighted(value, excerpt = false) {
    const needle = query.trim().toLocaleLowerCase(language);
    const index = needle ? value.toLocaleLowerCase(language).indexOf(needle) : -1;
    if (index < 0) return escape(value);
    const start = excerpt ? Math.max(0, index - 12) : 0;
    const end = index + needle.length;
    const limit = excerpt ? end + 90 : value.length;
    return (start ? "…" : "") + escape(value.slice(start, index)) +
      `<mark>${escape(value.slice(index, end))}</mark>` +
      escape(value.slice(end, limit)) + (limit < value.length ? "…" : "");
  }
  function cardDescription(p) {
    const needle = query.trim().toLocaleLowerCase(language);
    if (needle && !p.title.toLocaleLowerCase(language).includes(needle)) {
      if (p.description?.toLocaleLowerCase(language).includes(needle))
        return highlighted(p.description, true);
      if (p.body.toLocaleLowerCase(language).includes(needle))
        return highlighted(p.body, true);
    }
    return highlighted(p.description || p.body.slice(0, 120));
  }
  function card(p) {
    const favorite = state.favorites.includes(p.id),
      edit = arranging(),
      selecting = edit && managing;
    const kind = t(p.builtIn ? "curated" : catalog.some((item) => item.id === p.id) ? "customizedTemplate" : "custom");
    const fieldCount = core.extractVariables(p.body).length;
    return `<article class="prompt-card ${selectedIds.has(p.id) ? "is-selected" : ""}" ${orderAttrs("prompt", p.id)}>
      ${selecting ? `<label class="selection-label"><input type="checkbox" data-select-prompt="${escape(p.id)}" ${selectedIds.has(p.id) ? "checked" : ""}>${escape(t("selectPrompt", {title: p.title}))}</label>` : ""}
      <div class="card-top">
        <span class="category-icon ${categories.includes(p.category) ? p.category : ""}">${icon(p.category)}</span>
        <span class="card-kicker"><span>${highlighted(categoryName(p.category))}</span><small>${escape(kind)}</small></span>
        <div class="card-controls">
          ${dragHandle(p.title)}
          <button class="icon-button quick-edit" data-edit-prompt="${escape(p.id)}" aria-label="${escape(t("edit"))}: ${escape(p.title)}" title="${escape(t("edit"))}">${icon("pencil")}</button>
          ${edit ? `<button class="icon-button danger" data-delete-prompt="${escape(p.id)}" aria-label="${escape(t("delete"))}: ${escape(p.title)}" title="${escape(t("delete"))}">${icon("trash")}</button>` : ""}
          <button class="favorite-button" data-favorite="${escape(p.id)}" aria-label="${escape(t(favorite ? "unfavorite" : "favorite"))}: ${escape(p.title)}" aria-pressed="${favorite}">${icon("star")}</button>
        </div>
      </div>
      <h3><button class="card-title" data-open="${escape(p.id)}">${highlighted(p.title)}</button></h3>
      <p class="card-description">${cardDescription(p)}</p>
      ${p.section ? `<button class="section-badge" data-filter-tag="${escape(p.section)}">${highlighted(p.section)}</button>` : ""}
      ${tagChips(p.tags, true, p)}
      <div class="card-bottom">
        ${fieldCount ? `<span class="field-count">${escape(t("fieldCount", { count: fieldCount }))}</span>` : ""}
        <button data-open="${escape(p.id)}">${escape(t("usePrompt"))}${icon("arrow")}</button>
      </div></article>`;
  }
  function workflowsPage() {
    return (
      header("workflowsTitle", "workflowsDescription") +
      `<div class="workflow-grid">${locales[language].workflowCards.map((flow, index) => `<article class="workflow-card"><div class="workflow-number">0${index + 1}</div><h2>${escape(flow.title)}</h2><p>${escape(flow.description)}</p><ol>${flow.steps.map((step) => `<li>${escape(step)}</li>`).join("")}</ol><button class="btn" data-open="${escape(flow.promptId)}">${escape(t("usePrompt"))}${icon("arrow")}</button></article>`).join("")}</div><div class="guide-banner">${icon("engineering")}<div><h2>${escape(t("qualityTitle"))}</h2><p>${escape(t("qualityDescription"))}</p></div></div>`
    );
  }
  function guidePage() {
    return (
      header("guideTitle", "guideDescription") +
      `<div class="guide-grid">${locales[language].guideCards.map((card, index) => `<article class="guide-card"><span class="number">0${index + 1}</span><h2>${escape(card.title)}</h2><p>${escape(card.body)}</p></article>`).join("")}</div><div class="guide-banner">${icon("creative")}<div><h2>GPT-6 · Astra / Sol / Luna</h2><p>${escape(t("modelNote"))}</p><div class="guide-links"><a href="https://developers.openai.com/api/docs/guides/latest-model" target="_blank" rel="noopener noreferrer">${escape(t("officialDocs"))} ↗</a><a href="https://developers.openai.com/blog/rethinking-skills-and-prompts-for-gpt-6-astra" target="_blank" rel="noopener noreferrer">GPT-6 · ${escape(t("guide"))} ↗</a></div></div></div><div class="guide-grid">${[
        ["enterpriseTitle", "enterpriseDescription"],
        ["privacyTitle", "privacyDescription"],
        ["changeTitle", "changeDescription"],
        ["qualityTitle", "qualityDescription"],
      ]
        .map(
          ([title, body]) =>
            `<article class="guide-card"><h2>${escape(t(title))}</h2><p>${escape(t(body))}</p></article>`,
        )
        .join("")}</div>`
    );
  }
  function openDialog(html) {
    dialog.innerHTML = html;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    const initial = dialog.querySelector(
      '#edit-title, [data-variable], [data-action="copy-detail"]',
    );
    initial?.focus({ preventScroll: true });
  }
  function dialogHeader(title, description) {
    return `<header class="dialog-header"><div><h2 id="dialog-title">${escape(title)}</h2>${description ? `<p>${escape(description)}</p>` : ""}</div><button class="icon-button" data-action="close" aria-label="${escape(t("close"))}">${icon("close")}</button></header>`;
  }
  function openDetail(id) {
    selected = itemById(id);
    if (!selected) return;
    variables = Object.create(null);
    const names = ordered(
      core.extractVariables(selected.body),
      [...(selected.variableOrder || []), ...(selected.variables || [])],
    );
    openDialog(
      dialogHeader(selected.title, selected.description) +
        `<div class="dialog-content"><div class="detail-metadata"><span class="tag">${escape(categoryName(selected.category))}</span>${tagChips(selected.tags)}</div><div class="detail-grid ${names.length ? "" : "single"}">${names.length ? `<section><p class="field-label">${escape(t("variables"))}</p><p class="hint" style="margin:8px 0 20px">${escape(t("detailHint"))}</p>${names.map((name, index) => `<div class="field"><label for="var-${index}">${escape(name)}</label><textarea id="var-${index}" data-variable="${escape(name)}" placeholder="${escape(t("variablePlaceholder", { name }))}" maxlength="100000" rows="2"></textarea></div>`).join("")}</section>` : ""}<section><p class="field-label">${escape(t("preview"))}</p><pre class="preview-text" id="detail-preview"></pre><p id="unresolved" class="unresolved" role="status"></p><div class="detail-actions"><button class="btn primary" data-action="copy-detail">${icon("copy")}${escape(t("copy"))}</button><a class="btn" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">${escape(t("openChatGPT"))} ↗</a><span id="copy-feedback" role="status"></span></div><p class="privacy-hint">${escape(t("handoffHint"))}</p></section></div><div id="delete-confirm"></div></div><footer class="dialog-actions"><button class="btn quiet push-left" data-action="edit">${icon("pencil")}${escape(t("edit"))}</button><button class="btn quiet danger" data-action="delete">${escape(t("delete"))}</button><button class="btn" data-action="duplicate">${icon("plus")}${escape(t("duplicate"))}</button><button class="btn" data-action="close">${escape(t("close"))}</button></footer>`,
    );
    updateDetail();
  }
  function updateDetail() {
    document.getElementById("copy-feedback").textContent = "";
    const missing = new Set();
    const html = core.variableParts(selected.body, variables).map(({ text, unresolved }) => {
      if (!unresolved) return escape(text);
      missing.add(unresolved);
      return `<mark>${escape(text)}</mark>`;
    });
    document.getElementById("detail-preview").innerHTML = html.join("");
    const count = missing.size;
    document.getElementById("unresolved").textContent = count
      ? t("unresolvedHint", { count })
      : "";
  }
  function openEditor(source, duplicate = false) {
    const p = source || {
      title: "",
      description: "",
      body: "",
      category: category || categoryOptions()[0] || "",
      section: tagFilter && !tagFilter.startsWith("tag:") ? tagFilter : "",
      tags: [],
    };
    editorId = source && !duplicate ? source.id : null;
    editorSnapshot = editorId ? JSON.stringify(itemById(editorId)) : null;
    editorMetadata = Object.fromEntries(
      ["variables", "variableOrder"]
        .filter((key) => p[key] !== undefined)
        .map((key) => [key, p[key]]),
    );
    editorCategory = p.category || "";
    editorCategoryDisplay = editorCategory ? categoryName(editorCategory) : "";
    editorTags = [...(p.tags || [])];
    editingTagIndex = null;
    const catOptions = [
      ...new Set([...categoryOptions(), p.category].filter(Boolean)),
    ];
    openDialog(
      dialogHeader(
        t(editorId ? "editTitle" : "newTitle"),
        t(source?.builtIn && !duplicate ? "builtinEditHint" : "variablesHint"),
      ) +
        `<form id="editor-form"><div class="dialog-content">
      <div class="field"><label for="edit-title">${escape(t("titleLabel"))}</label><input id="edit-title" name="title" value="${escape(p.title)}" placeholder="${escape(t("titlePlaceholder"))}" maxlength="160" required></div>
      <div class="field"><label for="edit-description">${escape(t("descriptionLabel"))}</label><input id="edit-description" name="description" value="${escape(p.description)}" placeholder="${escape(t("descriptionPlaceholder"))}" maxlength="2000"></div>
      <div class="field"><label for="edit-category">${escape(t("categoryLabel"))}</label><input id="edit-category" name="category" list="category-options" value="${escape(editorCategoryDisplay)}" placeholder="${escape(t("categoryPlaceholder"))}" maxlength="100" aria-describedby="category-hint"><datalist id="category-options">${catOptions.map((cat) => `<option value="${escape(categoryName(cat))}"></option>`).join("")}</datalist><span class="hint" id="category-hint">${escape(t("categoryHint"))}</span></div>
      <div class="field"><label for="edit-section">${escape(t("sectionLabel"))}</label><input id="edit-section" name="section" value="${escape(p.section || "")}" maxlength="160" list="section-options" aria-describedby="section-hint"><datalist id="section-options">${[...new Set(state.prompts.map((p) => p.section).filter(Boolean))].map((section) => `<option value="${escape(section)}"></option>`).join("")}</datalist><span class="hint" id="section-hint">${escape(t("sectionHint"))}</span></div>
      <div class="field"><label for="edit-tags">${escape(t("tagsLabel"))}</label><div class="tag-editor" id="tag-editor"><div id="editable-tags" class="editable-tags"></div><div class="tag-input-row"><input id="edit-tags" placeholder="${escape(t("tagInputPlaceholder"))}" aria-describedby="tags-hint tag-edit-status" autocomplete="off" list="tag-suggestions" maxlength="2000"><button class="btn" type="button" data-action="commit-tag">${escape(t("addTag"))}</button><button class="icon-button" type="button" data-action="cancel-tag-edit" aria-label="${escape(t("cancelTagEdit"))}" hidden>${icon("close")}</button></div></div><datalist id="tag-suggestions">${tagOptions()
        .map(([, tag]) => `<option value="${escape(tag)}"></option>`)
        .join(
          "",
        )}</datalist><span class="hint" id="tags-hint">${escape(t("tagsHint"))}</span><span class="hint" id="tag-edit-status" role="status"></span></div>
      <div class="field"><label for="edit-body">${escape(t("bodyLabel"))}</label><textarea class="code" id="edit-body" name="body" placeholder="${escape(t("bodyPlaceholder"))}" maxlength="100000" required>${escape(p.body)}</textarea>
        <div id="variable-suggestions" class="variable-suggestions" role="group" aria-label="${escape(t("insertVariable"))}" hidden></div>
        <span class="hint">${escape(t("variablesHint"))}</span></div><div id="save-warning" class="save-warning" role="status" hidden></div><p class="error-text" id="editor-error" role="alert"></p></div>
      <footer class="dialog-actions"><button class="btn" type="button" data-action="close">${escape(t("cancel"))}</button><button class="btn primary" type="submit">${icon("check")}${escape(t("save"))}</button></footer></form>`,
    );
    renderTagEditor();
  }
  // Suggest names only after an explicit "{{". Never mine other personal prompts for values.
  function variableChoices(input) {
    const caret = input.selectionStart;
    if (caret !== input.selectionEnd) return null;
    const before = input.value.slice(0, caret);
    const match = /\{\{([^{}\r\n]*)$/.exec(before);
    if (!match || before[match.index - 1] === "{") return null;
    const after = input.value.slice(caret);
    // Don't overwrite an existing name if the caret is in its middle.
    if (/^[^{}\r\n]+\}\}/.test(after)) return null;
    const end = caret + (after.startsWith("}}") ? 2 : after.startsWith("}") ? 1 : 0);
    const prefix = match[1].trimStart().toLocaleLowerCase(language);
    const names = new Set(core.extractVariables(input.value.slice(0, match.index) + "\n" + input.value.slice(end)));
    const excluded = new Set([...state.hiddenBuiltIns, ...state.prompts.map((p) => p.id)]);
    for (const item of catalog) {
      if (excluded.has(item.id)) continue;
      for (const name of core.extractVariables(item.translations[language].body)) names.add(name);
    }
    const choices = [...names].filter((name) =>
      name.toLocaleLowerCase(language).startsWith(prefix) &&
      input.value.length - (end - match.index) + name.length + 4 <= core.limits.body
    ).slice(0, 6);
    return choices.length ? { start: match.index, end, choices } : null;
  }
  function showVariableChoices(input) {
    const group = document.getElementById("variable-suggestions");
    const result = variableChoices(input);
    group.hidden = !result;
    group.innerHTML = result ? result.choices.map((name) =>
      `<button type="button" data-insert-variable="${escape(name)}">{{${escape(name)}}}</button>`
    ).join("") : "";
  }
  function insertVariable(name) {
    const input = document.getElementById("edit-body");
    const result = variableChoices(input);
    if (result?.choices.includes(name))
      input.setRangeText(`{{${name}}}`, result.start, result.end, "end");
    document.getElementById("variable-suggestions").hidden = true;
    input.focus();
  }
  function renderTagEditor() {
    document.getElementById("editable-tags").innerHTML = editorTags.length
      ? editorTags
          .map(
            (tag, index) =>
              `<span class="editable-tag ${index === editingTagIndex ? "editing" : ""}" ${orderAttrs("editor-tag", core.tagIdentity(tag))}>${dragHandle(tag, true)}<button type="button" data-rename-tag="${index}" aria-label="${escape(t("renameTag", { tag }))}">#${escape(tag)}</button><button type="button" data-remove-tag="${index}" aria-label="${escape(t("removeTag", { tag }))}">${icon("close")}</button></span>`,
          )
          .join("")
      : `<span class="hint">${escape(t("noTags"))}</span>`;
    dialog.querySelector('[data-action="commit-tag"]').textContent = t(
      editingTagIndex === null ? "addTag" : "applyTag",
    );
    dialog.querySelector('[data-action="cancel-tag-edit"]').hidden =
      editingTagIndex === null;
    document.getElementById("tag-edit-status").textContent =
      editingTagIndex === null
        ? `${editorTags.length} / ${core.limits.tags}`
        : t("editingTag", { tag: editorTags[editingTagIndex] });
  }
  function commitTagInput() {
    const input = document.getElementById("edit-tags");
    if (!input.value.trim() && editingTagIndex === null) return true;
    try {
      editorTags =
        editingTagIndex === null
          ? core.normalizeTags([
              ...editorTags,
              ...core.normalizeTags(input.value),
            ])
          : core.renameTag(editorTags, editingTagIndex, input.value);
      input.value = "";
      editingTagIndex = null;
      document.getElementById("editor-error").textContent = "";
      renderTagEditor();
      return true;
    } catch (_) {
      document.getElementById("editor-error").textContent = t("invalidTags");
      input.focus();
      return false;
    }
  }
  function beginTagEdit(index) {
    const tag = editorTags[index];
    if (tag === undefined) return;
    const input = document.getElementById("edit-tags");
    if (input.value.trim() && !commitTagInput()) return;
    editingTagIndex = editorTags.findIndex(
      (value) => core.tagIdentity(value) === core.tagIdentity(tag),
    );
    if (editingTagIndex < 0) {
      editingTagIndex = null;
      return;
    }
    input.value = editorTags[editingTagIndex];
    renderTagEditor();
    input.focus();
    input.select();
  }
  function removeEditorTag(index) {
    if (index < 0 || index >= editorTags.length) return;
    editorTags = editorTags.filter((_, i) => i !== index);
    if (editingTagIndex === index) {
      editingTagIndex = null;
      document.getElementById("edit-tags").value = "";
    } else if (editingTagIndex !== null && editingTagIndex > index)
      editingTagIndex--;
    renderTagEditor();
    document.getElementById("edit-tags").focus();
  }
  function saveEditor(form, allowDuplicate = false) {
    if (editorId && JSON.stringify(itemById(editorId)) !== editorSnapshot) {
      document.getElementById("editor-error").textContent = t("staleEditor");
      return;
    }
    const fields = new FormData(form);
    if (!commitTagInput()) return;
    const tags = [...editorTags];
    const enteredCategory = String(fields.get("category")).trim();
    const categoryValue =
      enteredCategory === editorCategoryDisplay
        ? editorCategory
        : categoryOptions().find(
            (value) => categoryName(value) === enteredCategory,
          ) || enteredCategory;
    if (!editorId && state.prompts.length >= core.limits.prompts) {
      document.getElementById("editor-error").textContent = t("limitError");
      return;
    }
    const existing = state.prompts.find((p) => p.id === editorId);
    try {
      const value = core.validatePrompt({
        ...editorMetadata,
        ...(existing || {}),
        id: editorId || undefined,
        title: fields.get("title"),
        description: fields.get("description"),
        category: categoryValue,
        section: String(fields.get("section") || "").trim(),
        tags,
        body: fields.get("body"),
        updatedAt: new Date().toISOString(),
      });
      const matches = core.findDuplicateGroups([...items().filter((p) => p.id !== value.id), value])
        .find((group) => group.some((p) => p.id === value.id));
      if (!allowDuplicate && matches) {
        const warning = document.getElementById("save-warning");
        warning.hidden = false;
        warning.innerHTML = `<p>${escape(t("duplicateSaveWarning", {count: matches.length - 1}))}</p><ul>${matches.filter((p) => p.id !== value.id).map((p) => `<li>${escape(p.title)} · ${escape(categoryName(p.category))}</li>`).join("")}</ul><button type="button" class="btn" data-action="save-anyway">${escape(t("saveAnyway"))}</button>`;
        return;
      }
      if (!existing && state.prompts.length >= core.limits.prompts) {
        document.getElementById("editor-error").textContent = t("limitError");
        return;
      }
      const next = {
        ...state,
        language,
        prompts: existing ? state.prompts.map((p) => p.id === editorId ? value : p) : [...state.prompts, value],
        hiddenBuiltIns: state.hiddenBuiltIns.filter((id) => id !== value.id),
      };
      if (!store.save(next)) {
        store.save(state);
        document.getElementById("editor-error").textContent = t("storageError");
        return;
      }
      state = next;
      const saved = true;
      dialog.close();
      query = "";
      category = "";
      tagFilter = "";
      if (route !== "my") location.hash = "my";
      else render();
      if (saved) notify(t("saved"));
    } catch (_) {
      document.getElementById("editor-error").textContent = t("invalidPrompt");
    }
  }
  async function copy(text, feedback = null) {
    // Global toasts sit behind a modal. Report the result beside its copy button.
    let message;
    try {
      if (navigator.clipboard && window.isSecureContext)
        await navigator.clipboard.writeText(text);
      else {
        const input = document.createElement("textarea");
        input.value = text;
        input.style.cssText = "position:fixed;opacity:0";
        (dialog.open ? dialog : document.body).appendChild(input);
        input.select();
        const ok = document.execCommand("copy");
        input.remove();
        if (!ok) throw new Error("copy");
      }
      message = t("copied");
    } catch (_) {
      message = t("copyFailed");
    }
    if (feedback) feedback.textContent = message;
    else notify(message);
  }
  function loadDraft() {
    try {
      const value = JSON.parse(localStorage.getItem("myprompt.studio") || "{}");
      const restored = { includeRules: value?.includeRules !== false };
      for (const key of fieldKeys)
        restored[key] = typeof value?.[key] === "string" ? value[key].slice(0, 100000) : "";
      return restored;
    } catch (_) {
      return {};
    }
  }
  function studioRules(locale) {
    return typeof locale.generationRules === "string" ? locale.generationRules.trim() : "";
  }
  function studioPage() {
    const ruleToggle = studioRules(locales[language])
      ? `<label class="studio-rule-toggle" id="studio-rule-toggle"><input type="checkbox" id="studio-include-rules" data-studio="includeRules" aria-controls="studio-preview" ${draft.includeRules !== false ? "checked" : ""}>${escape(t("includeRules"))}</label>`
      : "";
    return (
      header("studioTitle", "studioDescription") +
      `<details class="refine-note"><summary>${escape(t("refineTitle"))}</summary><p class="hint">${escape(t("refineDescription"))}</p></details>
      <div class="studio-layout">
        <form class="panel studio-form" id="studio-form">
          <h2 class="panel-title">${icon("studio")}${escape(t("createPrompt"))}</h2>
          ${fieldKeys.map((key, index) => `<div class="field"><label for="studio-${key}"><span class="step">0${index + 1}</span>${escape(t(key))}</label><textarea id="studio-${key}" name="${key}" data-studio="${key}" placeholder="${escape(t(key + "Placeholder"))}" rows="2" maxlength="16000" ${key === "goal" ? "required" : ""}>${escape(draft[key] || "")}</textarea></div>`).join("")}
          <div class="panel-footer"><button class="btn primary" type="submit" aria-controls="studio-result">${icon("creative")}${escape(t("compose"))}</button><button class="btn" type="button" data-action="clear-studio">${escape(t("clear"))}</button></div>
          <p class="draft-note" id="draft-status" role="status"></p>
        </form>
        <section class="panel studio-output" id="studio-result" aria-labelledby="studio-preview-title" tabindex="-1">
          <h2 class="panel-title" id="studio-preview-title">${icon("writing")}${escape(t("preview"))}</h2>
          ${ruleToggle}
          <div id="studio-preview"></div>
          <p class="field-label">${escape(t("completionCheck"))}</p><div id="checklist" class="checklist"></div>
          <div class="panel-footer"><button class="btn primary" data-action="copy-studio" disabled>${icon("copy")}${escape(t("copy"))}</button><button class="btn" data-action="save-studio" disabled>${icon("plus")}${escape(t("saveToLibrary"))}</button></div>
        </section>
      </div>`
    );
  }
  function updateStudio() {
    const preview = document.getElementById("studio-preview");
    if (!preview) return;
    const body = draft.goal?.trim()
      ? fieldKeys
          .filter((key) => draft[key]?.trim())
          .map((key) => `${t(key)}\n${draft[key].trim()}`)
          .join("\n\n")
      : "";
    // A pasted prompt may already contain the built-in rules in another language.
    // Preserve the user's text and only toggle the suffix added by the studio.
    const embedded = body && Object.values(locales).some((locale) => {
      const rules = studioRules(locale);
      return rules && body.includes(rules);
    });
    const toggle = document.getElementById("studio-rule-toggle");
    if (toggle) toggle.hidden = Boolean(embedded);
    const rules = body && !embedded && draft.includeRules !== false
      ? studioRules(locales[language]) : "";
    generated = rules ? `${body}\n\n${rules}` : body;
    preview.innerHTML = generated
      ? `<pre class="preview-text">${escape(body)}${rules ? `\n\n<span class="studio-rules">${escape(rules)}</span>` : ""}</pre>`
      : `<div class="output-empty">${icon("creative")}<p>${escape(t("starterHint"))}</p></div>`;
    document.getElementById("checklist").innerHTML = fieldKeys
      .map(
        (key) =>
          `<span class="check-item ${(draft[key] || "").trim() ? "done" : ""}">${icon("check")}${escape(t(key))}</span>`,
      )
      .join("");
    document
      .querySelectorAll(
        '[data-action="copy-studio"],[data-action="save-studio"]',
      )
      .forEach((el) => (el.disabled = !generated));
  }
  function workspaceDocument() {
    return {
      ...state,
      language,
      layout: { ...state.layout, categoryOrder: categorySequence() },
    };
  }
  function downloadSource(text, format) {
    const blob = new Blob([text], {
      type:
        format === "md"
          ? "text/markdown;charset=utf-8"
          : "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob),
      link = document.createElement("a");
    link.href = url;
    link.download = `myprompt-${new Date().toISOString().slice(0, 10)}.${format}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify(t("exportSuccess"));
  }
  function exportLibrary(format = "json") {
    downloadSource(formats.serialize(workspaceDocument(), format), format);
  }
  function prepareDocument(parsed) {
    // Catalog IDs intentionally identify personalized replacements of built-in templates.
    return { ...parsed, hiddenBuiltIns: parsed.hiddenBuiltIns || [] };
  }
  function mergeLayout(incoming, existing, remap) {
    const rows = new Map(
      existing.tagOrder.map((row) => [row.category, row.tags]),
    );
    for (const row of incoming.tagOrder)
      rows.set(row.category, [
        ...new Set([...row.tags, ...(rows.get(row.category) || [])]),
      ]);
    return core.normalizeLayout({
      catalogMetadata: mergeCatalogMetadata(existing.catalogMetadata || [], incoming.catalogMetadata || []),
      categoryOrder: [
        ...new Set([...incoming.categoryOrder, ...existing.categoryOrder]),
      ],
      tagOrder: [...rows].map(([category, tags]) => ({ category, tags })),
      promptOrder: [
        ...new Set([
          ...incoming.promptOrder.map(remap),
          ...existing.promptOrder,
        ]),
      ],
    });
  }
  async function importLibrary(file) {
    if (!file) return;
    try {
      if (file.size > core.limits.importBytes) throw new Error("size");
      const incoming = prepareDocument(
        formats.parse(
          await file.text(),
          /\.(?:md|markdown)$/i.test(file.name) ? "md" : "json",
        ),
      );
      const before = state.prompts.length;
      const merged = core.mergeImport(state.prompts, incoming.prompts);
      const remap = (id) =>
        Object.hasOwn(merged.idMap, id) ? merged.idMap[id] : id;
      const allowed = new Set([
        ...catalog.map((p) => p.id),
        ...merged.prompts.map((p) => p.id),
      ]);
      const next = {
        ...state,
        prompts: merged.prompts,
        hiddenBuiltIns: [...new Set([...state.hiddenBuiltIns, ...incoming.hiddenBuiltIns])],
        favorites: [
          ...new Set([...state.favorites, ...incoming.favorites.map(remap)]),
        ].filter((id) => allowed.has(id)),
        layout: mergeLayout(incoming.layout, state.layout, remap),
      };
      state = next;
      const ok = persist(),
        count = state.prompts.length - before;
      query = "";
      category = "";
      tagFilter = "";
      if (route !== "my") location.hash = "my";
      else render();
      if (ok) notify(t("importSuccess", { count }));
    } catch (_) {
      notify(t("importError"));
    } finally {
      document.getElementById("import-file").value = "";
    }
  }
  function openLayoutEditor() {
    sourceFormat = "json";
    let hasBackup = false;
    try {
      hasBackup = !!localStorage.getItem(layoutBackupKey);
    } catch (_) {}
    openDialog(
      dialogHeader(t("layoutTitle"), t("layoutDescription")) +
        `<div class="dialog-content source-editor">
      <div class="source-toolbar"><label for="source-format">${escape(t("formatLabel"))}</label><select id="source-format"><option value="json">JSON</option><option value="md">Markdown</option></select><button class="btn quiet" data-action="export-source-json">${escape(t("exportJSON"))}</button><button class="btn quiet" data-action="export-source-md">${escape(t("exportMarkdown"))}</button></div>
      <label class="field-label" for="layout-source">${escape(t("sourceLabel"))}</label><p class="hint">${escape(t("sourceHelp"))}</p><textarea class="code layout-source" id="layout-source" spellcheck="false" aria-describedby="layout-apply-hint">${escape(formats.serialize(workspaceDocument(), sourceFormat))}</textarea><p class="hint" id="layout-apply-hint">${escape(t("layoutApplyHint"))}</p><p class="error-text" id="layout-error" role="alert"></p></div><footer class="dialog-actions"><button class="btn quiet push-left" data-action="restore-layout" ${hasBackup ? "" : "disabled"}>${escape(t("restoreLayout"))}</button><button class="btn" data-action="close">${escape(t("cancel"))}</button><button class="btn primary" data-action="apply-layout">${escape(t("applyLayout"))}</button></footer>`,
    );
  }
  function sourceError() {
    document.getElementById("layout-error").textContent = t("layoutError");
  }
  function changeSourceFormat(next) {
    try {
      const parsed = formats.parse(
        document.getElementById("layout-source").value,
        sourceFormat,
      );
      document.getElementById("layout-source").value = formats.serialize(
        parsed,
        next,
      );
      sourceFormat = next;
      document.getElementById("layout-error").textContent = "";
    } catch (_) {
      document.getElementById("source-format").value = sourceFormat;
      sourceError();
    }
  }
  function exportEditorSource(format) {
    try {
      downloadSource(
        formats.serialize(
          formats.parse(
            document.getElementById("layout-source").value,
            sourceFormat,
          ),
          format,
        ),
        format,
      );
    } catch (_) {
      sourceError();
    }
  }
  function applyLayout(restore = false) {
    let parsed;
    try {
      parsed = prepareDocument(
        restore
          ? core.parseDocument(localStorage.getItem(layoutBackupKey) || "")
          : formats.parse(
              document.getElementById("layout-source").value,
              sourceFormat,
            ),
      );
    } catch (_) {
      sourceError();
      return;
    }
    const allowed = new Set([
      ...catalog.map((p) => p.id),
      ...parsed.prompts.map((p) => p.id),
    ]);
    const next = {
      ...state,
      prompts: parsed.prompts,
      hiddenBuiltIns: parsed.hiddenBuiltIns,
      layout: parsed.layout,
      favorites: parsed.favorites.filter((id) => allowed.has(id)),
      language,
    };
    try {
      localStorage.setItem(layoutBackupKey, JSON.stringify(state));
      if (!store.save(next)) throw new Error("storage");
    } catch (_) {
      document.getElementById("layout-error").textContent = t("storageError");
      return;
    }
    state = next;
    category = "";
    tagFilter = "";
    query = "";
    sort = "recommended";
    dialog.close();
    render();
    notify(t(restore ? "layoutRestored" : "layoutApplied"));
  }
  function sequenceFor(kind, group) {
    if (kind === "category") return categorySequence();
    if (kind === "subtag") return subtagOptions(group).map(([key]) => key);
    if (kind === "editor-tag") return editorTags.map(core.tagIdentity);
    const all = ordered(
      items().map((p) => p.id),
      state.layout.promptOrder,
    );
    if (sort !== "newest") return all;
    const visible = filteredItems().map((p) => p.id),
      included = new Set(visible);
    let index = 0;
    return all.map((id) => (included.has(id) ? visible[index++] : id));
  }
  function moveOrdered(kind, key, target, group = "") {
    const sequence = sequenceFor(kind, group),
      from = sequence.indexOf(key),
      to = sequence.indexOf(target);
    if (from < 0 || to < 0 || from === to) return;
    const moved = core.reorder(sequence, from, to);
    if (kind === "editor-tag") {
      const editing =
        editingTagIndex === null
          ? null
          : core.tagIdentity(editorTags[editingTagIndex]);
      const tags = new Map(
        editorTags.map((tag) => [core.tagIdentity(tag), tag]),
      );
      editorTags = moved.map((id) => tags.get(id));
      editingTagIndex = editing === null ? null : moved.indexOf(editing);
      renderTagEditor();
    } else {
      if (kind === "category") state.layout.categoryOrder = moved;
      if (kind === "prompt") {
        state.layout.promptOrder = moved;
        sort = "recommended";
      }
      if (kind === "subtag")
        state.layout.tagOrder = [
          ...state.layout.tagOrder.filter((row) => row.category !== group),
          { category: group, tags: moved },
        ];
      const ok = persist();
      renderPage();
      if (ok) notify(t("orderSaved"));
    }
    [...document.querySelectorAll("[data-order-kind]")]
      .find(
        (el) =>
          el.dataset.orderKind === kind &&
          el.dataset.orderKey === key &&
          el.dataset.orderGroup === group,
      )
      ?.querySelector("[data-drag-handle]")
      ?.focus({ preventScroll: true });
  }
  function clearDrag() {
    document
      .querySelectorAll(".is-dragging,.drop-target")
      .forEach((el) => el.classList.remove("is-dragging", "drop-target"));
    document.body.classList.remove("reordering");
    drag = null;
  }
  document.addEventListener("pointerdown", (event) => {
    const handle = event.target.closest("[data-drag-handle]");
    if (!handle || event.button !== 0) return;
    const row = handle.closest("[data-order-kind]");
    event.preventDefault();
    handle.focus({ preventScroll: true });
    drag = {
      kind: row.dataset.orderKind,
      key: row.dataset.orderKey,
      group: row.dataset.orderGroup,
      x: event.clientX,
      y: event.clientY,
      pointer: event.pointerId,
      row,
      target: null,
      moved: false,
    };
    handle.setPointerCapture(event.pointerId);
  });
  document.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.pointer) return;
    if (
      !drag.moved &&
      Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 5
    )
      return;
    drag.moved = true;
    drag.row.classList.add("is-dragging");
    document.body.classList.add("reordering");
    document
      .querySelectorAll(".drop-target")
      .forEach((el) => el.classList.remove("drop-target"));
    const row = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest("[data-order-kind]");
    drag.target =
      row &&
      row.dataset.orderKind === drag.kind &&
      row.dataset.orderGroup === drag.group
        ? row.dataset.orderKey
        : null;
    if (drag.target !== null && drag.target !== drag.key)
      row.classList.add("drop-target");
    const scroller = dialog.open ? dialog : document.scrollingElement;
    const bounds = dialog.open
      ? dialog.getBoundingClientRect()
      : { top: 0, bottom: innerHeight };
    if (drag.target === null && event.clientY < bounds.top + 24)
      scroller.scrollTop -= 15;
    if (drag.target === null && event.clientY > bounds.bottom - 24)
      scroller.scrollTop += 15;
  });
  document.addEventListener("pointerup", (event) => {
    if (!drag || event.pointerId !== drag.pointer) return;
    const current = drag;
    clearDrag();
    if (current.moved && current.target !== null)
      moveOrdered(current.kind, current.key, current.target, current.group);
  });
  document.addEventListener("pointercancel", clearDrag);
  function syncSidebar() {
    const sidebar = document.getElementById("sidebar");
    const hidden = mobileQuery.matches && !sidebar.classList.contains("open");
    sidebar.inert = hidden;
    sidebar.setAttribute("aria-hidden", String(hidden));
    if (!mobileQuery.matches) {
      sidebar.classList.remove("open");
      document.querySelector(".menu-shade")?.remove();
      document.querySelector(".shell").inert = false;
    }
  }
  function toggleMenu(force) {
    if (!mobileQuery.matches) return;
    const sidebar = document.getElementById("sidebar"),
      button = document.querySelector('[data-action="menu"]');
    const open =
      force === undefined ? !sidebar.classList.contains("open") : force;
    const wasOpen = sidebar.classList.contains("open");
    sidebar.classList.toggle("open", open);
    button.setAttribute("aria-expanded", String(open));
    document.querySelector(".menu-shade")?.remove();
    document.querySelector(".shell").inert = open;
    syncSidebar();
    if (open) {
      const shade = document.createElement("button");
      shade.className = "menu-shade";
      shade.setAttribute("aria-label", t("close"));
      shade.dataset.action = "close-menu";
      app.appendChild(shade);
      sidebar.querySelector("a")?.focus();
    } else if (wasOpen) button.focus();
  }
  mobileQuery.addEventListener("change", syncSidebar);
  function switchLanguage(code) {
    if (!locales[code]) return;
    language = code;
    persist();
    generated = "";
    render();
  }
  function refocusFilter(target, attribute, value) {
    if (!target.closest(".filter-panel")) return;
    [...document.querySelectorAll(`.filter-panel [${attribute}]`)]
      .find((el) => el.getAttribute(attribute) === value)
      ?.focus({ preventScroll: true });
  }
  function cardClick(event) {
    // The whole card opens its prompt; while selecting, it toggles the checkbox instead.
    const article = event.target.closest(".prompt-card");
    if (!article || event.target.closest("label,input,select,textarea")) return;
    if (String(window.getSelection?.() || "")) return;
    const id = article.dataset.orderKey;
    const box = article.querySelector("[data-select-prompt]");
    if (!box) {
      openDetail(id);
      return;
    }
    box.checked = !box.checked;
    if (box.checked) selectedIds.add(id);
    else selectedIds.delete(id);
    article.classList.toggle("is-selected", box.checked);
    renderManagement();
  }
  document.addEventListener("click", (event) => {
    if (event.target.id === "edit-body") showVariableChoices(event.target);
    const target = event.target.closest("button,a");
    if (!target) {
      cardClick(event);
      return;
    }
    if (target.classList.contains("skip")) {
      event.preventDefault();
      document.getElementById("main-content").focus();
      return;
    }
    if (target.dataset.view) {
      reading.list = target.dataset.view === "list";
      applyReadingPreferences();
      return;
    }
    if (target.dataset.language) {
      switchLanguage(target.dataset.language);
      document
        .querySelector(`[data-language="${language}"]`)
        ?.focus({ preventScroll: true });
      return;
    }
    if (target.dataset.classificationAction) {
      const chip = target.closest("[data-order-kind]");
      if (chip) openClassification(chip.dataset.orderKind, chip.dataset.orderKey, chip.dataset.orderGroup || "", target.dataset.classificationAction);
      return;
    }
    if (target.hasAttribute("data-drag-handle")) {
      event.preventDefault();
      return;
    }
    if (target.hasAttribute("data-category")) {
      category = target.dataset.category;
      tagFilter = "";
      renderPage();
      refocusFilter(target, "data-category", category);
      return;
    }
    if (target.hasAttribute("data-filter-tag")) {
      if (route === "home") {
        // Home has no filter row; continue in the library with this tag applied.
        pendingTag = target.dataset.filterTag;
        location.hash = "library";
        return;
      }
      tagFilter = target.dataset.filterTag;
      renderPage();
      refocusFilter(target, "data-filter-tag", tagFilter);
      return;
    }
    if (target.hasAttribute("data-rename-tag")) {
      beginTagEdit(Number(target.dataset.renameTag));
      return;
    }
    if (target.hasAttribute("data-remove-tag")) {
      removeEditorTag(Number(target.dataset.removeTag));
      return;
    }
    if (target.dataset.insertVariable) {
      insertVariable(target.dataset.insertVariable);
      return;
    }
    if (target.dataset.editPrompt) {
      const p = itemById(target.dataset.editPrompt);
      if (p) openEditor(p);
      return;
    }
    if (target.dataset.deletePrompt) {
      requestDelete([target.dataset.deletePrompt]);
      return;
    }
    if (target.dataset.open) {
      openDetail(target.dataset.open);
      return;
    }
    if (target.dataset.favorite) {
      const id = target.dataset.favorite;
      state.favorites = state.favorites.includes(id)
        ? state.favorites.filter((value) => value !== id)
        : [...state.favorites, id];
      persist();
      renderPage();
      document
        .querySelector(`[data-favorite="${id}"]`)
        ?.focus({ preventScroll: true });
      const count = document.querySelector('a[href="#favorites"] .count');
      if (count) count.textContent = state.favorites.length;
      return;
    }
    switch (target.dataset.action) {
      case "commit-tag":
        commitTagInput();
        document.getElementById("edit-tags").focus();
        break;
      case "cancel-tag-edit":
        editingTagIndex = null;
        document.getElementById("edit-tags").value = "";
        renderTagEditor();
        document.getElementById("edit-tags").focus();
        break;
      case "organize":
        organizing = !arranging();
        if (!organizing) {
          managing = false;
          selectedIds.clear();
          editingClassifications = false;
        }
        renderPage();
        document
          .querySelector('[data-action="organize"]')
          ?.focus({ preventScroll: true });
        break;
      case "toggle-tags":
        tagsExpanded = !tagsExpanded;
        renderPage();
        document
          .querySelector('[data-action="toggle-tags"]')
          ?.focus({ preventScroll: true });
        break;
      case "manage-classifications":
        editingClassifications = !editingClassifications;
        renderPage();
        document
          .querySelector('[data-action="manage-classifications"]')
          ?.focus({ preventScroll: true });
        break;
      case "confirm-classification-delete":
        saveClassification(null);
        break;
      case "layout-editor":
        openLayoutEditor();
        break;
      case "apply-layout":
        applyLayout();
        break;
      case "restore-layout":
        applyLayout(true);
        break;
      case "export-source-json":
        exportEditorSource("json");
        break;
      case "export-source-md":
        exportEditorSource("md");
        break;
      case "new":
        openEditor();
        break;
      case "close":
        dialog.close();
        break;
      case "menu":
        toggleMenu();
        break;
      case "close-menu":
        toggleMenu(false);
        break;
      case "export":
        exportLibrary();
        break;
      case "import":
        document.getElementById("import-file").click();
        break;
      case "reset":
        query = "";
        category = "";
        tagFilter = "";
        sort = "recommended";
        renderPage();
        break;
      case "copy-detail":
        copy(core.fillVariables(selected.body, variables), document.getElementById("copy-feedback"));
        break;
      case "edit":
        openEditor(selected);
        break;
      case "duplicate":
        openEditor(
          { ...selected, body: core.fillVariables(selected.body, variables) },
          true,
        );
        break;
      case "manage":
        managing = !managing;
        if (!managing) selectedIds.clear();
        renderGrid();
        break;
      case "select-visible":
        filteredItems().forEach((p) => selectedIds.add(p.id));
        renderGrid();
        break;
      case "clear-selection":
        selectedIds.clear();
        renderGrid();
        break;
      case "delete-selected":
        requestDelete([...selectedIds]);
        break;
      case "review-duplicates":
        duplicateIds.clear();
        openDuplicates();
        break;
      case "select-extra-copies":
        duplicateIds.clear();
        core.findDuplicateGroups(items(), duplicateMode).forEach((group) => {
          const keep = group.find((p) => state.favorites.includes(p.id)) || group[0];
          group.forEach((p) => { if (p.id !== keep.id) duplicateIds.add(p.id); });
        });
        openDuplicates();
        break;
      case "delete-duplicates": {
        const groups = core.findDuplicateGroups(items(), duplicateMode);
        const currentIds = new Set(groups.flat().map((p) => p.id));
        if ([...duplicateIds].some((id) => !currentIds.has(id) || JSON.stringify(itemById(id)) !== duplicateSnapshot.get(id))) {
          duplicateIds.clear();
          openDuplicates();
          document.getElementById("duplicate-error").textContent = t("staleEditor");
          break;
        }
        if (groups.some((group) => group.every((p) => duplicateIds.has(p.id)))) {
          document.getElementById("duplicate-error").textContent = t("keepOne");
          break;
        }
        requestDelete([...duplicateIds]);
        break;
      }
      case "save-anyway":
        saveEditor(document.getElementById("editor-form"), true);
        break;
      case "delete":
        requestDelete([selected.id]);
        break;
      case "confirm-delete":
        deletePending();
        break;
      case "undo":
        undoDeletion();
        break;
      case "copy-studio":
        if (generated) copy(generated);
        break;
      case "save-studio":
        if (!generated) break;
        openEditor(
          {
            title: draft.goal.trim().slice(0, 160),
            description: "",
            body: generated,
            category: category || categoryOptions()[0] || "",
            tags: [],
          },
          true,
        );
        break;
      case "clear-studio":
        draft = {};
        generated = "";
        try {
          localStorage.removeItem("myprompt.studio");
        } catch (_) {}
        renderPage();
        break;
    }
  });
  document.addEventListener("input", (event) => {
    const el = event.target;
    if (el.id === "edit-body" && !event.isComposing) showVariableChoices(el);
    if (el.id === "search") {
      query = el.value;
      renderGrid();
    }
    if (el.dataset.variable) {
      variables[el.dataset.variable] = el.value;
      updateDetail();
    }
    if (el.dataset.studio) {
      draft[el.dataset.studio] = el.type === "checkbox" ? el.checked : el.value;
      const status = document.getElementById("draft-status");
      let message = t("draftSaved");
      try {
        localStorage.setItem("myprompt.studio", JSON.stringify(draft));
      } catch (_) {
        message = t("storageError");
      }
      if (status.textContent !== message) status.textContent = message;
      updateStudio();
    }
  });
  document.addEventListener("change", (event) => {
    if (event.target.matches("[data-select-prompt]")) {
      const id = event.target.dataset.selectPrompt;
      if (event.target.checked) selectedIds.add(id); else selectedIds.delete(id);
      event.target.closest(".prompt-card").classList.toggle("is-selected", event.target.checked);
      renderManagement();
    }
    if (event.target.matches("[data-duplicate-id]")) {
      const id = event.target.dataset.duplicateId;
      if (event.target.checked) duplicateIds.add(id); else duplicateIds.delete(id);
      updateDuplicateSelection();
    }
    if (event.target.id === "duplicate-mode") {
      duplicateMode = event.target.value;
      duplicateIds.clear();
      openDuplicates();
      document.getElementById("duplicate-mode").focus();
    }
    if (event.target.id === "source-format")
      changeSourceFormat(event.target.value);
    if (event.target.id === "text-size" && Object.hasOwn(textSizes, event.target.value)) {
      reading.size = event.target.value;
      applyReadingPreferences();
    }
    if (event.target.id === "language-select") {
      switchLanguage(event.target.value);
      document.getElementById("language-select")?.focus({ preventScroll: true });
    }
    if (event.target.id === "sort") {
      sort = event.target.value;
      renderGrid();
    }
    if (event.target.id === "import-file") importLibrary(event.target.files[0]);
  });
  document.addEventListener("submit", (event) => {
    if (event.target.id === "classification-form") {
      event.preventDefault();
      saveClassification(document.getElementById("classification-name").value);
    }
    if (event.target.id === "editor-form") {
      event.preventDefault();
      saveEditor(event.target);
    }
    if (event.target.id === "studio-form") {
      event.preventDefault();
      if (!generated) {
        document.getElementById("studio-goal").focus();
        return;
      }
      const output = document.getElementById("studio-result");
      output.focus({ preventScroll: true });
      output.scrollIntoView({ block: "start" });
    }
  });
  document.addEventListener("compositionend", (event) => {
    if (event.target.id === "edit-body") showVariableChoices(event.target);
  });
  document.addEventListener("keyup", (event) => {
    if (event.target.id === "edit-body" && !event.isComposing &&
        ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key))
      showVariableChoices(event.target);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !event.isComposing &&
        (event.target.id === "edit-body" || event.target.dataset.insertVariable)) {
      const group = document.getElementById("variable-suggestions");
      if (!group.hidden) {
        event.preventDefault();
        group.hidden = true;
        document.getElementById("edit-body").focus();
        return;
      }
    }
    if (
      event.target.hasAttribute("data-drag-handle") &&
      event.altKey &&
      ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)
    ) {
      event.preventDefault();
      const row = event.target.closest("[data-order-kind]"),
        { orderKind: kind, orderKey: key, orderGroup: group } = row.dataset;
      const sequence =
          kind === "prompt"
            ? filteredItems().map((p) => p.id)
            : sequenceFor(kind, group),
        index = sequence.indexOf(key),
        step = ["ArrowLeft", "ArrowUp"].includes(event.key) ? -1 : 1;
      if (sequence[index + step] !== undefined)
        moveOrdered(kind, key, sequence[index + step], group);
      return;
    }

    if (
      event.target.id === "edit-tags" &&
      !event.isComposing &&
      event.keyCode !== 229 &&
      ["Enter", ",", "，", "、"].includes(event.key)
    ) {
      event.preventDefault();
      commitTagInput();
      return;
    }
    if (
      event.target.id === "edit-tags" &&
      event.key === "Escape" &&
      editingTagIndex !== null
    ) {
      event.preventDefault();
      editingTagIndex = null;
      event.target.value = "";
      renderTagEditor();
      return;
    }
    if (
      event.key === "/" &&
      !dialog.open &&
      !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)
    ) {
      const search = document.getElementById("search");
      if (search) {
        event.preventDefault();
        search.focus();
      }
    }
    if (event.key === "Escape") toggleMenu(false);
  });
  window.addEventListener("hashchange", () => {
    if (location.hash === "#main-content") {
      document.getElementById("main-content").focus();
      return;
    }
    route = readRoute();
    category =
      new URLSearchParams(location.hash.split("?")[1] || "").get("category") ||
      "";
    tagFilter = route === "home" ? "" : pendingTag;
    pendingTag = "";
    query = "";
    selectedIds.clear();
    managing = false;
    if (dialog.open) dialog.close();
    render();
    window.scrollTo(0, 0);
  });
  window.addEventListener("resize", syncFilters);
  // Other tabs may add prompts; read their state before subsequent edits.
  window.addEventListener("storage", (event) => {
    if (event.key === deleteBackupKey) { renderManagement(); return; }
    if (event.key !== core.storageKey || !event.newValue) return;
    try {
      const fresh = {
        ...JSON.parse(event.newValue),
        ...core.parseDocument(event.newValue),
      };
      if (!Array.isArray(fresh.favorites)) return;
      state = fresh;
      language = locales[fresh.language] ? fresh.language : language;
      if (!dialog.open) render();
    } catch (_) {}
  });
  render();
  if (
    "serviceWorker" in navigator &&
    location.protocol !== "file:" &&
    location.hostname !== "localhost" &&
    location.hostname !== "127.0.0.1"
  )
    navigator.serviceWorker.register("./sw.js").catch(() => {});
})();
