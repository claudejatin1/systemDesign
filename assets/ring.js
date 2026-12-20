// Shared hash-ring helpers for chapters 5 and 6.
(() => {
  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const COLORS = ["#6366f1", "#10a36b", "#d9443b", "#c98a07", "#0ea5e9", "#a855f7", "#e0679a", "#14b8a6"];

  // FNV-1a 32-bit with a final avalanche step so similar strings spread around the ring.
  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
    return h >>> 0;
  }
  const MAX = 2 ** 32;

  // servers: [{ name, vnodes, deg? }] (deg pins a single-node server for tidy demos) -> sorted points [{ pos, server, label }]
  function points(servers) {
    const pts = [];
    servers.forEach(s => {
      const n = s.vnodes || 1;
      for (let i = 0; i < n; i++) pts.push({ pos: n === 1 && s.deg !== undefined ? Math.floor(s.deg / 360 * MAX) : hash(n === 1 ? s.name : `${s.name}#${i}`), server: s.name, label: n === 1 ? s.name : `${s.name}_${i}` });
    });
    return pts.sort((a, b) => a.pos - b.pos);
  }
  // first point clockwise from pos
  function lookup(pts, pos) {
    if (!pts.length) return null;
    for (const p of pts) if (p.pos >= pos) return p;
    return pts[0];
  }
  // first n distinct physical servers clockwise
  function preferenceList(pts, pos, n) {
    if (!pts.length) return [];
    let i = pts.findIndex(p => p.pos >= pos); if (i < 0) i = 0;
    const out = [], seen = new Set();
    for (let k = 0; k < pts.length && out.length < n; k++) {
      const p = pts[(i + k) % pts.length];
      if (!seen.has(p.server)) { seen.add(p.server); out.push(p); }
    }
    return out;
  }
  // share of the ring owned by each server
  function ownership(pts) {
    const own = {};
    pts.forEach((p, i) => { const prev = pts[(i - 1 + pts.length) % pts.length]; let span = p.pos - prev.pos; if (span <= 0) span += MAX; own[p.server] = (own[p.server] || 0) + (pts.length === 1 ? MAX : span); });
    for (const k in own) own[k] /= MAX;
    return own;
  }

  const angle = pos => pos / MAX * Math.PI * 2 - Math.PI / 2;
  const xy = (pos, r, cx, cy) => [cx + r * Math.cos(angle(pos)), cy + r * Math.sin(angle(pos))];

  // Draw a ring. opts: { servers, keys:[{name, moved, hot}], colorOf, showArcs, arrows, preference:N, highlightKey, size }
  function draw(svg, opts) {
    const S = opts.size || 360, cx = S / 2, cy = S / 2, R = S / 2 - 46;
    svg.setAttribute("viewBox", `0 0 ${S} ${S}`);
    svg.innerHTML = "";
    const pts = points(opts.servers);
    const color = name => { const i = opts.servers.findIndex(s => s.name === name); return COLORS[(i < 0 ? 0 : i) % COLORS.length]; };
    el("circle", { cx, cy, r: R, fill: "none", stroke: cssVar("--border"), "stroke-width": 10 }, svg);
    if (opts.showArcs !== false && pts.length) {
      pts.forEach((p, i) => {
        const prev = pts[(i - 1 + pts.length) % pts.length];
        const a0 = angle(prev.pos), a1 = angle(p.pos) + (pts.length === 1 || p.pos <= prev.pos ? Math.PI * 2 : 0);
        const large = (a1 - a0) % (Math.PI * 2) > Math.PI || pts.length === 1 ? 1 : 0;
        const [x0, y0] = [cx + R * Math.cos(a0), cy + R * Math.sin(a0)], [x1, y1] = [cx + R * Math.cos(a1 - (pts.length === 1 ? 0.001 : 0)), cy + R * Math.sin(a1 - (pts.length === 1 ? 0.001 : 0))];
        el("path", { d: `M${x0} ${y0} A${R} ${R} 0 ${large} 1 ${x1} ${y1}`, fill: "none", stroke: color(p.server), "stroke-width": 10, opacity: .35 }, svg);
      });
    }
    // keys
    (opts.keys || []).forEach(k => {
      const pos = hash(k.name), [x, y] = xy(pos, R, cx, cy);
      const owner = lookup(pts, pos);
      if (opts.arrows && owner) {
        const [ox, oy] = xy(owner.pos, R, cx, cy);
        el("path", { d: `M${x} ${y} Q${cx + (x + ox - 2 * cx) * 0.35} ${cy + (y + oy - 2 * cy) * 0.35} ${ox} ${oy}`, fill: "none", stroke: color(owner.server), "stroke-width": 1.2, opacity: .7, "stroke-dasharray": "3 3" }, svg);
      }
      if (opts.preference && opts.highlightKey === k.name) {
        preferenceList(pts, pos, opts.preference).forEach((p, i) => {
          const [px, py] = xy(p.pos, R, cx, cy);
          el("line", { x1: cx, y1: cy, x2: px, y2: py, stroke: color(p.server), "stroke-width": 2, opacity: .7 }, svg);
          el("text", { x: cx + (px - cx) * .55, y: cy + (py - cy) * .55, "text-anchor": "middle", "font-size": 11, fill: cssVar("--text") }, svg).textContent = i === 0 ? "coordinator" : `replica ${i + 1}`;
        });
      }
      const [lx, ly] = xy(pos, R - 22, cx, cy);
      el("circle", { cx: x, cy: y, r: k.hot ? 7 : 5, fill: k.moved ? cssVar("--warn") : owner ? color(owner.server) : cssVar("--muted"), stroke: k.moved || k.name === opts.highlightKey ? cssVar("--text") : "none", "stroke-width": 2 }, svg);
      el("text", { x: lx, y: ly + 4, "text-anchor": "middle", "font-size": 10, fill: k.moved ? cssVar("--warn") : cssVar("--muted"), "font-weight": k.moved ? 700 : 400 }, svg).textContent = k.name;
    });
    // servers
    pts.forEach(p => {
      const [x, y] = xy(p.pos, R, cx, cy), [lx, ly] = xy(p.pos, R + 26, cx, cy);
      el("rect", { x: x - 8, y: y - 8, width: 16, height: 16, rx: 3, fill: color(p.server), stroke: cssVar("--surface"), "stroke-width": 2 }, svg);
      if (opts.labels !== false) el("text", { x: lx, y: ly + 4, "text-anchor": "middle", "font-size": 11, "font-weight": 700, fill: color(p.server) }, svg).textContent = p.label;
    });
    return { pts, color };
  }

  window.Ring = { hash, points, lookup, preferenceList, ownership, draw, COLORS, MAX };
})();
