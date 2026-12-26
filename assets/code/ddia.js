// Generated code examples (original). Each key is <page>-<section id>.
window.CODE_EXAMPLES = Object.assign(window.CODE_EXAMPLES || {}, {
"ddia-1-s2": {
"title": "Retrying with exponential backoff and jitter",
"intro": "Faults are normal, so clients retry. Waiting longer after each failure, plus a random jitter, stops thousands of clients from retrying in lockstep.",
"blocks": [
{
"lang": "js",
"code": "const sleep = ms => new Promise(r => setTimeout(r, ms));\nasync function withRetry(fn, { attempts = 5, baseMs = 10, maxMs = 200 } = {}) {\n  for (let i = 1; ; i++) {\n    try { return await fn(i); }\n    catch (e) {\n      if (i >= attempts || !e.retryable) throw e;\n      const cap = Math.min(maxMs, baseMs * 2 ** i);\n      const wait = Math.round(Math.random() * cap);       // \"full jitter\"\n      console.log(\"attempt \" + i + \" failed (\" + e.message + \"), waiting \" + wait + \" ms\");\n      await sleep(wait);\n    }\n  }\n}\n// A flaky dependency that fails the first 3 calls with a retryable error.\nlet calls = 0;\nconst flaky = async () => { calls++; if (calls <= 3) { const e = new Error(\"timeout\"); e.retryable = true; throw e; } return \"ok after \" + calls + \" calls\"; };\nconsole.log(await withRetry(flaky));\n\nconst fatal = async () => { const e = new Error(\"400 bad request\"); e.retryable = false; throw e; };\ntry { await withRetry(fatal); } catch (e) { console.log(\"not retried:\", e.message); }\n"
}
],
"takeaways": [
"Only retry errors that might succeed next time (timeouts, 503s), never bad requests.",
"Retries must be safe to repeat; idempotency keys help (see Chapter 12)."
],
"lang": "js"
},
"ddia-1-s3": {
"title": "Describing load: fan-out per write",
"intro": "Load is best described by the parameters that drive your system. For a social feed, the key one is how many followers each post must reach.",
"blocks": [
{
"lang": "js",
"code": "// Followers per user follow a long tail: most have few, a handful have millions.\nfunction sampleFollowers() { const r = Math.random(); return r < 0.9 ? Math.floor(Math.random() * 200) : r < 0.999 ? Math.floor(Math.random() * 50_000) : 5_000_000; }\nconst posters = Array.from({ length: 10_000 }, sampleFollowers);\nconst total = posters.reduce((a, b) => a + b, 0);\nconst sorted = [...posters].sort((a, b) => b - a);\nconst top10 = sorted.slice(0, 10).reduce((a, b) => a + b, 0);\n\nconsole.log(\"posts per second (assume):\", 4600);\nconsole.log(\"average followers:\", Math.round(total / posters.length));\nconsole.log(\"feed writes per second if every post is pushed:\", Math.round(4600 * total / posters.length).toLocaleString());\nconsole.log(\"share of all fan-out caused by the top 10 accounts:\", (top10 / total * 100).toFixed(1) + \"%\");\n"
}
],
"takeaways": [
"An average hides the skew: a few huge accounts can dominate the work."
],
"lang": "js"
},
"ddia-1-s4": {
"title": "Percentiles and tail latency amplification",
"intro": "Compute p50/p95/p99 from response times, then see how a page that calls many backends is slowed by the slowest one.",
"blocks": [
{
"lang": "js",
"code": "const pct = (arr, p) => { const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.ceil(p / 100 * s.length) - 1)]; };\nconst one = () => Math.random() < 0.01 ? 800 + Math.random() * 400 : 20 + Math.random() * 60;   // 1% are slow\n\nconst single = Array.from({ length: 20_000 }, one);\nconsole.log(\"one backend call:\", { p50: Math.round(pct(single, 50)), p95: Math.round(pct(single, 95)), p99: Math.round(pct(single, 99)) });\n\nfor (const fanout of [1, 10, 50, 100]) {\n  const pages = Array.from({ length: 5000 }, () => Math.max(...Array.from({ length: fanout }, one)));  // wait for the slowest\n  const slow = pages.filter(t => t > 500).length / pages.length;\n  console.log(\"page calling \" + String(fanout).padStart(3) + \" backends: \" + (slow * 100).toFixed(0) + \"% of page loads are slow\");\n}\n"
}
],
"takeaways": [
"If 1% of calls are slow, a page that makes 100 calls is slow about 63% of the time.",
"That is why services track and optimise p99 and p999, not just the median."
],
"lang": "js"
},
"ddia-1-s5": {
"title": "Maintainability: hiding complexity behind a clear interface",
"intro": "Good abstractions remove accidental complexity. Compare callers that know storage details with callers that use one small interface.",
"blocks": [
{
"lang": "js",
"code": "// Before: every caller knows about the cache key format, TTLs and the DB call.\n// After: one module owns that, callers just ask for what they need.\nfunction makeProfiles({ db, cache }) {\n  const key = id => \"profile:v2:\" + id;\n  return {\n    async get(id) {\n      const hit = cache.get(key(id));\n      if (hit) return hit;\n      const row = await db.find(id);\n      cache.set(key(id), row);\n      return row;\n    },\n    async rename(id, name) { await db.update(id, { name }); cache.delete(key(id)); },\n  };\n}\nconst rows = new Map([[1, { id: 1, name: \"Asha\" }]]);\nconst db = { find: async id => ({ ...rows.get(id) }), update: async (id, ch) => rows.set(id, { ...rows.get(id), ...ch }) };\nconst profiles = makeProfiles({ db, cache: new Map() });\nconsole.log(await profiles.get(1));\nawait profiles.rename(1, \"Asha K\");\nconsole.log(await profiles.get(1), \"<- cache invalidated in one place\");\n"
}
],
"takeaways": [
"Operability, simplicity and evolvability all improve when details live in one place."
],
"lang": "js"
},
"ddia-2-s1": {
"title": "One profile as relational rows and as a document",
"intro": "The same data shaped two ways: normalised tables joined at read time, or one self-contained JSON document.",
"blocks": [
{
"lang": "sql",
"code": "CREATE TABLE users     (id INT PRIMARY KEY, name TEXT, city_id INT REFERENCES cities(id));\nCREATE TABLE cities    (id INT PRIMARY KEY, name TEXT);\nCREATE TABLE positions (user_id INT REFERENCES users(id), title TEXT, org TEXT, start_year INT);\n\n-- Reading a full profile needs joins:\nSELECT u.name, c.name AS city, p.title, p.org\nFROM users u\nJOIN cities c     ON c.id = u.city_id\nJOIN positions p  ON p.user_id = u.id\nWHERE u.id = 251;\n",
"label": "Relational"
},
{
"lang": "js",
"code": "const profile = {\n  id: 251,\n  name: \"Meera Rao\",\n  city: \"Pune\",                 // duplicated text instead of a city_id\n  positions: [                  // one-to-many data lives inside the document\n    { title: \"Engineer\", org: \"Acme\", start: 2019 },\n    { title: \"Lead\", org: \"Globex\", start: 2023 },\n  ],\n};\n// The whole profile comes back in one read, no joins:\nconsole.log(JSON.stringify(profile, null, 2));\n// But renaming the city \"Pune\" everywhere means touching every document that copied it.\n",
"label": "Document"
}
],
"takeaways": [
"Documents give locality for tree-shaped data; relations handle many-to-many and shared entities better."
]
},
"ddia-2-s2": {
"title": "Many-to-one: IDs vs duplicated text",
"intro": "Storing an ID instead of the text means one update fixes every reference, at the cost of a lookup (a join) when reading.",
"blocks": [
{
"lang": "js",
"code": "const regions = new Map([[\"r1\", \"Bombay\"]]);\nconst byId = [{ user: \"a\", region: \"r1\" }, { user: \"b\", region: \"r1\" }];\nconst byText = [{ user: \"a\", region: \"Bombay\" }, { user: \"b\", region: \"Bombay\" }];\n\n// The city is renamed:\nregions.set(\"r1\", \"Mumbai\");\nbyText[0].region = \"Mumbai\";              // forgot to update b!\n\nconsole.log(\"with IDs:  \", byId.map(r => r.user + \"=\" + regions.get(r.region)));\nconsole.log(\"with text: \", byText.map(r => r.user + \"=\" + r.region), \"<- inconsistent\");\n"
}
],
"takeaways": [
"Normalising (using IDs) avoids update anomalies; denormalising trades that for faster reads."
],
"lang": "js"
},
"ddia-2-s3": {
"title": "Imperative vs declarative queries",
"intro": "The imperative version spells out how to loop. The declarative version says what you want and leaves the how to the engine, which can then optimise or parallelise it.",
"blocks": [
{
"lang": "js",
"code": "const animals = [{ name: \"shark\", family: \"Sharks\" }, { name: \"lion\", family: \"Cats\" }, { name: \"great white\", family: \"Sharks\" }];\nfunction getSharks() {\n  const out = [];\n  for (let i = 0; i < animals.length; i++) if (animals[i].family === \"Sharks\") out.push(animals[i]);\n  return out;\n}\nconsole.log(getSharks().map(a => a.name));\n// Still fairly declarative in modern JS:\nconsole.log(animals.filter(a => a.family === \"Sharks\").map(a => a.name));\n",
"label": "Imperative JavaScript"
},
{
"lang": "sql",
"code": "SELECT name FROM animals WHERE family = 'Sharks';\n-- The database may use an index, scan in parallel, or reorder work. The query doesn't change.\n",
"label": "Declarative SQL"
}
],
"takeaways": [
"Declarative queries hide implementation details, so the engine can improve without code changes."
]
},
"ddia-2-s4": {
"title": "Graph traversal: BFS in code and a recursive SQL query",
"intro": "Find everyone in someone's reporting chain. In code it is a breadth-first search; in SQL it is a recursive common table expression.",
"blocks": [
{
"lang": "js",
"code": "const edges = [[\"ceo\", \"cto\"], [\"ceo\", \"cfo\"], [\"cto\", \"eng-mgr\"], [\"eng-mgr\", \"dev1\"], [\"eng-mgr\", \"dev2\"], [\"cfo\", \"accountant\"]];\nconst reports = new Map();\nfor (const [boss, emp] of edges) reports.set(boss, [...(reports.get(boss) || []), emp]);\n\nfunction everyoneUnder(root) {\n  const out = [], queue = [[root, 0]];\n  while (queue.length) {\n    const [n, depth] = queue.shift();\n    for (const k of reports.get(n) || []) { out.push(\"  \".repeat(depth) + k); queue.push([k, depth + 1]); }\n  }\n  return out;\n}\nconsole.log(\"Under cto:\\n\" + everyoneUnder(\"cto\").join(\"\\n\"));\n"
},
{
"lang": "sql",
"code": "WITH RECURSIVE chain(person, depth) AS (\n  SELECT employee, 1 FROM reports_to WHERE manager = 'cto'\n  UNION ALL\n  SELECT r.employee, c.depth + 1\n  FROM reports_to r JOIN chain c ON r.manager = c.person\n)\nSELECT person, depth FROM chain ORDER BY depth;\n"
}
],
"takeaways": [
"Graph models make variable-length paths natural; relational databases can do it, just more verbosely."
]
},
"ddia-3-s1": {
"title": "An append-only log with an in-memory hash index",
"intro": "Every write appends to a log file; a hash map remembers each key's latest offset. Compaction throws away overwritten values.",
"blocks": [
{
"lang": "js",
"code": "class LogStore {\n  constructor() { this.log = []; this.index = new Map(); }\n  set(k, v) { this.index.set(k, this.log.length); this.log.push([k, v]); }\n  get(k) { const off = this.index.get(k); return off === undefined ? undefined : this.log[off][1]; }\n  compact() {\n    const fresh = new LogStore();\n    for (const [k] of this.index) fresh.set(k, this.get(k));\n    return fresh;\n  }\n}\nlet db = new LogStore();\nfor (let i = 0; i < 5; i++) db.set(\"views:home\", i * 10);\ndb.set(\"views:about\", 3);\nconsole.log(\"log length:\", db.log.length, \"| views:home =\", db.get(\"views:home\"));\ndb = db.compact();\nconsole.log(\"after compaction:\", db.log, \"| views:home =\", db.get(\"views:home\"));\n"
}
],
"takeaways": [
"Appends are fast and crash-friendly; the catch is that all keys must fit in memory."
],
"lang": "js"
},
"ddia-3-s2": {
"title": "Merging SSTables (the heart of LSM compaction)",
"intro": "Sorted string tables are sorted by key, so merging them is a simple merge-sort walk. When a key appears in several, the newest table wins.",
"blocks": [
{
"lang": "js",
"code": "function merge(newer, older) {           // both arrays of [key, value], sorted by key\n  const out = []; let i = 0, j = 0;\n  while (i < newer.length || j < older.length) {\n    const a = newer[i], b = older[j];\n    if (!b || (a && a[0] < b[0])) { out.push(a); i++; }\n    else if (!a || b[0] < a[0]) { out.push(b); j++; }\n    else { out.push(a); i++; j++; }      // same key: keep the newer value\n  }\n  return out.filter(([, v]) => v !== null); // drop tombstones (deletes)\n}\nconst seg1 = [[\"apple\", 1], [\"banana\", 2], [\"cherry\", 3]];\nconst seg2 = [[\"banana\", 20], [\"cherry\", null], [\"date\", 4]];   // cherry deleted\nconsole.log(merge(seg2, seg1));\n"
}
],
"takeaways": [
"Merging is sequential I/O, which is why LSM-trees sustain high write throughput."
],
"lang": "js"
},
"ddia-3-s3": {
"title": "B-tree lookup and page counts",
"intro": "A B-tree keeps keys in fixed-size pages; each lookup walks from the root down. With a large branching factor the tree stays very shallow.",
"blocks": [
{
"lang": "js",
"code": "// A tiny 3-level B-tree with branching factor 3, written out by hand.\nconst tree = {\n  keys: [100, 200],\n  kids: [\n    { keys: [30, 60], kids: [{ keys: [10, 20] }, { keys: [40, 50] }, { keys: [70, 90] }] },\n    { keys: [150], kids: [{ keys: [110, 120] }, { keys: [160, 180] }] },\n    { keys: [250], kids: [{ keys: [210, 220] }, { keys: [260, 300] }] },\n  ],\n};\nfunction find(node, key, path = []) {\n  path.push(node.keys.join(\",\"));\n  if (!node.kids) return { found: node.keys.includes(key), pagesRead: path.length, path };\n  let i = 0; while (i < node.keys.length && key >= node.keys[i]) i++;\n  if (node.keys.includes(key)) return { found: true, pagesRead: path.length, path };\n  return find(node.kids[i], key, path);\n}\nconsole.log(find(tree, 160));\nconsole.log(find(tree, 55));\n\nconst depth = (rows, b) => Math.ceil(Math.log(rows) / Math.log(b));\nconsole.log(\"1 billion rows, 500 keys per 4 KB page ->\", depth(1e9, 500), \"levels\");\n"
}
],
"takeaways": [
"Most B-trees are only 3 or 4 levels deep, so a lookup reads just a few pages."
],
"lang": "js"
},
"ddia-3-s4": {
"title": "OLTP vs OLAP queries",
"intro": "Transactional queries touch a few rows by key; analytic queries scan huge numbers of rows but only a few columns.",
"blocks": [
{
"lang": "sql",
"code": "-- OLTP: a user action, a handful of rows, needs to be fast\nSELECT * FROM orders WHERE order_id = 918273;\nUPDATE carts SET qty = qty + 1 WHERE user_id = 42 AND product_id = 7;\n\n-- OLAP: a business question, scans millions of rows, reads 3 columns\nSELECT d.month, p.category, SUM(f.amount) AS revenue\nFROM fact_sales f\nJOIN dim_date d    ON d.id = f.date_id\nJOIN dim_product p ON p.id = f.product_id\nWHERE d.year = 2025\nGROUP BY d.month, p.category;\n"
}
],
"takeaways": [
"Different access patterns are why data warehouses are separate from transactional databases."
],
"lang": "sql"
},
"ddia-3-s5": {
"title": "Row store vs column store, plus bitmap compression",
"intro": "Analytics usually read a few columns from many rows. Storing each column separately means reading only those, and repetitive columns compress well.",
"blocks": [
{
"lang": "js",
"code": "const rows = Array.from({ length: 12 }, (_, i) => ({ id: i, product: [\"tea\", \"coffee\", \"milk\"][i % 3], qty: 1 + (i % 4), price: 2.5, store: i < 8 ? \"north\" : \"south\" }));\n// Row store: whole rows together. Column store: one array per column.\nconst columns = Object.fromEntries(Object.keys(rows[0]).map(c => [c, rows.map(r => r[c])]));\n\nconst valuesTouchedRow = rows.length * Object.keys(rows[0]).length;\nconst valuesTouchedCol = columns.qty.length + columns.store.length;\nconsole.log(\"SUM(qty) WHERE store='north': row store reads\", valuesTouchedRow, \"values, column store reads\", valuesTouchedCol);\n\n// Bitmap encoding: one bit-string per distinct value.\nfor (const v of new Set(columns.store)) console.log(v.padEnd(5), columns.store.map(x => (x === v ? 1 : 0)).join(\"\"));\n// Run-length encoding of a bitmap:\nconst rle = bits => bits.join(\"\").match(/(0+|1+)/g).map(run => run.length + \"x\" + run[0]).join(\" \");\nconsole.log(\"north as runs:\", rle(columns.store.map(x => (x === \"north\" ? 1 : 0))));\n"
}
],
"takeaways": [
"Column stores read less and compress better, which is why warehouses use them."
],
"lang": "js"
},
"ddia-4-s1": {
"title": "JSON text vs a compact binary encoding",
"intro": "The same record encoded as JSON and as a hand-rolled binary format with field tags. Binary is smaller because field names become small numbers.",
"blocks": [
{
"lang": "js",
"code": "const record = { userName: \"Martha\", favoriteNumber: 1337, interests: [\"daydreaming\", \"hacking\"] };\nconst json = new TextEncoder().encode(JSON.stringify(record));\n\n// Binary: [tag][type][len?][value] per field. Tags: 1=userName, 2=favoriteNumber, 3=interests\nfunction encode(r) {\n  const out = [], enc = new TextEncoder();\n  const str = (tag, s) => { const b = enc.encode(s); out.push(tag, 0x0b, b.length, ...b); };\n  str(1, r.userName);\n  out.push(2, 0x08, ...new Uint8Array(new Int32Array([r.favoriteNumber]).buffer).slice(0, 2)); // 2-byte int\n  for (const s of r.interests) str(3, s);   // repeated field: same tag again\n  return Uint8Array.from(out);\n}\nconst bin = encode(record);\nconsole.log(\"JSON:\", json.length, \"bytes\");\nconsole.log(\"binary:\", bin.length, \"bytes\", [...bin.slice(0, 12)].map(b => b.toString(16).padStart(2, \"0\")).join(\" \"), \"...\");\n"
}
],
"takeaways": [
"Schema-based binary formats (Protocol Buffers, Thrift, Avro) drop field names from every record."
],
"lang": "js"
},
"ddia-4-s2": {
"title": "Decoding with field tags: unknown fields are skipped",
"intro": "Because each field carries a tag and type, an old reader can skip fields it doesn't know, which is what makes forward compatibility work.",
"blocks": [
{
"lang": "js",
"code": "// Encoded message as [tag, value] pairs; tag 4 was added in a newer schema.\nconst message = [[1, \"Martha\"], [2, 1337], [4, \"+91-98200\"], [3, \"hacking\"]];\n\nconst OLD_SCHEMA = { 1: \"userName\", 2: \"favoriteNumber\", 3: \"interests\" };\nconst NEW_SCHEMA = { ...OLD_SCHEMA, 4: \"phone\" };\n\nfunction decode(msg, schema) {\n  const out = {}, skipped = [];\n  for (const [tag, value] of msg) {\n    const name = schema[tag];\n    if (!name) { skipped.push(tag); continue; }       // unknown tag: ignore, don't crash\n    out[name] = name === \"interests\" ? [...(out[name] || []), value] : value;\n  }\n  return { out, skipped };\n}\nconsole.log(\"old code reads new data:\", decode(message, OLD_SCHEMA));\nconsole.log(\"new code reads new data:\", decode(message, NEW_SCHEMA));\n"
}
],
"takeaways": [
"Never reuse a tag number for a different field, or old data will be misread."
],
"lang": "js"
},
"ddia-4-s3": {
"title": "Backward and forward compatible schema changes",
"intro": "New code must read old data (backward) and old code must read new data (forward). Adding optional fields with defaults keeps both working.",
"blocks": [
{
"lang": "js",
"code": "const v1Reader = rec => ({ name: rec.name, age: rec.age });\nconst v2Reader = rec => ({ name: rec.name, age: rec.age, email: rec.email ?? null }); // new optional field, default null\n\nconst oldRecord = { name: \"Ravi\", age: 31 };\nconst newRecord = { name: \"Ravi\", age: 31, email: \"ravi@example.com\" };\n\nconsole.log(\"backward (v2 reads v1 data):\", v2Reader(oldRecord));\nconsole.log(\"forward  (v1 reads v2 data):\", v1Reader(newRecord));\n\n// A careless old writer: reads a v2 record, updates it, writes back only the fields it knows.\nconst roundTrip = { ...v1Reader(newRecord), age: 32 };\nconsole.log(\"old code saved:\", roundTrip, \"<- email was lost!\");\nconst safeRoundTrip = { ...newRecord, age: 32 };\nconsole.log(\"preserve unknown fields:\", safeRoundTrip);\n"
}
],
"takeaways": [
"Old code should keep fields it doesn't understand when it writes a record back."
],
"lang": "js"
},
"ddia-4-s4": {
"title": "Dataflow through a service API with versioning",
"intro": "Services evolve independently, so requests may come from older clients. Accept both shapes and respond in the shape the caller asked for.",
"blocks": [
{
"lang": "js",
"code": "function handle(req) {\n  const version = req.headers[\"api-version\"] || \"1\";\n  // v1 sends { name }, v2 sends { first, last }\n  const user = req.body.first ? { first: req.body.first, last: req.body.last } : (() => { const [first, ...rest] = req.body.name.split(\" \"); return { first, last: rest.join(\" \") }; })();\n  return version === \"2\" ? { user } : { name: user.first + \" \" + user.last };\n}\nconsole.log(handle({ headers: {}, body: { name: \"Lata Mangeshkar\" } }));\nconsole.log(handle({ headers: { \"api-version\": \"2\" }, body: { first: \"Lata\", last: \"Mangeshkar\" } }));\nconsole.log(handle({ headers: { \"api-version\": \"2\" }, body: { name: \"Kishore Kumar\" } }));\n"
}
],
"takeaways": [
"Supporting old API versions for a long time is normal, since you can't force clients to upgrade."
],
"lang": "js"
},
"ddia-5-s1": {
"title": "Synchronous vs asynchronous replication",
"intro": "A synchronous follower must confirm before the write succeeds (durable, slower). An asynchronous follower catches up later (fast, but data can be lost if the leader dies).",
"blocks": [
{
"lang": "js",
"code": "const sleep = ms => new Promise(r => setTimeout(r, ms));\nconst followers = [{ name: \"f-sync\", lag: 30, data: [] }, { name: \"f-async\", lag: 120, data: [] }];\nconst leader = { data: [] };\n\nasync function write(value, mode) {\n  const t0 = Date.now();\n  leader.data.push(value);\n  const ship = f => sleep(f.lag).then(() => f.data.push(value));\n  if (mode === \"sync\") await ship(followers[0]); else ship(followers[0]);\n  ship(followers[1]);                                  // always async\n  return Date.now() - t0;\n}\nconsole.log(\"semi-sync write took\", await write(\"x=1\", \"sync\"), \"ms\");\nconsole.log(\"async write took\", await write(\"x=2\", \"async\"), \"ms\");\nconsole.log(\"leader crashes now. followers have:\", followers.map(f => f.name + \":\" + JSON.stringify(f.data)));\nawait sleep(150);\n"
}
],
"takeaways": [
"Semi-synchronous (one sync follower) is a common compromise: one up-to-date copy always exists."
],
"lang": "js"
},
"ddia-5-s2": {
"title": "Failover: picking the most up-to-date follower",
"intro": "When the leader dies, promote the follower with the highest replicated position. Writes it never received are lost, which is the danger of async replication.",
"blocks": [
{
"lang": "js",
"code": "const leaderLog = [\"w1\", \"w2\", \"w3\", \"w4\", \"w5\"];\nconst followers = { a: 3, b: 5, c: 4 };   // how many log entries each follower has\nconst lastHeartbeat = Date.now() - 31_000;\n\nif (Date.now() - lastHeartbeat > 30_000) {\n  const [best, pos] = Object.entries(followers).sort((x, y) => y[1] - x[1])[0];\n  console.log(\"leader timed out; promoting\", best, \"at position\", pos);\n  console.log(\"lost writes:\", leaderLog.slice(pos).length ? leaderLog.slice(pos) : \"none\");\n  for (const [f, p] of Object.entries(followers)) if (f !== best) console.log(f, \"must fetch\", leaderLog.slice(p, pos), \"from new leader\");\n}\n// If the old leader comes back, it must step down and discard writes the new leader doesn't have.\n"
}
],
"takeaways": [
"Timeouts that are too short cause needless failovers; too long means longer outages."
],
"lang": "js"
},
"ddia-5-s3": {
"title": "Read-your-writes with a per-user \"last write\" timestamp",
"intro": "After a user writes, route their reads to the leader (or to an up-to-date replica) for a while, so they always see their own changes.",
"blocks": [
{
"lang": "js",
"code": "const replicaLagMs = 2000;\nconst lastWriteAt = new Map();\nconst leader = new Map(), replica = new Map();\n\nfunction write(user, key, val, now) {\n  leader.set(key, val); lastWriteAt.set(user, now);\n  setTimeout(() => replica.set(key, val), 0);   // replica will get it... eventually\n  pendingAt = now;\n}\nlet pendingAt = 0;\nfunction read(user, key, now) {\n  const recent = now - (lastWriteAt.get(user) ?? -Infinity) < replicaLagMs;\n  const replicaCaughtUp = now - pendingAt >= replicaLagMs;\n  if (recent) return { from: \"leader\", val: leader.get(key) };\n  return { from: \"replica\", val: replicaCaughtUp ? replica.get(key) ?? leader.get(key) : \"(stale)\" };\n}\nwrite(\"ann\", \"bio\", \"Loves hiking\", 0);\nconsole.log(\"ann reads at 100ms:\", read(\"ann\", \"bio\", 100));\nconsole.log(\"bob reads at 100ms:\", read(\"bob\", \"bio\", 100), \"<- other users may briefly see stale data\");\nconsole.log(\"ann reads at 5s:\", read(\"ann\", \"bio\", 5000));\n"
}
],
"takeaways": [
"Monotonic reads are similar: pin each user to one replica so time never appears to go backwards."
],
"lang": "js"
},
"ddia-5-s4": {
"title": "Multi-leader conflicts: last-write-wins vs merging",
"intro": "Two leaders accept edits to the same record at once. Last-write-wins silently drops one; a merge keeps both.",
"blocks": [
{
"lang": "js",
"code": "const base = { title: \"Trip\", items: [\"tickets\"] };\nconst editA = { ...base, items: [...base.items, \"hotel\"], ts: 1001, leader: \"mumbai\" };\nconst editB = { ...base, items: [...base.items, \"visa\"], ts: 1002, leader: \"london\" };\n\nconst lww = [editA, editB].sort((a, b) => a.ts - b.ts).pop();\nconsole.log(\"last-write-wins:\", lww.items, \"<- 'hotel' was lost\");\n\nconst merged = { ...base, items: [...new Set([...editA.items, ...editB.items])] };\nconsole.log(\"set-union merge:\", merged.items);\n"
}
],
"takeaways": [
"Pick conflict handling per data type: sets merge naturally, counters can add, text needs smarter tools."
],
"lang": "js"
},
"ddia-5-s5": {
"title": "Leaderless quorums with read repair",
"intro": "Write to all replicas and succeed after W acks; read from R and return the newest version, fixing any stale replica you saw.",
"blocks": [
{
"lang": "js",
"code": "const N = 3, W = 2, R = 2;\nconst replicas = Array.from({ length: N }, (_, i) => ({ id: i, up: true, v: 0, val: null }));\n\nfunction put(val, version) {\n  let acks = 0;\n  for (const r of replicas) if (r.up) { r.v = version; r.val = val; acks++; }\n  return acks >= W ? \"write ok (\" + acks + \" acks)\" : \"write failed\";\n}\nfunction get() {\n  const asked = replicas.filter(r => r.up).slice(0, R);\n  const newest = asked.reduce((a, b) => (b.v > a.v ? b : a));\n  for (const r of asked) if (r.v < newest.v) { r.v = newest.v; r.val = newest.val; console.log(\"  read repair: replica\", r.id, \"updated\"); }\n  return newest.val;\n}\nreplicas[2].up = false;\nconsole.log(put(\"blue\", 1));            // replica 2 misses it\nreplicas[2].up = true;\nreplicas[0].up = false;                 // now read hits replicas 1 and 2\nconsole.log(\"read:\", get());\nconsole.log(replicas.map(r => \"r\" + r.id + \"=\" + r.val));\n"
}
],
"takeaways": [
"Read repair fixes stale copies that are read; anti-entropy fixes the rest in the background."
],
"lang": "js"
},
"ddia-6-s1": {
"title": "Range vs hash partitioning",
"intro": "Range partitioning keeps keys in order (good for scans) but can create hot spots; hashing spreads load but loses order.",
"blocks": [
{
"lang": "js",
"code": "function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 15; return h >>> 0; }\n// Sensor readings keyed by timestamp: all of today's writes are \"near each other\".\nconst keys = Array.from({ length: 1000 }, (_, i) => \"2025-06-15T10:\" + String(Math.floor(i / 60)).padStart(2, \"0\") + \":\" + String(i % 60).padStart(2, \"0\"));\nconst ranges = [[\"2025-01\", \"p0\"], [\"2025-04\", \"p1\"], [\"2025-07\", \"p2\"], [\"2025-10\", \"p3\"]];\nconst byRange = k => ranges.filter(([start]) => k >= start).pop()[1];\nconst byHash = k => \"p\" + (hash(k) % 4);\n\nconst count = f => keys.reduce((m, k) => ((m[f(k)] = (m[f(k)] || 0) + 1), m), {});\nconsole.log(\"range partitioning:\", count(byRange), \"<- one hot partition\");\nconsole.log(\"hash partitioning: \", count(byHash));\n"
}
],
"takeaways": [
"Prefixing a time key with something else (like sensor ID) spreads writes while keeping scans possible."
],
"lang": "js"
},
"ddia-6-s2": {
"title": "Local vs global secondary indexes",
"intro": "A local index lives inside each partition, so queries by that field must ask every partition. A global index is partitioned by the indexed value, so reads hit one place but writes may touch several.",
"blocks": [
{
"lang": "js",
"code": "const cars = [{ id: 191, color: \"red\" }, { id: 306, color: \"red\" }, { id: 515, color: \"silver\" }, { id: 768, color: \"red\" }, { id: 893, color: \"silver\" }];\nconst P = 2, part = id => id % P;\n// Local (document-partitioned) index: each partition indexes only its own cars.\nconst local = Array.from({ length: P }, () => ({}));\nfor (const c of cars) (local[part(c.id)][c.color] = local[part(c.id)][c.color] || []).push(c.id);\n// Global (term-partitioned) index: colours a-m on partition 0, n-z on partition 1.\nconst global = Array.from({ length: P }, () => ({}));\nconst termPart = color => (color < \"n\" ? 0 : 1);\nfor (const c of cars) (global[termPart(c.color)][c.color] = global[termPart(c.color)][c.color] || []).push(c.id);\n\nconst localQuery = color => ({ partitionsAsked: P, ids: local.flatMap(ix => ix[color] || []) });\nconst globalQuery = color => ({ partitionsAsked: 1, ids: global[termPart(color)][color] || [] });\nconsole.log(\"local index, color=red: \", localQuery(\"red\"));\nconsole.log(\"global index, color=red:\", globalQuery(\"red\"));\n"
}
],
"takeaways": [
"Local indexes mean scatter-gather reads; global indexes mean writes update other partitions (often asynchronously)."
],
"lang": "js"
},
"ddia-6-s3": {
"title": "Rebalancing with a fixed number of partitions",
"intro": "Create many more partitions than nodes up front. When a node joins, it takes whole partitions from others; no key ever changes partition.",
"blocks": [
{
"lang": "js",
"code": "const PARTITIONS = 12;\nlet assignment = Array.from({ length: PARTITIONS }, (_, p) => \"node\" + (p % 3));   // 3 nodes, 4 partitions each\n\nfunction addNode(name) {\n  const nodes = [...new Set(assignment), name];\n  const target = Math.floor(PARTITIONS / nodes.length);\n  const counts = {}; assignment.forEach(n => (counts[n] = (counts[n] || 0) + 1));\n  const moved = [];\n  for (let p = 0; p < PARTITIONS && moved.length < target; p++) {\n    const owner = assignment[p];\n    if (counts[owner] > target) { counts[owner]--; assignment[p] = name; moved.push(p); }\n  }\n  return moved;\n}\nconsole.log(\"before:\", assignment.join(\" \"));\nconsole.log(\"node3 joins; partitions moved:\", addNode(\"node3\"));\nconsole.log(\"after: \", assignment.join(\" \"));\n"
}
],
"takeaways": [
"Only a quarter of the data moved; key-to-partition mapping stayed the same."
],
"lang": "js"
},
"ddia-6-s4": {
"title": "Request routing with a partition map",
"intro": "A routing tier (or a smart client) keeps a copy of which node owns which partition, usually from a coordination service, and forwards requests there.",
"blocks": [
{
"lang": "js",
"code": "function hash(s) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }\nlet partitionMap = { version: 7, owners: [\"node-a\", \"node-b\", \"node-c\", \"node-a\", \"node-b\", \"node-c\"] };\nconst route = key => { const p = hash(key) % partitionMap.owners.length; return { key, partition: p, node: partitionMap.owners[p] }; };\n\nconsole.log(route(\"user:42\"), route(\"user:43\"));\n// The coordination service announces a change (partition moved to node-d):\npartitionMap = { version: 8, owners: partitionMap.owners.map((n, i) => (i === hash(\"user:42\") % 6 ? \"node-d\" : n)) };\nconsole.log(\"after map v8:\", route(\"user:42\"));\n"
}
],
"takeaways": [
"Tools like ZooKeeper or etcd hold the authoritative map; routers watch it for changes."
],
"lang": "js"
},
"ddia-7-s1": {
"title": "Atomicity: all of a transaction or none of it",
"intro": "A transfer debits one account and credits another. If anything fails midway, roll back so money is never created or destroyed.",
"blocks": [
{
"lang": "js",
"code": "function transaction(db, fn) {\n  const snapshot = structuredClone(db);         // remember the state before\n  try { fn(db); return \"committed\"; }\n  catch (e) { Object.assign(db, snapshot); return \"rolled back: \" + e.message; }\n}\nconst db = { alice: 100, bob: 50 };\nconst transfer = (from, to, amt) => d => {\n  d[from] -= amt;\n  if (d[from] < 0) throw new Error(\"insufficient funds\");\n  if (!(to in d)) throw new Error(\"unknown account \" + to);\n  d[to] += amt;\n};\nconsole.log(transaction(db, transfer(\"alice\", \"bob\", 30)), db);\nconsole.log(transaction(db, transfer(\"alice\", \"carol\", 10)), db);\nconsole.log(transaction(db, transfer(\"bob\", \"alice\", 500)), db);\n"
},
{
"lang": "sql",
"code": "BEGIN;\nUPDATE accounts SET balance = balance - 30 WHERE id = 'alice';\nUPDATE accounts SET balance = balance + 30 WHERE id = 'bob';\nCOMMIT;   -- or ROLLBACK; if anything went wrong\n"
}
],
"takeaways": [
"\"A\" in ACID is really about abortability: a failed transaction leaves no partial changes."
]
},
"ddia-7-s2": {
"title": "Snapshot isolation with multi-version rows",
"intro": "Each write creates a new version tagged with the writer's transaction ID. A reader sees only versions committed before it started, so long reads get a consistent picture.",
"blocks": [
{
"lang": "js",
"code": "let txCounter = 0;\nconst committed = new Set();\nconst rows = { acct1: [{ val: 500, by: 0 }], acct2: [{ val: 500, by: 0 }] };\ncommitted.add(0);\n\nconst begin = () => ({ id: ++txCounter, seen: new Set(committed) });\nconst read = (tx, key) => [...rows[key]].reverse().find(v => tx.seen.has(v.by) || v.by === tx.id).val;\nconst write = (tx, key, val) => rows[key].push({ val, by: tx.id });\nconst commit = tx => committed.add(tx.id);\n\nconst reader = begin();                              // long-running backup starts\nconsole.log(\"backup reads acct1:\", read(reader, \"acct1\"));\nconst t = begin();                                    // transfer 100 from acct2 to acct1\nwrite(t, \"acct1\", 600); write(t, \"acct2\", 400); commit(t);\nconsole.log(\"backup reads acct2:\", read(reader, \"acct2\"), \"-> total\", read(reader, \"acct1\") + read(reader, \"acct2\"), \"(consistent)\");\nconst fresh = begin();\nconsole.log(\"new tx sees:\", read(fresh, \"acct1\"), read(fresh, \"acct2\"));\n"
}
],
"takeaways": [
"Readers never block writers and writers never block readers."
],
"lang": "js"
},
"ddia-7-s3": {
"title": "Preventing lost updates: atomic ops and compare-and-set",
"intro": "Two clients read a counter, add one, and write back; one update is lost. An atomic increment or a compare-and-set fixes it.",
"blocks": [
{
"lang": "js",
"code": "const sleep = ms => new Promise(r => setTimeout(r, ms));\nconst store = { likes: 0, version: 0 };\n\nasync function naive() { const v = store.likes; await sleep(1); store.likes = v + 1; }\nasync function cas() {\n  for (;;) {\n    const { likes, version } = store; await sleep(1);\n    if (store.version === version) { store.likes = likes + 1; store.version++; return; }   // only if unchanged\n  }\n}\nstore.likes = 0; await Promise.all([naive(), naive(), naive()]); console.log(\"naive read-modify-write:\", store.likes);\nstore.likes = 0; await Promise.all([cas(), cas(), cas()]); console.log(\"compare-and-set:\", store.likes);\n"
},
{
"lang": "sql",
"code": "-- atomic increment\nUPDATE posts SET likes = likes + 1 WHERE id = 42;\n-- compare-and-set: only succeeds if nobody changed the row since we read it\nUPDATE wiki_pages SET content = 'new text', version = 8 WHERE id = 1234 AND version = 7;\n"
}
],
"takeaways": [
"Let the database do the read-modify-write in one step whenever you can."
]
},
"ddia-7-s4": {
"title": "Write skew: the on-call doctors problem",
"intro": "Two transactions each check \"is someone else still on call?\" and then remove themselves. Under snapshot isolation both checks pass and nobody is left. Locking the rows read prevents it.",
"blocks": [
{
"lang": "js",
"code": "const sleep = ms => new Promise(r => setTimeout(r, ms));\nasync function run(useLock) {\n  const onCall = new Set([\"alice\", \"bob\"]);\n  let lock = Promise.resolve();\n  const withLock = fn => (lock = lock.then(fn));\n  async function goOffCall(doc) {\n    const body = async () => {\n      const others = [...onCall].filter(d => d !== doc).length;   // read\n      await sleep(5);                                               // both see \"one other\"\n      if (others >= 1) onCall.delete(doc);                          // write\n    };\n    return useLock ? withLock(body) : body();\n  }\n  await Promise.all([goOffCall(\"alice\"), goOffCall(\"bob\")]);\n  return [...onCall];\n}\nconsole.log(\"snapshot isolation, no lock -> on call:\", await run(false), \"<- nobody!\");\nconsole.log(\"SELECT ... FOR UPDATE      -> on call:\", await run(true));\n"
},
{
"lang": "sql",
"code": "BEGIN;\nSELECT * FROM doctors WHERE on_call = true AND shift_id = 1234 FOR UPDATE;  -- lock the rows we depend on\nUPDATE doctors SET on_call = false WHERE name = 'alice' AND shift_id = 1234;\nCOMMIT;\n"
}
],
"takeaways": [
"Write skew happens when a decision is based on rows that another transaction changes."
]
},
"ddia-7-s5": {
"title": "Serializability by running transactions one at a time",
"intro": "The simplest way to be serializable is to actually run transactions serially on one thread, as stored procedures with no waiting on users.",
"blocks": [
{
"lang": "js",
"code": "class SerialExecutor {\n  constructor() { this.queue = Promise.resolve(); this.db = { seats: 2, bookings: [] }; }\n  submit(name, proc) { this.queue = this.queue.then(() => proc(this.db, name)); return this.queue; }\n}\nconst book = (db, who) => {\n  if (db.seats === 0) return who + \": sold out\";\n  db.seats--; db.bookings.push(who); return who + \": booked\";\n};\nconst ex = new SerialExecutor();\nconst results = await Promise.all([\"ann\", \"bob\", \"cat\", \"dan\"].map(n => ex.submit(n, book)));\nconsole.log(results, ex.db);\n"
}
],
"takeaways": [
"It works when transactions are short and data fits in memory; partitions allow scaling out."
],
"lang": "js"
},
"ddia-8-s2": {
"title": "Timeouts that adapt to observed latency",
"intro": "A fixed timeout is either too eager or too slow. Tracking recent round trips and setting the timeout to mean + several deviations adapts to the network.",
"blocks": [
{
"lang": "js",
"code": "class AdaptiveTimeout {\n  constructor() { this.mean = 100; this.dev = 20; }\n  observe(ms) {                                   // exponential moving averages, like TCP's RTO\n    const err = ms - this.mean;\n    this.mean += 0.125 * err;\n    this.dev += 0.25 * (Math.abs(err) - this.dev);\n  }\n  get timeout() { return Math.round(this.mean + 4 * this.dev); }\n}\nconst t = new AdaptiveTimeout();\nconst samples = [...Array(20)].map(() => 40 + Math.random() * 20).concat([...Array(20)].map(() => 150 + Math.random() * 80));\nsamples.forEach((ms, i) => { t.observe(ms); if (i % 5 === 4) console.log(\"after \" + (i + 1) + \" samples: timeout =\", t.timeout, \"ms\"); });\n"
}
],
"takeaways": [
"There is no \"correct\" timeout in an asynchronous network, only trade-offs."
],
"lang": "js"
},
"ddia-8-s3": {
"title": "Clock skew breaks last-write-wins",
"intro": "Node B's clock runs behind. Its later write gets an earlier timestamp, so last-write-wins keeps the older value.",
"blocks": [
{
"lang": "js",
"code": "const clocks = { A: 0, B: -30 };                 // B is 30 ms behind\nlet realTime = 1000;\nconst now = node => realTime + clocks[node];\n\nconst writes = [];\nwrites.push({ node: \"A\", value: \"x=1\", ts: now(\"A\") });   // really happens first\nrealTime += 10;\nwrites.push({ node: \"B\", value: \"x=2\", ts: now(\"B\") });   // really happens 10 ms later\n\nconst winner = writes.reduce((a, b) => (b.ts > a.ts ? b : a));\nconsole.log(writes);\nconsole.log(\"last-write-wins keeps:\", winner.value, \"<- but x=2 was the real last write\");\n"
}
],
"takeaways": [
"Wall clocks can't order events across machines reliably; use logical clocks or versions."
],
"lang": "js"
},
"ddia-8-s4": {
"title": "Fencing tokens stop a paused client",
"intro": "A client holding a lock may pause (GC, swap) past the lock's expiry. The storage only accepts writes with a token at least as high as the last one it saw.",
"blocks": [
{
"lang": "js",
"code": "let nextToken = 33;\nconst lockService = { holder: null, grant(c) { this.holder = c; return nextToken++; } };\nconst storage = {\n  maxToken: 0, file: \"\",\n  write(token, text) {\n    if (token < this.maxToken) return \"rejected (token \" + token + \" < \" + this.maxToken + \")\";\n    this.maxToken = token; this.file = text; return \"accepted\";\n  },\n};\nconst t1 = lockService.grant(\"client-1\");      // token 33\nconsole.log(\"client-1 pauses for a long GC... lock expires\");\nconst t2 = lockService.grant(\"client-2\");      // token 34\nconsole.log(\"client-2 writes:\", storage.write(t2, \"data from 2\"));\nconsole.log(\"client-1 wakes, writes:\", storage.write(t1, \"data from 1\"));\nconsole.log(\"file:\", storage.file);\n"
}
],
"takeaways": [
"The resource itself must check tokens; a client can't know it has been paused."
],
"lang": "js"
},
"ddia-9-s1": {
"title": "Is this history linearizable?",
"intro": "Linearizability means every read sees the latest completed write, as if there were one copy. Check a simple history of writes and reads on one register.",
"blocks": [
{
"lang": "js",
"code": "// Each op: [type, value, start, end] in ms. A read must return the value of\n// the latest write that finished before it started (or one that overlaps it).\nfunction check(history) {\n  const writes = history.filter(o => o[0] === \"w\");\n  for (const r of history.filter(o => o[0] === \"r\")) {\n    const done = writes.filter(w => w[3] < r[2]).sort((a, b) => a[3] - b[3]);\n    const latest = done.length ? done[done.length - 1][1] : 0;\n    const overlapping = writes.filter(w => w[2] < r[3] && w[3] >= r[2]).map(w => w[1]);\n    if (r[1] !== latest && !overlapping.includes(r[1])) return \"NOT linearizable: read \" + r[1] + \" at \" + r[2] + \"ms, but \" + latest + \" was already written\";\n  }\n  return \"linearizable\";\n}\nconsole.log(check([[\"w\", 1, 0, 10], [\"r\", 1, 12, 15], [\"w\", 2, 20, 30], [\"r\", 2, 25, 28], [\"r\", 2, 31, 33]]));\nconsole.log(check([[\"w\", 1, 0, 10], [\"w\", 2, 20, 30], [\"r\", 2, 31, 33], [\"r\", 1, 34, 36]]));\n"
}
],
"takeaways": [
"Once any reader has seen the new value, every later reader must see it too."
],
"lang": "js"
},
"ddia-9-s2": {
"title": "The cost: availability during a network partition",
"intro": "With a partition, a replica that insists on linearizability must refuse requests it can't confirm; one that stays available may serve stale data.",
"blocks": [
{
"lang": "js",
"code": "function replica(mode) {\n  let value = \"v1\", partitioned = false;\n  return {\n    cut() { partitioned = true; },\n    read() {\n      if (partitioned && mode === \"CP\") return \"error: can't reach the leader (unavailable)\";\n      return value + (partitioned ? \" (possibly stale)\" : \"\");\n    },\n  };\n}\nfor (const mode of [\"CP\", \"AP\"]) { const r = replica(mode); r.cut(); console.log(mode, \"->\", r.read()); }\n"
}
],
"takeaways": [
"Linearizable systems pay in availability during partitions and in latency all the time."
],
"lang": "js"
},
"ddia-9-s3": {
"title": "Lamport timestamps",
"intro": "Each node keeps a counter. It increments on every event and, on receiving a message, jumps past the sender's counter. Ordering by (counter, node) gives a total order consistent with causality.",
"blocks": [
{
"lang": "js",
"code": "class Node {\n  constructor(id) { this.id = id; this.c = 0; }\n  local(what) { this.c++; return { what, ts: [this.c, this.id] }; }\n  send(what) { this.c++; return { what, ts: [this.c, this.id], counter: this.c }; }\n  receive(msg, what) { this.c = Math.max(this.c, msg.counter) + 1; return { what, ts: [this.c, this.id] }; }\n}\nconst A = new Node(\"A\"), B = new Node(\"B\");\nconst ev = [];\nev.push(A.local(\"A writes x\"));\nconst m = A.send(\"A sends to B\"); ev.push(m);\nev.push(B.local(\"B does something\"));\nev.push(B.receive(m, \"B receives A's message\"));\nev.push(B.local(\"B writes y\"));\nev.sort((x, y) => x.ts[0] - y.ts[0] || x.ts[1].localeCompare(y.ts[1]));\nev.forEach(e => console.log(\"(\" + e.ts.join(\",\") + \")\", e.what));\n"
}
],
"takeaways": [
"Lamport clocks order events but can't tell you whether two events were concurrent."
],
"lang": "js"
},
"ddia-9-s4": {
"title": "Two-phase commit coordinator",
"intro": "Phase 1 asks every participant to prepare and promise to commit. Only if all say yes does phase 2 tell them to commit; any \"no\" aborts everywhere.",
"blocks": [
{
"lang": "js",
"code": "async function twoPhaseCommit(participants) {\n  const log = [];\n  const votes = await Promise.all(participants.map(async p => { const v = await p.prepare(); log.push(p.name + \" votes \" + (v ? \"yes\" : \"no\")); return v; }));\n  const decision = votes.every(Boolean) ? \"commit\" : \"abort\";\n  log.push(\"coordinator writes decision to its log: \" + decision);     // the point of no return\n  for (const p of participants) { await p[decision](); log.push(p.name + \" \" + decision + \"s\"); }\n  return log;\n}\nconst db = (name, ok = true) => ({ name, prepare: async () => ok, commit: async () => {}, abort: async () => {} });\nconsole.log((await twoPhaseCommit([db(\"orders\"), db(\"payments\"), db(\"inventory\")])).join(\"\\n\"));\nconsole.log(\"---\");\nconsole.log((await twoPhaseCommit([db(\"orders\"), db(\"payments\", false), db(\"inventory\")])).join(\"\\n\"));\n"
}
],
"takeaways": [
"If the coordinator crashes after prepare, participants are stuck \"in doubt\" until it recovers."
],
"lang": "js"
},
"ddia-9-s5": {
"title": "Majority voting for a leader",
"intro": "Consensus algorithms elect a leader per term and need a majority (quorum) of votes. Two candidates can't both win the same term, because two majorities always overlap.",
"blocks": [
{
"lang": "js",
"code": "function election(term, candidates, voters) {\n  const votes = {};\n  for (const v of voters) {\n    if (!v.up || v.votedIn === term) continue;\n    const choice = candidates.find(c => v.reachable.includes(c));\n    if (choice) { votes[choice] = (votes[choice] || 0) + 1; v.votedIn = term; }\n  }\n  const majority = Math.floor(voters.length / 2) + 1;\n  const winner = Object.entries(votes).find(([, n]) => n >= majority);\n  return { term, votes, majority, leader: winner ? winner[0] : \"none (retry with a new term)\" };\n}\nconst mk = (reach, up = true) => ({ up, reachable: reach, votedIn: 0 });\nconst voters = [mk([\"n1\"]), mk([\"n1\"]), mk([\"n2\"]), mk([\"n2\"]), mk([\"n1\", \"n2\"])];\nconsole.log(election(1, [\"n1\", \"n2\"], voters));\nvoters[0].up = false; voters[1].up = false; voters[4].up = false;\nconsole.log(election(2, [\"n1\", \"n2\"], voters), \"<- not enough nodes alive\");\n"
}
],
"takeaways": [
"With 5 nodes, consensus tolerates 2 failures; with 3 nodes, only 1."
],
"lang": "js"
},
"ddia-10-s1": {
"title": "A Unix-style pipeline in JavaScript",
"intro": "Find the five most requested URLs in an access log, the same way a chain of small Unix tools would: split, extract, count, sort, take the top.",
"blocks": [
{
"lang": "js",
"code": "const log = `1.2.3.4 - - [12/Jun/2025] \"GET /index.html HTTP/1.1\" 200\n5.6.7.8 - - [12/Jun/2025] \"GET /about.html HTTP/1.1\" 200\n1.2.3.4 - - [12/Jun/2025] \"GET /index.html HTTP/1.1\" 200\n9.9.9.9 - - [12/Jun/2025] \"GET /css/site.css HTTP/1.1\" 200\n5.6.7.8 - - [12/Jun/2025] \"GET /index.html HTTP/1.1\" 304\n1.2.3.4 - - [12/Jun/2025] \"GET /about.html HTTP/1.1\" 200`;\n\nconst top = log.split(\"\\n\")                     // cat access.log\n  .map(line => line.split(\" \")[5])              // awk '{print $7}'\n  .sort()                                       // sort\n  .reduce((m, u) => m.set(u, (m.get(u) || 0) + 1), new Map());   // uniq -c\nconst result = [...top].sort((a, b) => b[1] - a[1]).slice(0, 5);  // sort -rn | head -n 5\nresult.forEach(([url, n]) => console.log(String(n).padStart(4), url));\n"
},
{
"lang": "text",
"code": "cat access.log | awk '{print $7}' | sort | uniq -c | sort -r -n | head -n 5\n",
"label": "The same as a shell pipeline"
}
],
"takeaways": [
"Small tools with a uniform interface compose; MapReduce applies the same idea across machines."
]
},
"ddia-10-s2": {
"title": "MapReduce word count",
"intro": "The mapper emits (word, 1) pairs, the framework groups pairs by key (the shuffle), and the reducer sums each group. Each phase can run on many machines.",
"blocks": [
{
"lang": "js",
"code": "const documents = [\"the cat sat\", \"the dog sat down\", \"a cat and a dog\"];\nconst map = doc => doc.split(\" \").map(w => [w, 1]);\nconst shuffle = pairs => pairs.reduce((g, [k, v]) => g.set(k, [...(g.get(k) || []), v]), new Map());\nconst reduce = (key, values) => [key, values.reduce((a, b) => a + b, 0)];\n\n// Pretend each document is processed on a different machine:\nconst mapped = documents.flatMap(map);\nconst grouped = shuffle(mapped);\nconst counts = [...grouped].map(([k, vs]) => reduce(k, vs)).sort((a, b) => b[1] - a[1]);\nconsole.log(\"mapped pairs:\", mapped.length);\nconsole.log(counts);\n"
}
],
"takeaways": [
"The programmer writes only map and reduce; the framework handles distribution and retries."
],
"lang": "js"
},
"ddia-10-s3": {
"title": "Sort-merge join in a batch job",
"intro": "Join user activity events with the user database by sorting both inputs on user ID and walking them together, the way a reduce-side join does.",
"blocks": [
{
"lang": "js",
"code": "const events = [{ user: 3, url: \"/a\" }, { user: 1, url: \"/b\" }, { user: 3, url: \"/c\" }, { user: 2, url: \"/d\" }];\nconst users = [{ id: 2, birth: 1990 }, { id: 1, birth: 1985 }, { id: 3, birth: 2001 }];\n\nconst E = [...events].sort((a, b) => a.user - b.user);\nconst U = [...users].sort((a, b) => a.id - b.id);\nconst out = [];\nlet j = 0;\nfor (const e of E) {\n  while (j < U.length && U[j].id < e.user) j++;\n  if (U[j] && U[j].id === e.user) out.push({ url: e.url, user: e.user, birthYear: U[j].birth });\n}\nconsole.log(out);\n"
}
],
"takeaways": [
"Sorting puts matching keys next to each other, so the join needs no random lookups."
],
"lang": "js"
},
"ddia-10-s4": {
"title": "Dataflow: chaining operators without materialising every step",
"intro": "Instead of writing each stage's full output to disk, a dataflow engine streams records through a pipeline of operators. Generators show the idea.",
"blocks": [
{
"lang": "js",
"code": "function* read(n) { for (let i = 1; i <= n; i++) yield { id: i, amount: (i * 37) % 100 }; }\nfunction* filter(src, pred) { for (const x of src) if (pred(x)) yield x; }\nfunction* map(src, fn) { for (const x of src) yield fn(x); }\nfunction* take(src, n) { for (const x of src) { if (n-- <= 0) return; yield x; } }\n\nlet produced = 0;\nconst source = (function* () { for (const x of read(1_000_000)) { produced++; yield x; } })();\nconst pipeline = take(map(filter(source, r => r.amount > 90), r => ({ ...r, flagged: true })), 3);\nconsole.log([...pipeline]);\nconsole.log(\"records read:\", produced, \"of 1,000,000 (nothing was materialised)\");\n"
}
],
"takeaways": [
"Engines like Spark and Flink plan the whole graph, so they avoid needless intermediate writes."
],
"lang": "js"
},
"ddia-11-s1": {
"title": "A partitioned log with consumer offsets",
"intro": "Messages are appended to partitions and kept. Each consumer group just remembers an offset per partition, so it can resume or replay.",
"blocks": [
{
"lang": "js",
"code": "class Log {\n  constructor(partitions) { this.parts = Array.from({ length: partitions }, () => []); }\n  append(key, value) { const p = [...key].reduce((h, c) => h + c.charCodeAt(0), 0) % this.parts.length; this.parts[p].push(value); return p; }\n}\nclass Consumer {\n  constructor(log) { this.log = log; this.offsets = log.parts.map(() => 0); }\n  poll(max = 10) {\n    const out = [];\n    this.log.parts.forEach((part, p) => { while (this.offsets[p] < part.length && out.length < max) out.push(\"p\" + p + \"@\" + this.offsets[p] + \":\" + part[this.offsets[p]++]); });\n    return out;\n  }\n}\nconst log = new Log(2);\n[\"order-1 created\", \"order-2 created\", \"order-1 paid\", \"order-2 cancelled\"].forEach(m => log.append(m.split(\" \")[0], m));\nconst billing = new Consumer(log), audit = new Consumer(log);\nconsole.log(\"billing:\", billing.poll(3));\nconsole.log(\"billing next:\", billing.poll());\nconsole.log(\"audit (independent offsets):\", audit.poll());\naudit.offsets = [0, 0];\nconsole.log(\"audit replays from the start:\", audit.poll().length, \"messages\");\n"
}
],
"takeaways": [
"Messages with the same key go to the same partition, so their order is preserved."
],
"lang": "js"
},
"ddia-11-s2": {
"title": "Change data capture keeps a derived store in sync",
"intro": "Read the database's change stream in order and apply each change to a search index or cache. Replaying the log from the start rebuilds it.",
"blocks": [
{
"lang": "js",
"code": "const changes = [\n  { op: \"insert\", id: 1, doc: { title: \"Bread\", tags: [\"baking\"] } },\n  { op: \"insert\", id: 2, doc: { title: \"Pasta\", tags: [\"italian\"] } },\n  { op: \"update\", id: 1, doc: { title: \"Sourdough bread\", tags: [\"baking\", \"slow\"] } },\n  { op: \"delete\", id: 2 },\n];\nfunction applyAll(log) {\n  const search = new Map();          // word -> set of ids\n  const docs = new Map();\n  for (const c of log) {\n    const old = docs.get(c.id);\n    if (old) for (const w of old.title.toLowerCase().split(\" \")) search.get(w)?.delete(c.id);\n    if (c.op === \"delete\") { docs.delete(c.id); continue; }\n    docs.set(c.id, c.doc);\n    for (const w of c.doc.title.toLowerCase().split(\" \")) search.set(w, (search.get(w) || new Set()).add(c.id));\n  }\n  return Object.fromEntries([...search].filter(([, s]) => s.size).map(([w, s]) => [w, [...s]]));\n}\nconsole.log(\"search index:\", applyAll(changes));\n"
}
],
"takeaways": [
"The database stays the source of truth; every other store is derived from its log."
],
"lang": "js"
},
"ddia-11-s3": {
"title": "A stream operator: rolling counts per key",
"intro": "Stream processors run continuously, updating state as each event arrives. This one keeps a running count per page and emits an alert past a threshold.",
"blocks": [
{
"lang": "js",
"code": "async function* events() {\n  const pages = [\"/home\", \"/pricing\", \"/home\", \"/docs\", \"/home\", \"/pricing\", \"/home\"];\n  for (const p of pages) { await new Promise(r => setTimeout(r, 5)); yield { page: p, t: Date.now() }; }\n}\nconst counts = new Map();\nfor await (const e of events()) {\n  const n = (counts.get(e.page) || 0) + 1;\n  counts.set(e.page, n);\n  console.log(\"event\", e.page.padEnd(9), \"count\", n, n === 3 ? \" <- ALERT: trending\" : \"\");\n}\nconsole.log(Object.fromEntries(counts));\n"
}
],
"takeaways": [
"The state (here, the counts) must be checkpointed so it survives a crash."
],
"lang": "js"
},
"ddia-11-s4": {
"title": "Event-time windows and late events",
"intro": "Group events into one-minute windows by when they happened, not when they arrived. A watermark decides when a window is complete; later stragglers are handled separately.",
"blocks": [
{
"lang": "js",
"code": "const MIN = 60_000;\n// [eventTime, arrivalTime] in ms: one event from a phone that was offline arrives very late\nconst evs = [[5_000, 6_000], [30_000, 31_000], [62_000, 63_000], [50_000, 70_000], [125_000, 126_000], [40_000, 200_000]];\nconst windows = new Map(), closed = new Set();\nconst ALLOWED_DELAY = 30_000;\nfor (const [evt, arr] of evs.sort((a, b) => a[1] - b[1])) {\n  const watermark = arr - ALLOWED_DELAY;                       // \"we've probably seen everything before this\"\n  for (const w of windows.keys()) if (w + MIN <= watermark && !closed.has(w)) { closed.add(w); console.log(\"window\", w / MIN, \"closed with\", windows.get(w), \"events\"); }\n  const w = Math.floor(evt / MIN) * MIN;\n  if (closed.has(w)) { console.log(\"late event at\", evt / 1000 + \"s arrived at\", arr / 1000 + \"s -> sent to corrections\"); continue; }\n  windows.set(w, (windows.get(w) || 0) + 1);\n}\nconsole.log(\"by processing time, the 50s event would have landed in minute\", Math.floor(70_000 / MIN));\n"
}
],
"takeaways": [
"Event time gives correct answers; watermarks trade completeness against waiting."
],
"lang": "js"
},
"ddia-11-s5": {
"title": "Stream-table join: enriching events with a local table",
"intro": "Keep a local copy of a table (kept fresh from its change stream) and look up each event against it, instead of querying a remote database per event.",
"blocks": [
{
"lang": "js",
"code": "const profiles = new Map();                       // local copy built from the users changelog\nconst changelog = [{ id: 1, country: \"IN\" }, { id: 2, country: \"UK\" }];\nchangelog.forEach(c => profiles.set(c.id, c));\n\nconst clicks = [{ user: 1, ad: \"a7\" }, { user: 2, ad: \"b3\" }];\nconst enrich = e => ({ ...e, country: profiles.get(e.user)?.country ?? \"unknown\" });\nconsole.log(clicks.map(enrich));\n\nprofiles.set(2, { id: 2, country: \"IE\" });        // user 2 moves; change arrives on the stream\nconsole.log(enrich({ user: 2, ad: \"c9\" }));\n"
}
],
"takeaways": [
"The join's result depends on timing: an event is joined with the table as it was when the event was processed."
],
"lang": "js"
},
"ddia-12-s1": {
"title": "Deriving several views from one event log",
"intro": "Rather than writing to many systems from application code, append events to one log and derive each view from it. Every view agrees because they share one order.",
"blocks": [
{
"lang": "js",
"code": "const log = [\n  { type: \"OrderPlaced\", id: \"o1\", user: \"ann\", total: 40 },\n  { type: \"OrderPlaced\", id: \"o2\", user: \"bob\", total: 25 },\n  { type: \"OrderCancelled\", id: \"o1\" },\n  { type: \"OrderPlaced\", id: \"o3\", user: \"ann\", total: 15 },\n];\nconst views = {\n  ordersById: (s, e) => (e.type === \"OrderPlaced\" ? { ...s, [e.id]: e } : e.type === \"OrderCancelled\" ? (({ [e.id]: _, ...rest }) => rest)(s) : s),\n  spendByUser: (s, e, all) => e.type === \"OrderPlaced\" ? { ...s, [e.user]: (s[e.user] || 0) + e.total } : e.type === \"OrderCancelled\" ? (o => ({ ...s, [o.user]: s[o.user] - o.total }))(all.find(x => x.id === e.id && x.type === \"OrderPlaced\")) : s,\n  eventCount: s => s + 1,\n};\nfor (const [name, fn] of Object.entries(views)) console.log(name, \"=\", JSON.stringify(log.reduce((s, e) => fn(s, e, log), name === \"eventCount\" ? 0 : {})));\n"
}
],
"takeaways": [
"Adding a new view later is just replaying the log through a new function."
],
"lang": "js"
},
"ddia-12-s2": {
"title": "Unbundling: a materialised view that updates itself",
"intro": "Treat a cache like a database index that the system maintains for you: subscribe it to the change stream instead of updating it by hand.",
"blocks": [
{
"lang": "js",
"code": "class Table {\n  constructor() { this.rows = new Map(); this.subs = []; }\n  subscribe(fn) { this.subs.push(fn); for (const r of this.rows.values()) fn({ op: \"upsert\", row: r }); }\n  upsert(row) { this.rows.set(row.id, row); this.subs.forEach(f => f({ op: \"upsert\", row })); }\n}\nconst products = new Table();\nproducts.upsert({ id: 1, name: \"Kettle\", price: 30, inStock: true });\n\nconst inStockView = new Map();                 // a \"materialised view\" kept fresh automatically\nproducts.subscribe(({ row }) => (row.inStock ? inStockView.set(row.id, row.name) : inStockView.delete(row.id)));\n\nproducts.upsert({ id: 2, name: \"Toaster\", price: 25, inStock: true });\nproducts.upsert({ id: 1, name: \"Kettle\", price: 30, inStock: false });\nconsole.log(\"in stock:\", [...inStockView.values()]);\n"
}
],
"takeaways": [
"Dataflow systems let you compose storage and indexes like Unix tools compose programs."
],
"lang": "js"
},
"ddia-12-s3": {
"title": "End-to-end idempotency with request IDs",
"intro": "Retries at any layer can duplicate a request. Generate a unique ID at the client and have the database reject IDs it has already processed.",
"blocks": [
{
"lang": "js",
"code": "const processed = new Set();\nconst balances = { ann: 100, bob: 0 };\nfunction transfer({ requestId, from, to, amount }) {\n  if (processed.has(requestId)) return \"duplicate ignored (\" + requestId + \")\";\n  processed.add(requestId);                 // in SQL: a UNIQUE constraint on request_id, same transaction\n  balances[from] -= amount; balances[to] += amount;\n  return \"applied\";\n}\nconst req = { requestId: crypto.randomUUID(), from: \"ann\", to: \"bob\", amount: 30 };\nconsole.log(transfer(req));\nconsole.log(transfer(req), \"<- the client timed out and retried\");\nconsole.log(balances);\n"
},
{
"lang": "sql",
"code": "CREATE TABLE requests (request_id UUID PRIMARY KEY);\nBEGIN;\nINSERT INTO requests (request_id) VALUES ('0286FDB8-...');  -- fails if already processed\nUPDATE accounts SET balance = balance - 30 WHERE id = 'ann';\nUPDATE accounts SET balance = balance + 30 WHERE id = 'bob';\nCOMMIT;\n"
}
],
"takeaways": [
"Only the end-to-end check (client ID through to storage) catches duplicates from every layer."
]
},
"ddia-12-s4": {
"title": "Privacy by design: minimise and expire personal data",
"intro": "Store only what you need, pseudonymise identifiers, and delete data on a schedule.",
"blocks": [
{
"lang": "js",
"code": "async function pseudonym(id, secret) {\n  const key = await crypto.subtle.importKey(\"raw\", new TextEncoder().encode(secret), { name: \"HMAC\", hash: \"SHA-256\" }, false, [\"sign\"]);\n  const sig = await crypto.subtle.sign(\"HMAC\", key, new TextEncoder().encode(id));\n  return [...new Uint8Array(sig)].slice(0, 6).map(b => b.toString(16).padStart(2, \"0\")).join(\"\");\n}\nconst RETENTION_DAYS = 30;\nconst raw = [\n  { email: \"asha@example.com\", page: \"/pricing\", ip: \"10.1.2.3\", ageDays: 3 },\n  { email: \"ravi@example.com\", page: \"/docs\", ip: \"10.9.8.7\", ageDays: 45 },\n];\nconst stored = [];\nfor (const e of raw.filter(e => e.ageDays <= RETENTION_DAYS))          // drop expired data\n  stored.push({ user: await pseudonym(e.email, \"rotate-me-yearly\"), page: e.page });   // no email, no IP\nconsole.log(stored);\n"
}
],
"takeaways": [
"Data you never collect can't leak; data you delete on time can't be misused later."
],
"lang": "js"
}
});
