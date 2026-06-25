"use strict";

/* ---------- State ---------- */
let nextId = 1;
const items = new Map(); // id -> { id, name, status, markdown, error, ms, file?, url? }
let activeId = null;
const MAX_CONCURRENT = 3;
let running = 0;
const pending = [];

const $ = (sel) => document.querySelector(sel);

/* ---------- Settings (localStorage) ---------- */
const settings = {
  describeImages: false,
  apiKey: "",
  model: "gpt-4o",
  prompt: "",
};
function loadSettings() {
  try {
    Object.assign(settings, JSON.parse(localStorage.getItem("markaynthing") || "{}"));
  } catch (_) {}
  $("#describeImages").checked = settings.describeImages;
  $("#apiKey").value = settings.apiKey;
  $("#model").value = settings.model;
  $("#prompt").value = settings.prompt;
}
function saveSettings() {
  settings.describeImages = $("#describeImages").checked;
  settings.apiKey = $("#apiKey").value.trim();
  settings.model = $("#model").value.trim();
  settings.prompt = $("#prompt").value;
  localStorage.setItem("markaynthing", JSON.stringify(settings));
}

/* ---------- Theme ---------- */
function loadTheme() {
  const t = localStorage.getItem("markaynthing-theme") || "dark";
  document.documentElement.dataset.theme = t;
}
$("#themeBtn").addEventListener("click", () => {
  const cur = document.documentElement.dataset.theme;
  const next = cur === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  localStorage.setItem("markaynthing-theme", next);
});

/* ---------- Toast ---------- */
let toastTimer;
function toast(msg, kind = "") {
  const el = $("#toast");
  el.textContent = msg;
  el.className = "toast " + kind;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 2600);
}

/* ---------- Queue rendering ---------- */
function renderQueue() {
  const ul = $("#queue");
  ul.innerHTML = "";
  for (const it of items.values()) {
    const li = document.createElement("li");
    li.className = "q-item" + (it.id === activeId ? " active" : "");
    li.dataset.status = it.status;
    li.innerHTML = `
      <span class="q-dot"></span>
      <span class="q-name" title="${escapeAttr(it.name)}">${escapeHtml(it.name)}</span>
      <span class="q-meta">${it.status === "done" ? it.ms + "ms" : it.status}</span>
      <button class="q-remove" title="Remove">✕</button>`;
    li.addEventListener("click", (e) => {
      if (e.target.closest(".q-remove")) {
        removeItem(it.id);
        return;
      }
      selectItem(it.id);
    });
    ul.appendChild(li);
  }
  const hasDone = [...items.values()].some((i) => i.status === "done");
  $("#downloadAllBtn").disabled = !hasDone;
  $("#clearBtn").disabled = items.size === 0;
}

function removeItem(id) {
  items.delete(id);
  if (activeId === id) {
    activeId = null;
    showViewer(null);
  }
  renderQueue();
}

/* ---------- Viewer ---------- */
function selectItem(id) {
  activeId = id;
  showViewer(items.get(id));
  renderQueue();
}

function showViewer(it) {
  const empty = $("#emptyState");
  if (!it) {
    empty.hidden = false;
    $("#vTitle").textContent = "No file selected";
    $("#vMeta").textContent = "";
    $("#rawPane").querySelector("code").textContent = "";
    $("#previewPane").innerHTML = "";
    $("#copyBtn").disabled = $("#downloadBtn").disabled = true;
    return;
  }
  empty.hidden = true;
  $("#vTitle").textContent = it.name;
  if (it.status === "error") {
    $("#vMeta").textContent = "✕ failed";
    $("#rawPane").querySelector("code").textContent = it.error || "Conversion failed.";
    $("#previewPane").innerHTML = `<p style="color:var(--bad)">${escapeHtml(it.error || "Conversion failed.")}</p>`;
    $("#copyBtn").disabled = $("#downloadBtn").disabled = true;
    return;
  }
  if (it.status !== "done") {
    $("#vMeta").textContent = it.status + "…";
    $("#rawPane").querySelector("code").textContent = "";
    $("#previewPane").innerHTML = "";
    $("#copyBtn").disabled = $("#downloadBtn").disabled = true;
    return;
  }
  $("#vMeta").textContent = `${it.markdown.length.toLocaleString()} chars · ${it.ms}ms`;
  $("#rawPane").querySelector("code").textContent = it.markdown;
  const html = DOMPurify.sanitize(marked.parse(it.markdown));
  $("#previewPane").innerHTML = html;
  $("#copyBtn").disabled = $("#downloadBtn").disabled = false;
}

/* ---------- Conversion ---------- */
function enqueueFile(file) {
  const id = nextId++;
  items.set(id, { id, name: file.name, status: "pending", file });
  pending.push(id);
  renderQueue();
  if (activeId === null) selectItem(id);
  pump();
}
function enqueueUrl(url) {
  const id = nextId++;
  let name;
  try { name = new URL(url).hostname + ".md"; } catch { name = "url.md"; }
  items.set(id, { id, name, status: "pending", url });
  pending.push(id);
  renderQueue();
  if (activeId === null) selectItem(id);
  pump();
}

function pump() {
  while (running < MAX_CONCURRENT && pending.length) {
    const id = pending.shift();
    convertItem(id);
  }
}

async function convertItem(id) {
  const it = items.get(id);
  if (!it) return;
  running++;
  it.status = "converting";
  renderQueue();
  if (activeId === id) showViewer(it);

  const fd = new FormData();
  if (it.file) fd.append("file", it.file);
  if (it.url) fd.append("url", it.url);
  saveSettings();
  if (settings.describeImages && settings.apiKey) {
    fd.append("openai_api_key", settings.apiKey);
    if (settings.model) fd.append("llm_model", settings.model);
    if (settings.prompt) fd.append("llm_prompt", settings.prompt);
  }

  try {
    const resp = await fetch("/api/convert", { method: "POST", body: fd });
    if (!resp.ok) {
      let msg = `HTTP ${resp.status}`;
      try { msg = (await resp.json()).detail || msg; } catch {}
      throw new Error(msg);
    }
    const data = await resp.json();
    it.markdown = data.markdown || "";
    it.ms = data.ms || 0;
    if (data.success) {
      it.status = "done";
      it.name = data.filename || it.name;
    } else {
      it.status = "error";
      it.error = data.error || "Conversion failed.";
    }
  } catch (err) {
    it.status = "error";
    it.error = err.message;
    toast(`${it.name}: ${err.message}`, "error");
  } finally {
    running--;
    renderQueue();
    if (activeId === id) showViewer(it);
    pump();
  }
}

/* ---------- Downloads ---------- */
function downloadBlob(blob, filename) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function mdName(name) {
  return name.replace(/\.[^.]+$/, "") + ".md";
}

$("#downloadBtn").addEventListener("click", () => {
  const it = items.get(activeId);
  if (!it || it.status !== "done") return;
  downloadBlob(new Blob([it.markdown], { type: "text/markdown" }), mdName(it.name));
});

$("#downloadAllBtn").addEventListener("click", async () => {
  const done = [...items.values()].filter((i) => i.status === "done");
  if (!done.length) return;
  const zip = new JSZip();
  const used = new Set();
  for (const it of done) {
    let n = mdName(it.name);
    let i = 1;
    while (used.has(n)) n = mdName(it.name).replace(/\.md$/, `-${i++}.md`);
    used.add(n);
    zip.file(n, it.markdown);
  }
  const blob = await zip.generateAsync({ type: "blob" });
  downloadBlob(blob, "markaynthing.zip");
  toast(`Zipped ${done.length} file${done.length > 1 ? "s" : ""}`, "good");
});

$("#copyBtn").addEventListener("click", async () => {
  const it = items.get(activeId);
  if (!it) return;
  await navigator.clipboard.writeText(it.markdown);
  toast("Copied to clipboard", "good");
});

$("#clearBtn").addEventListener("click", () => {
  items.clear();
  activeId = null;
  pending.length = 0;
  showViewer(null);
  renderQueue();
});

/* ---------- View mode ---------- */
$("#viewMode").addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  $("#viewMode").querySelectorAll("button").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  $("#viewerBody").className = "viewer-body mode-" + btn.dataset.mode;
});

/* ---------- Input wiring ---------- */
const dz = $("#dropzone");
$("#browseBtn").addEventListener("click", () => $("#fileInput").click());
dz.addEventListener("click", (e) => { if (!e.target.closest(".link-btn")) $("#fileInput").click(); });
dz.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") $("#fileInput").click(); });
$("#fileInput").addEventListener("change", (e) => {
  [...e.target.files].forEach(enqueueFile);
  e.target.value = "";
});
["dragenter", "dragover"].forEach((ev) =>
  dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add("dragover"); })
);
["dragleave", "drop"].forEach((ev) =>
  dz.addEventListener(ev, (e) => { e.preventDefault(); if (ev === "drop" || e.target === dz) dz.classList.remove("dragover"); })
);
dz.addEventListener("drop", (e) => {
  [...e.dataTransfer.files].forEach(enqueueFile);
});

function addUrl() {
  const url = $("#urlInput").value.trim();
  if (!url) return;
  enqueueUrl(url);
  $("#urlInput").value = "";
}
$("#urlBtn").addEventListener("click", addUrl);
$("#urlInput").addEventListener("keydown", (e) => { if (e.key === "Enter") addUrl(); });

/* ---------- Settings drawer ---------- */
function openSettings() { $("#settings").hidden = false; $("#overlay").hidden = false; }
function closeSettings() { saveSettings(); $("#settings").hidden = true; $("#overlay").hidden = true; }
$("#settingsBtn").addEventListener("click", openSettings);
$("#closeSettings").addEventListener("click", closeSettings);
$("#overlay").addEventListener("click", closeSettings);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("#settings").hidden) closeSettings();
});
["describeImages", "apiKey", "model", "prompt"].forEach((id) =>
  $("#" + id).addEventListener("change", saveSettings)
);

/* ---------- Helpers ---------- */
function escapeHtml(s) {
  return s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
}
function escapeAttr(s) {
  return escapeHtml(s).replace(/"/g, "&quot;");
}

/* ---------- Init ---------- */
loadTheme();
loadSettings();
renderQueue();
showViewer(null);
