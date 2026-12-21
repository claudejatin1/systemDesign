// DDIA 2: data models and query languages.
(() => {
  const { $, $$, svgEl, toggleGroup } = DK;
  SD.initChapter("ddia-2");

  /* ---------- Three models ---------- */
  (() => {
    const T = (head, rows) => `<table class="mini-t"><tr>${head.map(h => `<th>${h}</th>`).join("")}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</table>`;
    const V = {
      rel: [`<b>musicians</b>${T(["id", "name", "city_id"], [[1, "Asha", 10], [2, "Ravi", 10]])}<b>cities</b>${T(["id", "name"], [[10, "Mumbai"]])}<b>bands</b>${T(["id", "name"], [[100, "Night Owls"], [101, "Tin Drum"]])}<b>memberships</b>${T(["musician_id", "band_id", "instrument"], [[1, 100, "guitar"], [1, 101, "vocals"], [2, 100, "drums"]])}`,
        "Every fact lives in one place. Showing Asha's profile needs joins across four tables, but renaming Mumbai or listing a band's members is trivial."],
      doc: [`<pre class="code">{
  "name": "Asha",
  "city": "Mumbai",
  "gigs": [
    { "venue": "Blue Frog", "year": 2025 },
    { "venue": "Hard Rock", "year": 2026 }
  ],
  "bands": [
    { "band": "Night Owls", "instrument": "guitar" },
    { "band": "Tin Drum",  "instrument": "vocals" }
  ]
}</pre>`, "The whole profile loads in one read (locality), and the gigs list is a natural tree. But band names are copied into every member's document, and “who plays in Night Owls?” means scanning every musician."],
      graph: ["", "Musicians, bands and cities are all vertices; relationships are edges with properties (like instrument). Questions like “musicians in Mumbai who share a band with Ravi” are short path queries."]
    };
    const draw = k => {
      $("#mvNote").textContent = V[k][1];
      if (k !== "graph") { $("#mvOut").innerHTML = V[k][0]; return; }
      $("#mvOut").innerHTML = `<svg viewBox="0 0 640 220" id="mvG"></svg>`;
      const svg = $("#mvG");
      const N = { Asha: [120, 60], Ravi: [120, 170], "Night Owls": [360, 60], "Tin Drum": [360, 170], Mumbai: [560, 115] };
      [["Asha", "Night Owls", "guitar"], ["Asha", "Tin Drum", "vocals"], ["Ravi", "Night Owls", "drums"], ["Asha", "Mumbai", "lives in"], ["Ravi", "Mumbai", "lives in"]].forEach(([a, b, l]) => {
        const [x1, y1] = N[a], [x2, y2] = N[b];
        svgEl("line", { x1, y1, x2, y2, class: "edge" }, svg);
        svgEl("text", { x: (x1 + x2) / 2, y: (y1 + y2) / 2 - 4, "font-size": 11, fill: "var(--muted)", "text-anchor": "middle" }, svg).textContent = l;
      });
      Object.entries(N).forEach(([n, [x, y]]) => { const g = svgEl("g", { class: "node" }, svg); svgEl("rect", { x: x - 52, y: y - 15, width: 104, height: 30, rx: 15 }, g); svgEl("text", { x, y: y + 4, "text-anchor": "middle" }, g).textContent = n; });
    };
    toggleGroup([$("#mvRel"), $("#mvDoc"), $("#mvGraph")], b => draw({ mvRel: "rel", mvDoc: "doc", mvGraph: "graph" }[b.id]));
    draw("rel");
  })();

  /* ---------- Imperative vs declarative ---------- */
  (() => {
    const songs = Array.from({ length: 2000 }, (_, i) => ({ id: i, len: 1.5 + ((i * 7919) % 500) / 100 }));
    const upd = () => {
      const L = +$("#qlL").value, idx = $("#qlIdx").checked; $("#qlLV").textContent = L;
      $("#qlImp").textContent = `const result = [];\nfor (const s of songs) {\n  if (s.lengthMin > ${L}) result.push(s);\n}\nreturn result;`;
      $("#qlDec").textContent = `SELECT * FROM songs\nWHERE length_min > ${L};`;
      const hits = songs.filter(s => s.len > L).length;
      $("#qlOut").innerHTML = `Matches: <span class="r">${hits}</span> of ${songs.length}<br>Imperative loop examines: <span class="r">${songs.length}</span> rows, always, in the order you wrote<br>Declarative query examines: <span class="r">${idx ? hits + " rows via the index" : songs.length + " rows (full scan)"}</span>. ${idx ? "The optimiser switched to the index without any change to the query." : "Add an index and the same SQL gets faster."}`;
    };
    $("#qlL").oninput = upd; $("#qlIdx").onchange = upd; upd();
  })();

  /* ---------- Graph traversal ---------- */
  (() => {
    const E = { Meera: null, Arjun: "Meera", Lina: "Meera", Dev: "Arjun", Sana: "Arjun", Omar: "Lina", Kiko: "Dev", Tara: "Dev", Yusuf: "Omar" };
    const P = { Meera: [350, 30], Arjun: [200, 95], Lina: [500, 95], Dev: [120, 160], Sana: [280, 160], Omar: [500, 160], Kiko: [60, 225], Tara: [180, 225], Yusuf: [500, 225] };
    $("#grWho").innerHTML = Object.keys(E).map(n => `<option ${n === "Arjun" ? "selected" : ""}>${n}</option>`).join("");
    const draw = hit => {
      const svg = $("#grSvg"); svg.innerHTML = "";
      Object.entries(E).forEach(([n, m]) => { if (m) svgEl("line", { x1: P[n][0], y1: P[n][1], x2: P[m][0], y2: P[m][1], class: "edge" }, svg); });
      Object.entries(P).forEach(([n, [x, y]]) => { const g = svgEl("g", { class: "node" + (hit.has(n) ? " hot" : "") + (n === $("#grWho").value ? " new" : "") }, svg); svgEl("rect", { x: x - 40, y: y - 14, width: 80, height: 28, rx: 14 }, g); svgEl("text", { x, y: y + 4, "text-anchor": "middle" }, g).textContent = n; });
    };
    const run = () => {
      const who = $("#grWho").value, hit = new Set();
      let grew = true; while (grew) { grew = false; for (const [n, m] of Object.entries(E)) if (m && (m === who || hit.has(m)) && !hit.has(n)) { hit.add(n); grew = true; } }
      draw(hit);
      $("#grCy").textContent = `MATCH (p:Person)-[:REPORTS_TO*1..]->(:Person {name: '${who}'})\nRETURN p.name\n\n→ ${[...hit].join(", ") || "(nobody)"}`;
      $("#grSql").textContent = `WITH RECURSIVE team(name) AS (\n  SELECT name FROM people WHERE manager = '${who}'\n  UNION\n  SELECT p.name FROM people p\n  JOIN team t ON p.manager = t.name\n)\nSELECT name FROM team;`;
    };
    $("#grRun").onclick = run; $("#grWho").onchange = run; run();
  })();

  SD.flashcards([
    ["Impedance mismatch", "The awkward translation between objects in code and tables in a database."],
    ["Locality (documents)", "A whole record stored together, loaded in one read."],
    ["Many-to-one", "Many records refer to one (e.g. many people, one city): favours IDs and joins."],
    ["Many-to-many", "Natural in relational and graph models; awkward in documents."],
    ["Schema-on-read", "Structure is interpreted when reading (documents); like dynamic typing."],
    ["Schema-on-write", "Structure enforced when writing (relational); like static typing."],
    ["Declarative query", "Describe the result; the system chooses how (indexes, parallelism)."],
    ["MapReduce", "Pure map and reduce functions run by a framework across many machines."],
    ["Property graph", "Vertices and edges with labels and key-value properties."],
    ["Triple store", "Data as (subject, predicate, object); queried with SPARQL."],
    ["Variable-length path", "Follow edges any number of times: easy in Cypher, recursive CTE in SQL."]
  ]);
  SD.quiz("ddia-2", [
    ["Which model gives the best locality for a self-contained profile?", ["Relational", "Document", "Graph", "Key-value"], 1, "One read loads the whole tree."],
    ["Storing a city ID instead of the city name helps because…", ["It's shorter", "Facts live in one place and stay consistent", "It's faster to type", "Documents require it"], 1, "Avoids duplication."],
    ["Document databases are weakest at…", ["One-to-many trees", "Joins across records", "Flexible schemas", "Locality"], 1, "Many-to-many needs app-side joins."],
    ["SQL is…", ["Imperative", "Declarative", "Object-oriented", "Functional only"], 1, "You state what you want."],
    ["Why can a declarative query get faster without changes?", ["It caches forever", "The optimiser can pick new indexes or parallelism", "It skips data", "Compilers"], 1, "The how is the database's choice."],
    ["Schema-on-read is most like…", ["Static typing", "Dynamic typing", "Garbage collection", "Encryption"], 1, "Structure interpreted at read time."],
    ["Which query language is for property graphs?", ["SPARQL", "Cypher", "XPath", "CSS"], 1, "SPARQL is for triple stores."],
    ["Finding all reports at any depth in SQL needs…", ["GROUP BY", "A recursive CTE", "A view", "A trigger"], 1, "WITH RECURSIVE."],
    ["MapReduce functions must be…", ["Stateful", "Pure, without side effects", "Written in SQL", "Single-threaded"], 1, "So they can be rerun anywhere."],
    ["Highly interconnected data fits best in…", ["A document store", "A graph model", "A CSV", "A queue"], 1, "Edges are first-class."]
  ]);
})();
