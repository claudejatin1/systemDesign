// Small helpers shared by the DDIA pages.
window.DK = (() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NS = "http://www.w3.org/2000/svg";
  const svgEl = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const log = (box, html, cls = "") => { const d = document.createElement("div"); d.className = cls; d.innerHTML = html; box.prepend(d); while (box.children.length > 80) box.lastChild.remove(); };
  const fmt = n => Math.round(n).toLocaleString();
  const bytes = b => { const U = ["B", "KB", "MB", "GB", "TB", "PB", "EB"]; let i = 0; while (b >= 1000 && i < U.length - 1) { b /= 1000; i++; } return +b.toPrecision(3) + " " + U[i]; };
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // Multiple-choice drill: items [{q, a, why, opts?}], default opts, element ids {q, opts, note, score, next}.
  const drill = (items, opts, ids, asCode = false) => {
    let order = shuffle(items), i = 0, right = 0, seen = 0, answered = false;
    const show = () => {
      const it = order[i % order.length]; answered = false;
      $(ids.q)[asCode ? "textContent" : "innerHTML"] = it.q; $(ids.note).textContent = "";
      $(ids.opts).innerHTML = (it.opts || opts).map(o => `<button class="btn">${o}</button>`).join("");
      $$("button", $(ids.opts)).forEach(b => b.onclick = () => {
        if (answered) return; answered = true; seen++;
        const ok = b.textContent === it.a; if (ok) right++;
        b.classList.add(ok ? "on" : "bad");
        $(ids.note).innerHTML = (ok ? "✅ " : `❌ It's <b>${it.a}</b>. `) + it.why;
        $(ids.score).textContent = `${right}/${seen} correct`;
      });
    };
    $(ids.next).onclick = () => { i++; show(); };
    show();
  };
  const toggleGroup = (btns, onPick) => btns.forEach(b => b.onclick = () => { btns.forEach(x => x.classList.toggle("on", x === b)); onPick(b); });
  return { $, $$, svgEl, sleep, log, fmt, bytes, shuffle, drill, toggleGroup };
})();
