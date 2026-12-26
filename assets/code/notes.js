// Generated code examples (original). Each key is <page>-<section id>.
window.CODE_EXAMPLES = Object.assign(window.CODE_EXAMPLES || {}, {
"notes-fundamentals-s1": {
"title": "Latency vs throughput: batching",
"intro": "Sending items one by one gives each a short wait but low throughput; batching raises throughput at the cost of some items waiting for the batch to fill.",
"blocks": [
{
"lang": "js",
"code": "// Each network call costs a fixed 10 ms overhead plus 1 ms per item.\nconst cost = n => 10 + n * 1;\nfunction simulate(batchSize, items = 1000) {\n  const calls = Math.ceil(items / batchSize);\n  const totalMs = calls * cost(batchSize);\n  const throughput = Math.round(items / (totalMs / 1000));\n  const worstWait = cost(batchSize) + (batchSize - 1);       // first item waits for the batch to fill and be sent\n  return { batchSize, calls, throughput: throughput + \" items/s\", worstLatency: worstWait + \" ms\" };\n}\nfor (const b of [1, 10, 100, 500]) console.log(simulate(b));\n"
}
],
"takeaways": [
"Throughput and latency pull in different directions; pick the batch size from your latency budget."
],
"lang": "js"
},
"notes-fundamentals-s2": {
"title": "Eventual consistency with background sync",
"intro": "Writes land on one replica and spread to others later. Reads in between can differ; given time with no new writes, all replicas agree.",
"blocks": [
{
"lang": "js",
"code": "const sleep = ms => new Promise(r => setTimeout(r, ms));\nconst replicas = [{ name: \"r1\", v: \"old\" }, { name: \"r2\", v: \"old\" }, { name: \"r3\", v: \"old\" }];\nasync function write(v) {\n  replicas[0].v = v;                                     // ack after one replica\n  replicas.slice(1).forEach((r, i) => setTimeout(() => (r.v = v), 20 * (i + 1)));   // others catch up\n}\nconst snapshot = () => replicas.map(r => r.name + \"=\" + r.v).join(\"  \");\nawait write(\"new\");\nconsole.log(\"t=0ms  \", snapshot());\nawait sleep(25); console.log(\"t=25ms \", snapshot());\nawait sleep(30); console.log(\"t=55ms \", snapshot(), \"<- converged\");\n"
}
],
"takeaways": [
"Weak, eventual and strong consistency are a spectrum of how soon reads see writes."
],
"lang": "js"
},
"notes-fundamentals-s3": {
"title": "Active-passive failover with heartbeats",
"intro": "The standby watches the active server's heartbeats and takes over its address if they stop.",
"blocks": [
{
"lang": "js",
"code": "const sleep = ms => new Promise(r => setTimeout(r, ms));\nconst vip = { owner: \"active\" };                         // the shared virtual IP\nlet activeAlive = true, lastBeat = Date.now();\n\nconst heartbeats = setInterval(() => { if (activeAlive) lastBeat = Date.now(); }, 10);\nconst watch = setInterval(() => {\n  if (Date.now() - lastBeat > 50 && vip.owner === \"active\") { vip.owner = \"standby\"; console.log(\"standby: no heartbeat for 50 ms, taking over the IP\"); }\n}, 10);\n\nfor (let i = 0; i < 3; i++) { await sleep(30); console.log(\"request served by\", vip.owner); }\nactiveAlive = false; console.log(\"active server crashes\");\nfor (let i = 0; i < 4; i++) { await sleep(30); console.log(\"request served by\", vip.owner); }\nclearInterval(heartbeats); clearInterval(watch);\n"
}
],
"takeaways": [
"Active-active spreads load over both; active-passive keeps a warm spare. Either way data must be replicated."
],
"lang": "js"
},
"notes-fundamentals-s4": {
"title": "Weighted and least-connections load balancing",
"intro": "Two common strategies beyond round robin: send more traffic to bigger servers, or to whoever has the fewest requests in flight.",
"blocks": [
{
"lang": "js",
"code": "function weighted(servers) {\n  const ring = servers.flatMap(s => Array(s.weight).fill(s.name));\n  let i = 0; return () => ring[i++ % ring.length];\n}\nconst pickW = weighted([{ name: \"big\", weight: 3 }, { name: \"small\", weight: 1 }]);\nconsole.log(\"weighted:\", Array.from({ length: 8 }, pickW).join(\" \"));\n\nconst active = { a: 0, b: 0, c: 0 };\nconst leastConn = () => Object.entries(active).sort((x, y) => x[1] - y[1])[0][0];\nconst durations = [50, 5, 5, 40, 5, 5];                // some requests are slow\nconst order = [];\nfor (const d of durations) { const s = leastConn(); active[s]++; order.push(s); setTimeout(() => active[s]--, d); await new Promise(r => setTimeout(r, 8)); }\nconsole.log(\"least connections:\", order.join(\" \"));\n"
}
],
"takeaways": [
"Least-connections adapts when some requests take much longer than others."
],
"lang": "js"
},
"notes-fundamentals-s5": {
"title": "An API gateway in front of microservices",
"intro": "One entry point authenticates, routes by path to the right service, and aggregates calls so clients don't talk to every service.",
"blocks": [
{
"lang": "js",
"code": "const services = {\n  users: async id => ({ id, name: \"Asha\" }),\n  orders: async id => [{ id: \"o1\", total: 40 }, { id: \"o2\", total: 15 }],\n};\nconst routes = [[/^\\/users\\/(\\w+)$/, (m) => services.users(m[1])], [/^\\/orders\\/(\\w+)$/, (m) => services.orders(m[1])]];\n\nasync function gateway(req) {\n  if (req.headers.authorization !== \"Bearer good-token\") return { status: 401 };\n  if (req.path.startsWith(\"/dashboard/\")) {                     // aggregation endpoint\n    const id = req.path.split(\"/\")[2];\n    const [user, orders] = await Promise.all([services.users(id), services.orders(id)]);\n    return { status: 200, body: { user, orderCount: orders.length } };\n  }\n  for (const [re, handler] of routes) { const m = req.path.match(re); if (m) return { status: 200, body: await handler(m) }; }\n  return { status: 404 };\n}\nconst auth = { authorization: \"Bearer good-token\" };\nconsole.log(await gateway({ path: \"/users/7\", headers: auth }));\nconsole.log(await gateway({ path: \"/dashboard/7\", headers: auth }));\nconsole.log(await gateway({ path: \"/orders/7\", headers: {} }));\n"
}
],
"takeaways": [
"Gateways centralise cross-cutting concerns: auth, rate limits, routing and logging."
],
"lang": "js"
},
"notes-fundamentals-s6": {
"title": "Indexes and denormalisation in SQL",
"intro": "An index turns a full scan into a quick lookup. Denormalising copies data to avoid a join on hot reads, at the cost of keeping copies in sync.",
"blocks": [
{
"lang": "sql",
"code": "-- Without an index this scans every row:\nSELECT * FROM orders WHERE customer_id = 42 ORDER BY created_at DESC LIMIT 20;\n\n-- A composite index matches both the filter and the sort:\nCREATE INDEX idx_orders_customer_created ON orders (customer_id, created_at DESC);\n\n-- Denormalised: store the author's name on each post to skip a join on the feed\nALTER TABLE posts ADD COLUMN author_name TEXT;\nUPDATE posts p SET author_name = u.name FROM users u WHERE u.id = p.author_id;\n-- ...and remember to update posts when a user renames themselves.\n"
},
{
"lang": "js",
"code": "const rows = Array.from({ length: 200_000 }, (_, i) => ({ id: i, customer: i % 5000 }));\nlet t = performance.now();\nconst scan = rows.filter(r => r.customer === 42);\nconst scanMs = performance.now() - t;\nconst index = new Map(); for (const r of rows) (index.get(r.customer) || index.set(r.customer, []).get(r.customer)).push(r);\nt = performance.now();\nconst hit = index.get(42);\nconst idxMs = performance.now() - t;\nconsole.log(\"full scan:\", scan.length, \"rows in\", scanMs.toFixed(2), \"ms | index:\", hit.length, \"rows in\", idxMs.toFixed(3), \"ms\");\n",
"label": "Why it matters: scan vs index"
}
],
"takeaways": [
"Indexes speed up reads but slow down writes and use space; add them for real query patterns."
]
},
"notes-fundamentals-s7": {
"title": "Write-through vs write-behind caching",
"intro": "Write-through updates the cache and database together (safe, slower writes). Write-behind updates the cache and flushes to the database later (fast, risk of loss).",
"blocks": [
{
"lang": "js",
"code": "const sleep = ms => new Promise(r => setTimeout(r, ms));\nfunction makeStore(mode) {\n  const cache = new Map(), db = new Map(), pending = [];\n  return {\n    async set(k, v) {\n      cache.set(k, v);\n      if (mode === \"through\") { await sleep(20); db.set(k, v); }       // wait for the DB\n      else pending.push([k, v]);                                         // flush later\n    },\n    async flush() { await sleep(20); for (const [k, v] of pending.splice(0)) db.set(k, v); },\n    crash() { cache.clear(); pending.length = 0; },\n    db,\n  };\n}\nfor (const mode of [\"through\", \"behind\"]) {\n  const s = makeStore(mode); const t0 = Date.now();\n  for (let i = 0; i < 5; i++) await s.set(\"k\" + i, i);\n  const ms = Date.now() - t0;\n  s.crash();\n  console.log(\"write-\" + mode + \": 5 writes took \" + ms + \" ms; after a crash the DB has \" + s.db.size + \" keys\");\n}\n"
}
],
"takeaways": [
"Cache-aside (lazy loading) is the most common; write-through and write-behind suit write-heavy paths."
],
"lang": "js"
},
"notes-fundamentals-s8": {
"title": "Back pressure with a bounded queue",
"intro": "If producers are faster than consumers, an unbounded queue grows until memory runs out. A bounded queue rejects (or slows) producers instead.",
"blocks": [
{
"lang": "js",
"code": "const sleep = ms => new Promise(r => setTimeout(r, ms));\nclass BoundedQueue {\n  constructor(max) { this.items = []; this.max = max; this.rejected = 0; }\n  offer(x) { if (this.items.length >= this.max) { this.rejected++; return false; } this.items.push(x); return true; }\n  take() { return this.items.shift(); }\n}\nconst q = new BoundedQueue(5);\nlet produced = 0, consumed = 0, running = true;\n(async () => { while (running) { if (q.take() !== undefined) consumed++; await sleep(10); } })();   // slow consumer\nfor (let i = 0; i < 40; i++) { produced++; if (!q.offer(i) && i % 5 === 0) console.log(\"producer told to back off (HTTP 503 / retry later)\"); await sleep(3); }\nrunning = false;\nconsole.log({ produced, consumed, rejected: q.rejected, queued: q.items.length });\n"
}
],
"takeaways": [
"Rejecting early with a clear \"try later\" is better than slowing down for everyone."
],
"lang": "js"
},
"notes-fundamentals-s9": {
"title": "REST vs RPC style for the same operation",
"intro": "REST models resources and uses HTTP verbs; RPC exposes actions as named procedures. Both can work; they shape the API differently.",
"blocks": [
{
"lang": "js",
"code": "const db = { users: new Map([[\"7\", { id: \"7\", name: \"Asha\", status: \"active\" }]]) };\n// REST: resource URLs + verbs\nfunction rest(method, path, body) {\n  const m = path.match(/^\\/users\\/(\\w+)$/);\n  if (!m) return { status: 404 };\n  if (method === \"GET\") return { status: 200, body: db.users.get(m[1]) };\n  if (method === \"PATCH\") { Object.assign(db.users.get(m[1]), body); return { status: 200, body: db.users.get(m[1]) }; }\n  return { status: 405 };\n}\n// RPC: one endpoint, named procedures\nconst procedures = {\n  getUser: ({ id }) => db.users.get(id),\n  suspendUser: ({ id }) => { db.users.get(id).status = \"suspended\"; return { ok: true }; },\n};\nconst rpc = (method, params) => (procedures[method] ? { result: procedures[method](params) } : { error: \"unknown method\" });\n\nconsole.log(\"REST GET /users/7 ->\", rest(\"GET\", \"/users/7\"));\nconsole.log(\"REST PATCH /users/7 ->\", rest(\"PATCH\", \"/users/7\", { name: \"Asha K\" }));\nconsole.log(\"RPC suspendUser ->\", rpc(\"suspendUser\", { id: \"7\" }), rpc(\"getUser\", { id: \"7\" }));\n"
}
],
"takeaways": [
"REST suits public CRUD-style APIs; RPC (gRPC, Thrift) suits internal, action-heavy calls."
],
"lang": "js"
},
"notes-fundamentals-s10": {
"title": "Two security basics: hashed passwords and parameterised queries",
"intro": "Never store plain passwords: store a slow, salted hash. Never build SQL by joining strings with user input: pass values as parameters.",
"blocks": [
{
"lang": "js",
"code": "async function hashPassword(password, salt = crypto.getRandomValues(new Uint8Array(16))) {\n  const key = await crypto.subtle.importKey(\"raw\", new TextEncoder().encode(password), \"PBKDF2\", false, [\"deriveBits\"]);\n  const bits = await crypto.subtle.deriveBits({ name: \"PBKDF2\", salt, iterations: 200_000, hash: \"SHA-256\" }, key, 256);\n  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, \"0\")).join(\"\");\n  return { salt: hex(salt), hash: hex(bits) };\n}\nconst stored = await hashPassword(\"correct horse battery staple\");\nconsole.log(\"stored:\", stored);\nconst salt = Uint8Array.from(stored.salt.match(/../g).map(h => parseInt(h, 16)));\nconsole.log(\"login ok?\", (await hashPassword(\"correct horse battery staple\", salt)).hash === stored.hash);\nconsole.log(\"wrong password ok?\", (await hashPassword(\"hunter2\", salt)).hash === stored.hash);\n\nconst userInput = \"x' OR '1'='1\";\nconsole.log(\"UNSAFE:\", \"SELECT * FROM users WHERE name = '\" + userInput + \"'\");\nconsole.log(\"SAFE:  \", { text: \"SELECT * FROM users WHERE name = $1\", values: [userInput] });\n"
}
],
"takeaways": [
"Use a vetted algorithm (bcrypt, scrypt, Argon2 or PBKDF2) and let the database driver bind parameters."
],
"lang": "js"
},
"notes-lld-s1": {
"title": "Encapsulation, inheritance and polymorphism",
"intro": "A small payment example: private state behind methods, a base class, and subclasses that the caller uses through one interface.",
"blocks": [
{
"lang": "js",
"code": "class PaymentMethod {\n  #balance;                                       // private: only methods can touch it\n  constructor(owner, balance) { this.owner = owner; this.#balance = balance; }\n  get balance() { return this.#balance; }\n  pay(amount) {\n    const fee = this.fee(amount);\n    if (amount + fee > this.#balance) return this.owner + \": declined\";\n    this.#balance -= amount + fee;\n    return this.owner + \": paid \" + amount + \" (+\" + fee + \" fee) via \" + this.constructor.name;\n  }\n  fee() { return 0; }\n}\nclass CreditCard extends PaymentMethod { fee(a) { return Math.round(a * 0.02); } }\nclass Wallet extends PaymentMethod { }\nclass Upi extends PaymentMethod { fee() { return 0; } }\n\nconst methods = [new CreditCard(\"ann\", 500), new Wallet(\"bob\", 50), new Upi(\"cat\", 300)];\nfor (const m of methods) console.log(m.pay(100));                 // same call, different behaviour\nconsole.log(methods.map(m => m.owner + \"=\" + m.balance));\n"
}
],
"takeaways": [
"Callers depend on the base type; new payment methods don't change calling code."
],
"lang": "js"
},
"notes-lld-s2": {
"title": "Composition over inheritance",
"intro": "Instead of a deep class tree (FlyingSwimmingDuck...), build objects from small behaviour pieces.",
"blocks": [
{
"lang": "js",
"code": "const canFly = self => ({ fly: () => self.name + \" flies\" });\nconst canSwim = self => ({ swim: () => self.name + \" swims\" });\nconst canQuack = self => ({ speak: () => self.name + \" says quack\" });\n\nfunction makeAnimal(name, ...abilities) {\n  const self = { name };\n  return Object.assign(self, ...abilities.map(a => a(self)));\n}\nconst duck = makeAnimal(\"Duck\", canFly, canSwim, canQuack);\nconst penguin = makeAnimal(\"Penguin\", canSwim);\nconsole.log(duck.fly(), \"|\", duck.swim(), \"|\", duck.speak());\nconsole.log(penguin.swim(), \"| can fly?\", typeof penguin.fly === \"function\");\n"
}
],
"takeaways": [
"\"Has-a\" relationships are easier to change than \"is-a\" hierarchies."
],
"lang": "js"
},
"notes-lld-s3": {
"title": "Dependency inversion: depend on interfaces",
"intro": "A notifier that creates its own email client is hard to test or change. Passing the sender in makes high-level code independent of low-level details.",
"blocks": [
{
"lang": "js",
"code": "// High-level policy: knows nothing about email or SMS specifics.\nclass OrderService {\n  constructor(notifier) { this.notifier = notifier; }\n  place(order) { /* save order... */ return this.notifier.send(order.user, \"Order \" + order.id + \" confirmed\"); }\n}\n// Low-level details implement the same small interface: send(to, text)\nconst emailSender = { send: (to, text) => \"EMAIL to \" + to + \": \" + text };\nconst smsSender = { send: (to, text) => \"SMS to \" + to + \": \" + text };\nconst fakeSender = { sent: [], send(to, text) { this.sent.push([to, text]); return \"recorded\"; } };   // for tests\n\nconsole.log(new OrderService(emailSender).place({ id: 1, user: \"ann@example.com\" }));\nconsole.log(new OrderService(smsSender).place({ id: 2, user: \"+91-90000\" }));\nconst test = new OrderService(fakeSender); test.place({ id: 3, user: \"x\" });\nconsole.log(\"test saw:\", fakeSender.sent);\n"
}
],
"takeaways": [
"This is the \"D\" in SOLID; the other letters push in the same direction: small, focused, swappable parts."
],
"lang": "js"
},
"notes-lld-s4": {
"title": "Four everyday design patterns",
"intro": "Strategy, Observer, Factory and Singleton in a few lines each.",
"blocks": [
{
"lang": "js",
"code": "// Strategy: swap an algorithm at runtime\nconst pricing = { regular: p => p, sale: p => p * 0.8, member: p => p * 0.9 };\nconst checkout = (price, strategy) => pricing[strategy](price);\nconsole.log(\"strategy:\", [\"regular\", \"sale\", \"member\"].map(s => s + \"=\" + checkout(100, s)).join(\" \"));\n\n// Observer: subscribers get notified of events\nclass EventBus { constructor() { this.subs = {}; } on(e, fn) { (this.subs[e] = this.subs[e] || []).push(fn); } emit(e, d) { (this.subs[e] || []).forEach(fn => fn(d)); } }\nconst bus = new EventBus();\nbus.on(\"order\", o => console.log(\"observer: email receipt for\", o.id));\nbus.on(\"order\", o => console.log(\"observer: update stock for\", o.id));\nbus.emit(\"order\", { id: 17 });\n\n// Factory: one place decides which class to build\nclass Car { wheels = 4; } class Bike { wheels = 2; } class Truck { wheels = 6; }\nconst vehicleFactory = type => ({ car: Car, bike: Bike, truck: Truck })[type] ? new ({ car: Car, bike: Bike, truck: Truck })[type]() : null;\nconsole.log(\"factory:\", [\"car\", \"bike\", \"truck\"].map(t => t + \" has \" + vehicleFactory(t).wheels + \" wheels\").join(\", \"));\n\n// Singleton: one shared instance\nconst Config = (() => { let instance; return { get: () => (instance ??= { env: \"prod\", createdAt: Date.now() }) }; })();\nconsole.log(\"singleton:\", Config.get() === Config.get());\n"
}
],
"takeaways": [
"Learn patterns as names for common solutions, not as rules to apply everywhere."
],
"lang": "js"
},
"notes-lld-s6": {
"title": "A mutex for async code",
"intro": "Even single-threaded JavaScript has races across awaits. A tiny mutex makes \"check then act\" sequences safe.",
"blocks": [
{
"lang": "js",
"code": "class Mutex {\n  constructor() { this.tail = Promise.resolve(); }\n  lock() { let release; const next = new Promise(r => (release = r)); const prev = this.tail; this.tail = prev.then(() => next); return prev.then(() => release); }\n}\nconst sleep = ms => new Promise(r => setTimeout(r, ms));\nasync function run(useMutex) {\n  let tickets = 1; const sold = []; const m = new Mutex();\n  async function buy(who) {\n    const release = useMutex ? await m.lock() : () => {};\n    try { if (tickets > 0) { await sleep(5); tickets--; sold.push(who); } }\n    finally { release(); }\n  }\n  await Promise.all([\"ann\", \"bob\", \"cat\"].map(buy));\n  return { sold, ticketsLeft: tickets };\n}\nconsole.log(\"no lock:  \", await run(false), \"<- oversold\");\nconsole.log(\"with lock:\", await run(true));\n"
}
],
"takeaways": [
"The same idea in threads: protect shared state with a lock, keep critical sections short, avoid lock-ordering deadlocks."
],
"lang": "js"
},
"notes-lld-s7": {
"title": "A parking lot, designed step by step",
"intro": "Classes for spots, vehicles and the lot; the lot picks the smallest free spot that fits and issues a ticket.",
"blocks": [
{
"lang": "js",
"code": "const SIZES = [\"bike\", \"compact\", \"large\"];\nclass Spot { constructor(id, size) { this.id = id; this.size = size; this.vehicle = null; } fits(v) { return !this.vehicle && SIZES.indexOf(this.size) >= SIZES.indexOf(v.size); } }\nclass Vehicle { constructor(plate, size) { this.plate = plate; this.size = size; } }\nclass ParkingLot {\n  constructor(spec) { this.spots = []; let id = 1; for (const [size, n] of Object.entries(spec)) for (let i = 0; i < n; i++) this.spots.push(new Spot(id++, size)); this.tickets = new Map(); }\n  park(v, now) {\n    const spot = this.spots.filter(s => s.fits(v)).sort((a, b) => SIZES.indexOf(a.size) - SIZES.indexOf(b.size))[0];\n    if (!spot) return v.plate + \": lot full for \" + v.size;\n    spot.vehicle = v; this.tickets.set(v.plate, { spot, since: now });\n    return v.plate + \" -> spot \" + spot.id + \" (\" + spot.size + \")\";\n  }\n  leave(plate, now) {\n    const t = this.tickets.get(plate); if (!t) return \"no ticket\";\n    t.spot.vehicle = null; this.tickets.delete(plate);\n    const hours = Math.ceil((now - t.since) / 3600_000);\n    return plate + \" pays \" + hours * ({ bike: 10, compact: 30, large: 50 })[t.spot.size];\n  }\n}\nconst lot = new ParkingLot({ bike: 1, compact: 2, large: 1 });\nconst H = 3600_000;\nfor (const v of [new Vehicle(\"MH01\", \"compact\"), new Vehicle(\"MH02\", \"bike\"), new Vehicle(\"MH03\", \"bike\"), new Vehicle(\"MH04\", \"large\"), new Vehicle(\"MH05\", \"large\")]) console.log(lot.park(v, 0));\nconsole.log(lot.leave(\"MH01\", 2.5 * H));\n"
}
],
"takeaways": [
"Start from requirements, name the nouns (classes) and verbs (methods), then handle the edge cases."
],
"lang": "js"
},
"notes-lld-s8": {
"title": "LRU cache in O(1)",
"intro": "A classic practice problem. A Map remembers insertion order, so deleting and re-inserting a key moves it to the \"most recent\" end.",
"blocks": [
{
"lang": "js",
"code": "class LRUCache {\n  constructor(capacity) { this.capacity = capacity; this.map = new Map(); }\n  get(key) {\n    if (!this.map.has(key)) return -1;\n    const v = this.map.get(key); this.map.delete(key); this.map.set(key, v);   // mark as most recent\n    return v;\n  }\n  put(key, value) {\n    if (this.map.has(key)) this.map.delete(key);\n    else if (this.map.size === this.capacity) this.map.delete(this.map.keys().next().value);   // evict least recent\n    this.map.set(key, value);\n  }\n}\nconst c = new LRUCache(2);\nc.put(\"a\", 1); c.put(\"b\", 2);\nconsole.log(c.get(\"a\"));      // 1, \"a\" is now most recent\nc.put(\"c\", 3);                // evicts \"b\"\nconsole.log(c.get(\"b\"), c.get(\"c\"), [...c.map.keys()]);\n"
}
],
"takeaways": [
"In languages without an ordered map, use a hash map plus a doubly linked list."
],
"lang": "js"
},
"notes-interview-prep-s3": {
"title": "Reading constraints: which complexity will pass?",
"intro": "Online judges allow roughly 10^8 simple operations per second. From the input size you can tell which complexity you need.",
"blocks": [
{
"lang": "js",
"code": "const budget = 1e8;\nconst options = { \"O(n)\": n => n, \"O(n log n)\": n => n * Math.log2(n), \"O(n^2)\": n => n * n, \"O(n^3)\": n => n ** 3, \"O(2^n)\": n => 2 ** n };\nfor (const n of [20, 500, 5000, 1e5, 1e6]) {\n  const ok = Object.entries(options).filter(([, f]) => f(n) <= budget).map(([k]) => k);\n  console.log(\"n = \" + n.toLocaleString().padEnd(9), \"fits:\", ok.join(\", \") || \"only O(log n)/O(1)\");\n}\n"
}
],
"takeaways": [
"n ≤ 20 hints at backtracking or bitmasks; n ≈ 10^5 needs O(n log n) or better."
],
"lang": "js"
},
"notes-interview-prep-s4": {
"title": "Three coding patterns: two pointers, sliding window, BFS",
"intro": "Short templates for the patterns that solve a large share of interview questions.",
"blocks": [
{
"lang": "js",
"code": "// Two pointers: pair in a sorted array that sums to target\nfunction pairSum(a, target) {\n  let i = 0, j = a.length - 1;\n  while (i < j) { const s = a[i] + a[j]; if (s === target) return [a[i], a[j]]; s < target ? i++ : j--; }\n  return null;\n}\nconsole.log(\"two pointers:\", pairSum([1, 3, 4, 6, 8, 11], 10));\n\n// Sliding window: longest substring without repeating characters\nfunction longestUnique(s) {\n  const last = new Map(); let start = 0, best = \"\";\n  for (let i = 0; i < s.length; i++) {\n    if (last.has(s[i]) && last.get(s[i]) >= start) start = last.get(s[i]) + 1;\n    last.set(s[i], i);\n    if (i - start + 1 > best.length) best = s.slice(start, i + 1);\n  }\n  return best;\n}\nconsole.log(\"sliding window:\", longestUnique(\"abcabcbbxyz\"));\n\n// BFS: shortest path in a grid (0 = open, 1 = wall)\nfunction shortestPath(grid) {\n  const R = grid.length, C = grid[0].length, q = [[0, 0, 0]], seen = new Set([\"0,0\"]);\n  while (q.length) {\n    const [r, c, d] = q.shift();\n    if (r === R - 1 && c === C - 1) return d;\n    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {\n      const nr = r + dr, nc = c + dc, k = nr + \",\" + nc;\n      if (nr >= 0 && nc >= 0 && nr < R && nc < C && !grid[nr][nc] && !seen.has(k)) { seen.add(k); q.push([nr, nc, d + 1]); }\n    }\n  }\n  return -1;\n}\nconsole.log(\"BFS steps:\", shortestPath([[0, 0, 1], [1, 0, 1], [1, 0, 0]]));\n"
}
],
"takeaways": [
"Recognising the pattern is most of the work; the template does the rest."
],
"lang": "js"
},
"notes-interview-prep-s5": {
"title": "A clean solution, with tests, in interview shape",
"intro": "Clarify, state the approach and complexity, write clean code, then test with normal and edge cases out loud.",
"blocks": [
{
"lang": "js",
"code": "/**\n * Problem: return the k most frequent words, ties broken alphabetically.\n * Approach: count with a hash map, then sort by (-count, word).\n * Time: O(n + m log m) for n words and m distinct words. Space: O(m).\n */\nfunction topKFrequent(words, k) {\n  const counts = new Map();\n  for (const w of words) counts.set(w, (counts.get(w) || 0) + 1);\n  return [...counts.entries()]\n    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))\n    .slice(0, k)\n    .map(([w]) => w);\n}\n// Tests: normal case, ties, k larger than distinct words, empty input\nconst check = (got, want) => console.log(JSON.stringify(got) === JSON.stringify(want) ? \"PASS\" : \"FAIL\", JSON.stringify(got));\ncheck(topKFrequent([\"a\", \"b\", \"a\", \"c\", \"b\", \"a\"], 2), [\"a\", \"b\"]);\ncheck(topKFrequent([\"x\", \"y\", \"z\"], 2), [\"x\", \"y\"]);\ncheck(topKFrequent([\"q\"], 5), [\"q\"]);\ncheck(topKFrequent([], 3), []);\n"
}
],
"takeaways": [
"Saying the complexity and walking through edge cases is part of the answer, not an extra."
],
"lang": "js"
}
});
