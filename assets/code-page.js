// Code example page: shows one example (code.html?id=...) or the list of all examples.
// JavaScript examples can be run in a sandboxed frame; output appears below the code.
(function () {
  const EX = window.CODE_EXAMPLES || {};
  const root = document.getElementById("cx");
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const SOURCES = [
    { re: /^chapter-(\d+)$/, label: n => `System Design · Chapter ${n}`, group: "System Design Interview" },
    { re: /^ddia-(\d+)$/, label: n => `DDIA · Chapter ${n}`, group: "Designing Data-Intensive Applications" },
    { re: /^notes-(.+)$/, label: n => `Notes · ${({ fundamentals: "Fundamentals", lld: "Low-level design", "interview-prep": "Interview prep" })[n] || n}`, group: "Notes" }
  ];
  function where(id) {
    const m = id.match(/^(.*)-(s\d+)$/);
    const page = m ? m[1] : id, sec = m ? m[2] : "";
    for (const s of SOURCES) { const mm = page.match(s.re); if (mm) return { page, sec, label: s.label(mm[1]), group: s.group }; }
    return { page, sec, label: page, group: "Other" };
  }

  // ---- tiny syntax highlighter (JS, Python, SQL, Java, Lua) ----
  const KW = {
    js: "const let var function return if else for while do of in new class extends super this async await yield try catch finally throw break continue switch case default typeof instanceof null undefined true false import export from static get set delete",
    python: "def return if elif else for while in not and or is None True False class import from as with try except finally raise lambda yield pass break continue global nonlocal async await",
    sql: "select from where and or not insert into values update set delete create table index on primary key references join left right inner outer group by order having limit as with recursive union all distinct begin commit rollback for returning null is in exists case when then end default unique foreign check serial int integer text varchar timestamp bigint",
    java: "public private protected class interface extends implements static final void return if else for while new this super try catch finally throw throws int long boolean double String null true false synchronized abstract enum import package",
    lua: "local function return if then else elseif end for do while in and or not nil true false"
  };
  function highlight(code, lang) {
    const words = new Set((KW[lang] || KW.js).split(" "));
    const ci = lang === "sql";
    const lineC = lang === "python" ? "#" : lang === "sql" || lang === "lua" ? "--" : "//";
    let out = "", i = 0;
    while (i < code.length) {
      const rest = code.slice(i);
      let m;
      if (rest.startsWith(lineC) || (lang === "sql" && rest.startsWith("--"))) {
        const end = code.indexOf("\n", i); const t = end < 0 ? rest : code.slice(i, end);
        out += `<span class="tk-c">${esc(t)}</span>`; i += t.length; continue;
      }
      if (lang !== "python" && lang !== "sql" && lang !== "lua" && rest.startsWith("/*")) {
        const end = code.indexOf("*/", i + 2); const t = end < 0 ? rest : code.slice(i, end + 2);
        out += `<span class="tk-c">${esc(t)}</span>`; i += t.length; continue;
      }
      if ((m = rest.match(/^("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)/))) {
        out += `<span class="tk-s">${esc(m[0])}</span>`; i += m[0].length; continue;
      }
      if ((m = rest.match(/^\d[\d_]*(\.\d+)?(e\d+)?n?/i)) && !/[\w$]/.test(code[i - 1] || "")) {
        out += `<span class="tk-n">${esc(m[0])}</span>`; i += m[0].length; continue;
      }
      if ((m = rest.match(/^[A-Za-z_$][\w$]*/))) {
        const w = m[0], isKw = words.has(ci ? w.toLowerCase() : w);
        const isFn = !isKw && /^\s*\(/.test(code.slice(i + w.length));
        out += isKw ? `<span class="tk-k">${w}</span>` : isFn ? `<span class="tk-f">${w}</span>` : w;
        i += w.length; continue;
      }
      out += esc(code[i]); i++;
    }
    return out;
  }

  // ---- sandboxed runner ----
  let frame = null;
  function run(code, outEl) {
    outEl.innerHTML = '<span class="dim">Running…</span>';
    if (frame) frame.remove();
    frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts");
    frame.style.display = "none";
    const token = Math.random().toString(36).slice(2);
    let lines = [], done = false;
    const flush = () => { outEl.innerHTML = lines.join("\n") || '<span class="dim">(no output)</span>'; };
    function onMsg(e) {
      if (e.source !== frame.contentWindow || !e.data || e.data.token !== token) return;
      if (e.data.type === "log") { lines.push(e.data.err ? `<span class="err">${esc(e.data.text)}</span>` : esc(e.data.text)); flush(); }
      if (e.data.type === "done") { done = true; if (!lines.length) flush(); window.removeEventListener("message", onMsg); }
    }
    window.addEventListener("message", onMsg);
    setTimeout(() => { if (!done) { lines.push('<span class="err">Stopped after 8 seconds.</span>'); flush(); window.removeEventListener("message", onMsg); frame && frame.remove(); } }, 8000);
    const boot = `
      const T = ${JSON.stringify(token)};
      const fmt = v => typeof v === "string" ? v : (() => { try { return JSON.stringify(v, (k, x) => typeof x === "bigint" ? x.toString() + "n" : x instanceof Map ? Object.fromEntries(x) : x instanceof Set ? [...x] : x); } catch { return String(v); } })();
      const send = (text, err) => parent.postMessage({ token: T, type: "log", text, err }, "*");
      console.log = console.info = (...a) => send(a.map(fmt).join(" "));
      console.warn = console.error = (...a) => send(a.map(fmt).join(" "), true);
      console.table = rows => send(fmt(rows));
      window.onerror = (m) => { send("Error: " + m, true); };
      window.onunhandledrejection = e => send("Error: " + (e.reason && e.reason.message || e.reason), true);
    `;
    const user = `(async () => {\n${code}\n})().catch(e => console.error("Error: " + (e && e.message || e))).finally(() => setTimeout(() => parent.postMessage({ token: T, type: "done" }, "*"), 30));`;
    frame.srcdoc = `<!DOCTYPE html><script>${boot}<\/script><script>${user.replace(/<\/script/gi, "<\\/script")}<\/script>`;
    document.body.appendChild(frame);
  }

  function renderOne(id, ex) {
    const w = where(id);
    const ids = Object.keys(EX), k = ids.indexOf(id);
    const prev = ids[k - 1], next = ids[k + 1];
    const lang = ex.lang || "js", runnable = lang === "js";
    document.title = `${ex.title} · Code example`;
    root.innerHTML = `
      <div class="cx-crumb"><a href="${w.page}.html${w.sec ? "#" + w.sec : ""}">← ${esc(w.label)}${ex.section ? " · " + esc(ex.section) : ""}</a></div>
      <h1>💻 ${esc(ex.title)}</h1>
      <div class="cx-intro">${ex.intro || ""}</div>
      ${(ex.blocks || [{ lang, code: ex.code }]).map((b, i) => `
      <div class="cx-box">
        <div class="cx-head"><span class="lang">${esc(b.label || b.lang || lang)}</span>
          ${(b.lang || lang) === "js" ? `<button class="btn primary" data-run="${i}">▶ Run</button><button class="btn" data-edit="${i}">✎ Edit</button>` : ""}
          <button class="btn" data-copy="${i}">Copy</button></div>
        <pre class="cx-code" id="code${i}">${highlight(b.code.replace(/\s+$/, ""), b.lang || lang)}</pre>
        ${(b.lang || lang) === "js" ? `<pre class="cx-out" id="out${i}"><span class="dim">Press ▶ Run to see the output.</span></pre>` : ""}
      </div>`).join("")}
      ${ex.takeaways && ex.takeaways.length ? `<h2>Key points</h2><ul class="cx-take">${ex.takeaways.map(t => `<li>${t}</li>`).join("")}</ul>` : ""}
      <div class="cx-nav">
        ${prev ? `<a class="btn" href="code.html?id=${prev}">← ${esc(EX[prev].title)}</a>` : "<span></span>"}
        <a class="btn" href="${w.page}.html${w.sec ? "#" + w.sec : ""}">Back to the lesson</a>
        ${next ? `<a class="btn" href="code.html?id=${next}">${esc(EX[next].title)} →</a>` : "<span></span>"}
      </div>`;
    const blocks = ex.blocks || [{ lang, code: ex.code }];
    const src = i => document.getElementById("code" + i).innerText;
    root.querySelectorAll("[data-run]").forEach(b => b.onclick = () => run(src(+b.dataset.run), document.getElementById("out" + b.dataset.run)));
    root.querySelectorAll("[data-copy]").forEach(b => b.onclick = async () => {
      try { await navigator.clipboard.writeText(src(+b.dataset.copy)); b.textContent = "Copied ✓"; } catch { b.textContent = "Select and copy"; }
      setTimeout(() => (b.textContent = "Copy"), 1500);
    });
    root.querySelectorAll("[data-edit]").forEach(b => b.onclick = () => {
      const pre = document.getElementById("code" + b.dataset.edit);
      const on = pre.getAttribute("contenteditable") === "true";
      if (on) { pre.innerHTML = highlight(pre.innerText, blocks[+b.dataset.edit].lang || lang); pre.removeAttribute("contenteditable"); b.textContent = "✎ Edit"; }
      else { pre.textContent = pre.innerText; pre.setAttribute("contenteditable", "true"); pre.setAttribute("spellcheck", "false"); pre.focus(); b.textContent = "✓ Done editing"; }
    });
  }

  function renderList() {
    const groups = {};
    Object.entries(EX).forEach(([id, ex]) => {
      const w = where(id);
      ((groups[w.group] = groups[w.group] || {})[w.label] = groups[w.group][w.label] || []).push([id, ex]);
    });
    root.innerHTML = `<h1>💻 Code examples</h1><p class="cx-intro">${Object.keys(EX).length} short, runnable examples that go with the lessons. Most are JavaScript you can run and edit right in the page.</p>` +
      Object.entries(groups).map(([g, byLabel]) => `<h2>${esc(g)}</h2><div class="cx-list">` +
        Object.entries(byLabel).map(([label, items]) => `<h3>${esc(label)}</h3>` +
          items.map(([id, ex]) => `<a href="code.html?id=${id}">${esc(ex.title)}</a>`).join("")).join("") + "</div>").join("");
  }

  const id = new URLSearchParams(location.search).get("id");
  if (id && EX[id]) renderOne(id, EX[id]);
  else renderList();
})();
