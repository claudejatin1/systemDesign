// "Read full" reader: shows the user's own PDF copy of a book at a section's start page.
// The PDF stays in this browser (IndexedDB). Nothing is uploaded; the site holds no book text.
import * as pdfjsLib from "./vendor/pdfjs/pdf.min.mjs";
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL("./vendor/pdfjs/pdf.worker.min.mjs", import.meta.url).href;

const BOOKS = {
  sdi: { name: "System Design Interview (Vol. 1)", back: n => `chapter-${n}.html` },
  ddia: { name: "Designing Data-Intensive Applications", back: n => `ddia-${n}.html` }
};
const $ = s => document.querySelector(s);
const q = new URLSearchParams(location.search);
const book = BOOKS[q.get("book")] ? q.get("book") : "sdi";
const ch = q.get("ch") || "1", sec = q.get("s") || "1";
const suggested = Math.max(1, parseInt(q.get("page"), 10) || 1);
const title = q.get("title") || "";
const FIX_KEY = "sd-reader-fixes-v1";

// ---- small IndexedDB wrapper ----
function db() {
  return new Promise((res, rej) => {
    const r = indexedDB.open("sd-reader", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("pdfs");
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function idb(mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const tx = d.transaction("pdfs", mode), st = tx.objectStore("pdfs");
    const r = fn(st);
    tx.oncomplete = () => res(r && r.result);
    tx.onerror = () => rej(tx.error);
  });
}
const getPdf = () => idb("readonly", st => st.get(book));
const putPdf = rec => idb("readwrite", st => st.put(rec, book));

// ---- per-section page corrections (saved locally) ----
const fixKey = `${book}:${ch}:${sec}`;
const fixes = () => { try { return JSON.parse(localStorage.getItem(FIX_KEY)) || {}; } catch { return {}; } };
function setFix(p) { const f = fixes(); if (p == null) delete f[fixKey]; else f[fixKey] = p; localStorage.setItem(FIX_KEY, JSON.stringify(f)); }
const startPage = () => fixes()[fixKey] || suggested;

// ---- header ----
document.title = `${title || "Read full"} · ${BOOKS[book].name}`;
$("#rdTitle").firstChild.textContent = title ? `📖 ${title}` : "📖 Read full";
$("#rdSub").innerHTML = `${BOOKS[book].name} · Chapter ${ch} · <a href="${BOOKS[book].back(ch)}#s${sec}">back to lesson</a>`;
$("#rdPickTitle").textContent = `Choose your copy of “${BOOKS[book].name}”`;

let doc = null, scale = parseFloat(localStorage.getItem("sd-reader-zoom")) || 0, first = 1, last = 0, observer = null;

function showPicker(err) {
  $("#rdPick").classList.remove("hidden");
  $("#rdView").classList.add("hidden");
  $("#rdPickErr").textContent = err || "";
}

async function openBlob(blob) {
  const data = new Uint8Array(await blob.arrayBuffer());
  doc = await pdfjsLib.getDocument({ data }).promise;
  $("#rdPick").classList.add("hidden");
  $("#rdView").classList.remove("hidden");
  $("#rdOf").textContent = `of ${doc.numPages}`;
  $("#rdNum").max = doc.numPages;
  goTo(startPage());
}

function fitScale(page) {
  const w = Math.min($("#rdView").clientWidth || window.innerWidth, 960) - 24;
  const base = page.getViewport({ scale: 1 }).width;
  return (w / base) * (scale || 1);
}

async function renderPage(n) {
  const page = await doc.getPage(n);
  const vp = page.getViewport({ scale: fitScale(page) });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const c = document.createElement("canvas");
  c.className = "rd-page"; c.dataset.page = n;
  c.width = Math.floor(vp.width * dpr); c.height = Math.floor(vp.height * dpr);
  c.style.width = `${Math.floor(vp.width)}px`;
  await page.render({ canvasContext: c.getContext("2d"), viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null }).promise;
  return c;
}

let busy = false;
async function appendMore(count = 2) {
  if (busy || !doc || last >= doc.numPages) return;
  busy = true;
  for (let i = 0; i < count && last < doc.numPages; i++) {
    last++;
    $("#rdPages").appendChild(await renderPage(last));
    observer.observe($("#rdPages").lastChild);
  }
  $("#rdMsg").textContent = last >= doc.numPages ? "End of book." : "";
  busy = false;
}

async function goTo(n) {
  n = Math.min(Math.max(1, n | 0), doc.numPages);
  first = n; last = n - 1;
  $("#rdPages").innerHTML = "";
  $("#rdNum").value = n;
  if (observer) observer.disconnect();
  // Track the page in view, and load further pages when the last one comes into view.
  observer = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const p = +e.target.dataset.page;
    $("#rdNum").value = p;
    if (p === last) appendMore(2);
  }), { rootMargin: "0px 0px 400px 0px" });
  $("#rdMsg").textContent = "Loading…";
  await appendMore(3);
  window.scrollTo({ top: 0 });
}

const current = () => parseInt($("#rdNum").value, 10) || first;
$("#rdPrev").onclick = () => doc && goTo(current() - 1);
$("#rdNext").onclick = () => doc && goTo(current() + 1);
$("#rdNum").onchange = () => doc && goTo(current());
$("#rdZoomIn").onclick = () => { scale = Math.min((scale || 1) + 0.25, 3); localStorage.setItem("sd-reader-zoom", scale); doc && goTo(current()); };
$("#rdZoomOut").onclick = () => { scale = Math.max((scale || 1) - 0.25, 0.5); localStorage.setItem("sd-reader-zoom", scale); doc && goTo(current()); };
$("#rdFix").onclick = () => { setFix(current()); $("#rdFix").textContent = `📌 Saved: section starts on page ${current()}`; };
$("#rdReset").onclick = () => { setFix(null); goTo(suggested); };
$("#rdSwap").onclick = () => showPicker();
document.addEventListener("keydown", e => {
  if (!doc || e.target.tagName === "INPUT") return;
  if (e.key === "ArrowLeft") goTo(current() - 1);
  if (e.key === "ArrowRight") goTo(current() + 1);
});

async function useFile(file) {
  if (!file) return;
  if (!/pdf$/i.test(file.type) && !/\.pdf$/i.test(file.name)) return showPicker("That file isn't a PDF.");
  try {
    await openBlob(file);
    await putPdf({ name: file.name, size: file.size, blob: file, saved: Date.now() });
  } catch (err) {
    showPicker("Couldn't open that PDF: " + (err && err.message || err));
  }
}
$("#rdFile").onchange = e => useFile(e.target.files[0]);
const drop = $("#rdDrop");
drop.addEventListener("dragover", e => { e.preventDefault(); drop.style.borderColor = "var(--accent)"; });
drop.addEventListener("dragleave", () => { drop.style.borderColor = ""; });
drop.addEventListener("drop", e => { e.preventDefault(); drop.style.borderColor = ""; useFile(e.dataTransfer.files[0]); });

(async () => {
  try {
    const rec = await getPdf();
    if (rec && rec.blob) await openBlob(rec.blob); else showPicker();
  } catch (err) {
    showPicker("Your browser blocked local storage, so the PDF can't be remembered. You can still choose it each time.");
  }
})();
