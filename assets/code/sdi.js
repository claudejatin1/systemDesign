// Generated code examples (original). Each key is <page>-<section id>.
window.CODE_EXAMPLES = Object.assign(window.CODE_EXAMPLES || {}, {
"chapter-1-s2": {
"title": "Separating the app from the database",
"intro": "Once the database lives on its own server, the app should talk to it through one small data-access layer. Then moving, replicating or caching the database later only changes this layer. Here an in-memory store stands in for the real database.",
"blocks": [
{
"lang": "js",
"code": "// A tiny repository: the only place that knows how users are stored.\nclass UserRepo {\n  constructor(db) { this.db = db; }            // db could be Postgres, MySQL, ...\n  async create(user) { const id = this.db.nextId++; this.db.rows.set(id, { id, ...user }); return id; }\n  async byId(id) { return this.db.rows.get(id) || null; }\n}\n\n// Stand-in for a remote database server (adds a little network latency).\nconst fakeDb = { nextId: 1, rows: new Map() };\nconst slow = fn => async (...a) => { await new Promise(r => setTimeout(r, 20)); return fn(...a); };\nconst repo = new UserRepo(fakeDb);\nrepo.create = slow(repo.create.bind(repo));\nrepo.byId = slow(repo.byId.bind(repo));\n\n// The web tier only sees the repository, not the database details.\nasync function handleSignup(name) { const id = await repo.create({ name }); return { status: 201, id }; }\nasync function handleProfile(id) { const u = await repo.byId(id); return u ? { status: 200, body: u } : { status: 404 }; }\n\nconsole.log(await handleSignup(\"asha\"));\nconsole.log(await handleProfile(1));\nconsole.log(await handleProfile(42));\n"
}
],
"takeaways": [
"Keeping all database calls in one layer makes the later steps (replicas, caches, shards) local changes.",
"Every call to a separate database server costs a network round trip, which is why caching matters later."
],
"lang": "js"
},
"chapter-1-s3": {
"title": "Scaling up vs scaling out, in numbers",
"intro": "A quick model of the trade-off: one big machine has a hard ceiling and is a single point of failure, while many small machines add capacity and survive the loss of one.",
"blocks": [
{
"lang": "js",
"code": "const RPS_PER_CORE = 400;\n\nfunction vertical(cores) {\n  return { capacity: cores * RPS_PER_CORE, survivesOneFailure: false };\n}\nfunction horizontal(servers, coresEach) {\n  const per = coresEach * RPS_PER_CORE;\n  return { capacity: servers * per, afterOneFailure: (servers - 1) * per, survivesOneFailure: servers > 1 };\n}\n\nconst demand = 50_000; // requests per second at peak\nconsole.log(\"One 64-core box:\", vertical(64), \"enough?\", vertical(64).capacity >= demand);\nconsole.log(\"One 128-core box (biggest you can buy):\", vertical(128));\nconst h = horizontal(20, 8);\nconsole.log(\"20 x 8-core boxes:\", h, \"enough after a failure?\", h.afterOneFailure >= demand);\n"
}
],
"takeaways": [
"Vertical scaling is simple but stops at the largest machine you can buy.",
"Horizontal scaling needs a load balancer and stateless servers, but keeps growing and tolerates failures."
],
"lang": "js"
},
"chapter-1-s4": {
"title": "Round-robin load balancer with health checks",
"intro": "A load balancer spreads requests across healthy servers. This one uses round robin and skips any server that failed its last health check.",
"blocks": [
{
"lang": "js",
"code": "class LoadBalancer {\n  constructor(servers) { this.servers = servers.map(name => ({ name, healthy: true, served: 0 })); this.i = 0; }\n  healthCheck(isUp) { this.servers.forEach(s => (s.healthy = isUp(s.name))); }\n  pick() {\n    for (let tries = 0; tries < this.servers.length; tries++) {\n      const s = this.servers[this.i++ % this.servers.length];\n      if (s.healthy) { s.served++; return s.name; }\n    }\n    throw new Error(\"503: no healthy servers\");\n  }\n}\n\nconst lb = new LoadBalancer([\"web-1\", \"web-2\", \"web-3\"]);\nconsole.log(\"Normal:\", Array.from({ length: 6 }, () => lb.pick()).join(\", \"));\n\nlb.healthCheck(name => name !== \"web-2\"); // web-2 stops answering\nconsole.log(\"web-2 down:\", Array.from({ length: 6 }, () => lb.pick()).join(\", \"));\n\nlb.healthCheck(() => false);\ntry { lb.pick(); } catch (e) { console.log(e.message); }\nconsole.log(lb.servers);\n"
}
],
"takeaways": [
"Health checks let the balancer route around a dead server without users noticing.",
"Other strategies: least connections, weighted round robin, or hashing on the client IP."
],
"lang": "js"
},
"chapter-1-s5": {
"title": "Routing reads to replicas, writes to the primary",
"intro": "With leader-follower replication, writes must go to the primary while reads can be spread over replicas. A small router decides per query.",
"blocks": [
{
"lang": "js",
"code": "class DbRouter {\n  constructor(primary, replicas) { this.primary = primary; this.replicas = replicas; this.n = 0; }\n  route(sql) {\n    const isRead = /^\\s*select/i.test(sql);\n    if (!isRead || this.replicas.length === 0) return this.primary;\n    return this.replicas[this.n++ % this.replicas.length];\n  }\n  replicaDied(name) {\n    this.replicas = this.replicas.filter(r => r !== name);\n  }\n  promote() { // primary died: promote the first replica\n    this.primary = this.replicas.shift();\n  }\n}\n\nconst r = new DbRouter(\"primary\", [\"replica-a\", \"replica-b\"]);\nfor (const q of [\"SELECT * FROM posts\", \"INSERT INTO posts VALUES (1)\", \"SELECT 1\", \"UPDATE users SET x=1\", \"SELECT 2\"])\n  console.log(r.route(q).padEnd(10), q);\n\nr.replicaDied(\"replica-a\");\nconsole.log(\"after replica-a fails, reads go to:\", r.route(\"SELECT 3\"));\nr.promote();\nconsole.log(\"after primary fails, writes go to:\", r.route(\"DELETE FROM t\"), \"| reads go to:\", r.route(\"SELECT 4\"));\n"
}
],
"takeaways": [
"Most apps read far more than they write, so adding replicas scales the common case.",
"Replicas can lag behind the primary, so a read right after a write may look stale."
],
"lang": "js"
},
"chapter-1-s6": {
"title": "Cache-aside with expiry (TTL)",
"intro": "The app checks the cache first. On a miss it reads the database and stores the result with an expiry time, so stale data eventually disappears.",
"blocks": [
{
"lang": "js",
"code": "class TtlCache {\n  constructor() { this.map = new Map(); this.hits = 0; this.misses = 0; }\n  get(key, now) {\n    const e = this.map.get(key);\n    if (!e || e.expires <= now) { this.misses++; this.map.delete(key); return undefined; }\n    this.hits++; return e.value;\n  }\n  set(key, value, ttlMs, now) { this.map.set(key, { value, expires: now + ttlMs }); }\n}\n\nconst db = { price: 100, reads: 0 };\nconst cache = new TtlCache();\nfunction getPrice(now) {\n  let v = cache.get(\"price\", now);\n  if (v === undefined) { db.reads++; v = db.price; cache.set(\"price\", v, 5000, now); }\n  return v;\n}\n\nlet t = 0;\nfor (let i = 0; i < 5; i++, t += 1000) console.log(\"t=\" + t, \"price\", getPrice(t));\ndb.price = 120;                                  // database changes; cache still has 100\nconsole.log(\"t=\" + t, \"price\", getPrice(t), \"(stale until expiry)\");\nt = 6000;\nconsole.log(\"t=\" + t, \"price\", getPrice(t), \"(expired, re-read)\");\nconsole.log({ hits: cache.hits, misses: cache.misses, dbReads: db.reads });\n"
}
],
"takeaways": [
"The TTL is a trade-off: longer means fewer database reads but staler data.",
"On a write you can also delete the cache key so the next read fetches fresh data."
],
"lang": "js"
},
"chapter-1-s7": {
"title": "CDN-friendly asset URLs and cache headers",
"intro": "A CDN caches static files for a long time. The trick is to put a content hash in the file name, so a changed file gets a brand-new URL and never needs purging.",
"blocks": [
{
"lang": "js",
"code": "async function sha256Hex(text) {\n  const buf = await crypto.subtle.digest(\"SHA-256\", new TextEncoder().encode(text));\n  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, \"0\")).join(\"\");\n}\nasync function fingerprint(name, contents) {\n  const hash = (await sha256Hex(contents)).slice(0, 8);\n  return name.replace(/(\\.\\w+)$/, \".\" + hash + \"$1\");\n}\nfunction headersFor(path) {\n  if (/\\.[0-9a-f]{8}\\.(js|css|png|woff2)$/.test(path))\n    return { \"Cache-Control\": \"public, max-age=31536000, immutable\" };   // safe: URL changes when content changes\n  if (path.endsWith(\".html\")) return { \"Cache-Control\": \"no-cache\" };     // always revalidate pages\n  return { \"Cache-Control\": \"public, max-age=3600\" };\n}\n\nconst v1 = await fingerprint(\"app.js\", \"console.log('v1')\");\nconst v2 = await fingerprint(\"app.js\", \"console.log('v2')\");\nconsole.log(v1, headersFor(\"/\" + v1));\nconsole.log(v2, \"<- new name after a change, so the CDN fetches it fresh\");\nconsole.log(\"index.html\", headersFor(\"/index.html\"));\n"
}
],
"takeaways": [
"Long cache times plus fingerprinted names give fast loads and instant updates.",
"HTML stays short-lived so it can point at the newest asset names."
],
"lang": "js"
},
"chapter-1-s8": {
"title": "Stateless servers with signed session tokens",
"intro": "If the session lives in a signed token (or a shared store) instead of server memory, any server can handle any request. Here a token is signed with HMAC so servers can verify it without shared state.",
"blocks": [
{
"lang": "js",
"code": "const enc = new TextEncoder();\nconst key = await crypto.subtle.importKey(\"raw\", enc.encode(\"shared-secret-for-all-servers\"),\n  { name: \"HMAC\", hash: \"SHA-256\" }, false, [\"sign\", \"verify\"]);\nconst b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));\n\nasync function issue(userId) {\n  const payload = btoa(JSON.stringify({ userId, exp: Date.now() + 3600_000 }));\n  const sig = b64(await crypto.subtle.sign(\"HMAC\", key, enc.encode(payload)));\n  return payload + \".\" + sig;\n}\nasync function verify(token) {\n  const [payload, sig] = token.split(\".\");\n  const bytes = Uint8Array.from(atob(sig), c => c.charCodeAt(0));\n  const ok = await crypto.subtle.verify(\"HMAC\", key, bytes, enc.encode(payload));\n  if (!ok) return null;\n  const data = JSON.parse(atob(payload));\n  return data.exp > Date.now() ? data : null;\n}\n\nconst token = await issue(\"user-7\");\n// Any web server holding the same secret can check it: no sticky sessions needed.\nfor (const server of [\"web-1\", \"web-2\", \"web-3\"]) console.log(server, \"sees\", await verify(token));\nconst tampered = btoa(JSON.stringify({ userId: \"admin\", exp: Date.now() + 1e9 })) + \".\" + token.split(\".\")[1];\nconsole.log(\"tampered token:\", await verify(tampered));\n"
}
],
"takeaways": [
"Stateless web servers can be added or removed freely behind the load balancer.",
"Real systems often use a shared session store (like Redis) or standard JWTs; the idea is the same."
],
"lang": "js"
},
"chapter-1-s9": {
"title": "Geo-routing between data centers",
"intro": "Users are sent to the nearest healthy data center. If one region goes down, its traffic fails over to the next closest.",
"blocks": [
{
"lang": "js",
"code": "const DCS = [\n  { name: \"us-east\", lat: 39, lon: -77, up: true },\n  { name: \"eu-west\", lat: 53, lon: -6, up: true },\n  { name: \"ap-south\", lat: 19, lon: 73, up: true },\n];\n// Rough distance on a sphere (km).\nfunction km(a, b) {\n  const R = 6371, rad = Math.PI / 180;\n  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;\n  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;\n  return 2 * R * Math.asin(Math.sqrt(h));\n}\nfunction route(user) {\n  const live = DCS.filter(d => d.up).sort((a, b) => km(user, a) - km(user, b));\n  if (!live.length) throw new Error(\"all regions down\");\n  return live[0].name + \" (\" + Math.round(km(user, live[0])) + \" km)\";\n}\n\nconst users = { Mumbai: { lat: 19, lon: 72.8 }, London: { lat: 51.5, lon: -0.1 }, Chicago: { lat: 41.9, lon: -87.6 } };\nfor (const [city, u] of Object.entries(users)) console.log(city.padEnd(8), \"->\", route(u));\nDCS[2].up = false;\nconsole.log(\"ap-south down! Mumbai ->\", route(users.Mumbai));\n"
}
],
"takeaways": [
"GeoDNS or anycast does this routing in practice.",
"Failover only works if data is replicated across regions."
],
"lang": "js"
},
"chapter-1-s10": {
"title": "A message queue with workers and retries",
"intro": "Producers drop jobs in a queue and return immediately. Workers pull jobs at their own pace; failed jobs are retried and finally moved to a dead-letter queue.",
"blocks": [
{
"lang": "js",
"code": "const queue = [], deadLetters = [];\nconst sleep = ms => new Promise(r => setTimeout(r, ms));\nfunction publish(job) { queue.push({ ...job, attempts: 0 }); }\n\nasync function worker(name) {\n  while (queue.length) {\n    const job = queue.shift();\n    job.attempts++;\n    await sleep(10);\n    const fails = job.id % 4 === 0 && job.attempts < 3;   // some jobs fail a couple of times\n    const broken = job.id === 7;                         // this one never succeeds\n    if (fails || broken) {\n      if (job.attempts >= 3) { deadLetters.push(job); console.log(name, \"gave up on job\", job.id); }\n      else { queue.push(job); console.log(name, \"job\", job.id, \"failed, retry\", job.attempts); }\n    } else console.log(name, \"resized photo\", job.id);\n  }\n}\n\nfor (let id = 1; id <= 8; id++) publish({ id, type: \"resize-photo\" });\nconsole.log(\"Web server answered all 8 uploads instantly. Queue length:\", queue.length);\nawait Promise.all([worker(\"worker-A\"), worker(\"worker-B\")]);\nconsole.log(\"dead letters:\", deadLetters.map(j => j.id));\n"
}
],
"takeaways": [
"The queue decouples the web tier from slow work and absorbs traffic spikes.",
"Add workers when the queue grows; remove them when it is empty."
],
"lang": "js"
},
"chapter-1-s11": {
"title": "Request metrics: counters and latency percentiles",
"intro": "A minimal metrics collector: count requests by status and keep latencies so you can read p50, p95 and p99, the numbers dashboards and alerts use.",
"blocks": [
{
"lang": "js",
"code": "class Metrics {\n  constructor() { this.counts = {}; this.latencies = []; }\n  record(status, ms) { this.counts[status] = (this.counts[status] || 0) + 1; this.latencies.push(ms); }\n  percentile(p) {\n    const s = [...this.latencies].sort((a, b) => a - b);\n    return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)];\n  }\n  report() {\n    const total = this.latencies.length, errors = Object.entries(this.counts).filter(([s]) => s >= 500).reduce((a, [, n]) => a + n, 0);\n    return { total, errorRate: (errors / total * 100).toFixed(1) + \"%\", p50: this.percentile(50), p95: this.percentile(95), p99: this.percentile(99) };\n  }\n}\n\nconst m = new Metrics();\nfor (let i = 0; i < 1000; i++) {\n  const slow = Math.random() < 0.03;\n  m.record(Math.random() < 0.01 ? 503 : 200, Math.round(slow ? 300 + Math.random() * 700 : 20 + Math.random() * 40));\n}\nconst r = m.report();\nconsole.log(r);\nif (r.p99 > 250) console.log(\"ALERT: p99 latency above 250 ms\");\n"
}
],
"takeaways": [
"Averages hide slow requests; percentiles show what your unluckiest users see.",
"Alert on symptoms users feel (error rate, p99), not on every internal number."
],
"lang": "js"
},
"chapter-1-s12": {
"title": "Sharding users by ID",
"intro": "Each user lives on exactly one shard, chosen from the user ID. The demo also shows why simple modulo sharding hurts when you add a shard.",
"blocks": [
{
"lang": "js",
"code": "const shardFor = (userId, n) => userId % n;\n\nconst users = Array.from({ length: 12 }, (_, i) => 1000 + i);\nconst layout = n => {\n  const shards = Array.from({ length: n }, () => []);\n  users.forEach(u => shards[shardFor(u, n)].push(u));\n  return shards;\n};\nconsole.log(\"4 shards:\", layout(4));\n\n// Add a 5th shard: how many users have to move?\nconst moved = users.filter(u => shardFor(u, 4) !== shardFor(u, 5)).length;\nconsole.log(moved + \" of \" + users.length + \" users move when going from 4 to 5 shards\");\n\n// A query that needs every shard (no shard key) has to fan out:\nfunction countAll(n) { return layout(n).map((s, i) => ({ shard: i, rows: s.length })); }\nconsole.log(\"scatter-gather count:\", countAll(4));\n"
}
],
"takeaways": [
"Pick a shard key that spreads load evenly and that most queries include.",
"Modulo sharding moves most data on resharding; consistent hashing (Chapter 5) fixes that."
],
"lang": "js"
},
"chapter-2-s2": {
"title": "Converting bytes to human units",
"intro": "Estimates jump between KB, MB, GB and TB constantly. A small helper keeps the powers of two straight.",
"blocks": [
{
"lang": "js",
"code": "const UNITS = [\"B\", \"KB\", \"MB\", \"GB\", \"TB\", \"PB\", \"EB\"];\nfunction human(bytes) {\n  let i = 0;\n  while (bytes >= 1024 && i < UNITS.length - 1) { bytes /= 1024; i++; }\n  return bytes.toFixed(bytes < 10 ? 2 : 1) + \" \" + UNITS[i];\n}\n\nfor (let p = 0; p <= 60; p += 10) console.log(\"2^\" + p, \"=\", human(2 ** p));\nconsole.log(\"A 1 KB record x 500 million users =\", human(1024 * 500e6));\nconsole.log(\"A 3 MB photo x 2 million uploads a day x 365 =\", human(3 * 2 ** 20 * 2e6 * 365));\n"
}
],
"takeaways": [
"2^10 ≈ a thousand, 2^20 ≈ a million, 2^30 ≈ a billion: that is all you need to memorise."
],
"lang": "js"
},
"chapter-2-s3": {
"title": "Measuring the latency gap yourself",
"intro": "You can feel the difference between memory and slower work in your own browser. This compares reading from an in-memory array with doing many small async hops (a stand-in for I/O).",
"blocks": [
{
"lang": "js",
"code": "const N = 200_000;\nconst arr = new Float64Array(N).map((_, i) => i);\n\nlet t = performance.now(), sum = 0;\nfor (let i = 0; i < N; i++) sum += arr[i];\nconst memMs = performance.now() - t;\n\nt = performance.now();\nfor (let i = 0; i < 200; i++) await new Promise(r => setTimeout(r, 0)); // each hop ≈ a tiny \"I/O\" wait\nconst ioMs = performance.now() - t;\n\nconsole.log(\"Read \" + N.toLocaleString() + \" numbers from memory: \" + memMs.toFixed(2) + \" ms (\" + (memMs * 1e6 / N).toFixed(1) + \" ns each)\");\nconsole.log(\"200 async hops: \" + ioMs.toFixed(1) + \" ms (\" + (ioMs * 1000 / 200).toFixed(0) + \" µs each)\");\nconsole.log(\"One hop costs about as much as \" + Math.round((ioMs / 200) / (memMs / N)).toLocaleString() + \" memory reads\");\n"
}
],
"takeaways": [
"Memory is nanoseconds, disk and network are micro- to milliseconds: avoid round trips in hot paths."
],
"lang": "js"
},
"chapter-2-s5": {
"title": "Availability: nines, downtime and redundancy",
"intro": "Convert an SLA into allowed downtime, and see how chaining components lowers availability while redundancy raises it.",
"blocks": [
{
"lang": "js",
"code": "const YEAR_MIN = 365 * 24 * 60;\nconst downtime = a => ((1 - a) * YEAR_MIN).toFixed(1) + \" min/year\";\nfor (const a of [0.99, 0.999, 0.9999, 0.99999]) console.log((a * 100).toFixed(3) + \"%\", \"->\", downtime(a));\n\nconst series = (...parts) => parts.reduce((x, y) => x * y, 1);           // all must work\nconst parallel = (a, copies) => 1 - (1 - a) ** copies;                    // any one is enough\n\nconst lb = 0.9999, web = 0.999, db = 0.999;\nconst chain = series(lb, web, db);\nconsole.log(\"LB -> web -> DB in a chain:\", (chain * 100).toFixed(3) + \"%\", downtime(chain));\nconst redundant = series(lb, parallel(web, 3), parallel(db, 2));\nconsole.log(\"3 web servers, 2 DBs:\", (redundant * 100).toFixed(4) + \"%\", downtime(redundant));\n"
}
],
"takeaways": [
"Every component in series multiplies in another chance to fail.",
"Redundant copies in parallel push availability back up."
],
"lang": "js"
},
"chapter-2-s6": {
"title": "Estimating QPS",
"intro": "Turn daily active users into average and peak queries per second.",
"blocks": [
{
"lang": "js",
"code": "function qps({ dau, actionsPerUserPerDay, peakFactor = 2 }) {\n  const perDay = dau * actionsPerUserPerDay;\n  const avg = perDay / 86_400;\n  return { requestsPerDay: perDay.toExponential(2), avgQps: Math.round(avg), peakQps: Math.round(avg * peakFactor) };\n}\n\nconsole.log(\"Social app, writes:\", qps({ dau: 150e6, actionsPerUserPerDay: 2 }));\nconsole.log(\"Social app, reads:\", qps({ dau: 150e6, actionsPerUserPerDay: 40 }));\nconsole.log(\"Chat app:\", qps({ dau: 50e6, actionsPerUserPerDay: 40, peakFactor: 3 }));\n"
}
],
"takeaways": [
"A day has about 100,000 seconds (86,400): divide daily counts by 10^5 for a quick answer."
],
"lang": "js"
},
"chapter-2-s7": {
"title": "Estimating storage",
"intro": "Storage = new items per day × size per item × days kept × copies.",
"blocks": [
{
"lang": "js",
"code": "const GB = 1e9, TB = 1e12, PB = 1e15;\nfunction storage({ itemsPerDay, bytesPerItem, years, replicas = 3 }) {\n  const raw = itemsPerDay * bytesPerItem * 365 * years;\n  const total = raw * replicas;\n  const fmt = b => b >= PB ? (b / PB).toFixed(1) + \" PB\" : b >= TB ? (b / TB).toFixed(1) + \" TB\" : (b / GB).toFixed(1) + \" GB\";\n  return { perDay: fmt(itemsPerDay * bytesPerItem), raw: fmt(raw), withReplicas: fmt(total) };\n}\n\nconsole.log(\"Text posts (300 B), 300M/day, 5 years:\", storage({ itemsPerDay: 300e6, bytesPerItem: 300, years: 5 }));\nconsole.log(\"Photos (1 MB), 30M/day, 5 years:\", storage({ itemsPerDay: 30e6, bytesPerItem: 1e6, years: 5 }));\n"
}
],
"takeaways": [
"Media almost always dominates storage; text metadata is small by comparison."
],
"lang": "js"
},
"chapter-4-s4": {
"title": "Token bucket rate limiter",
"intro": "Tokens drip into a bucket at a fixed rate, up to a maximum. Each request spends one token; with none left, it is rejected. Bursts are allowed up to the bucket size.",
"blocks": [
{
"lang": "js",
"code": "class TokenBucket {\n  constructor(capacity, refillPerSec) { this.capacity = capacity; this.rate = refillPerSec; this.tokens = capacity; this.last = 0; }\n  allow(nowMs) {\n    const elapsed = (nowMs - this.last) / 1000;\n    this.tokens = Math.min(this.capacity, this.tokens + elapsed * this.rate);\n    this.last = nowMs;\n    if (this.tokens >= 1) { this.tokens -= 1; return true; }\n    return false;\n  }\n}\n\nconst b = new TokenBucket(5, 2); // burst of 5, then 2 per second\nconst log = [];\n// A burst of 8 requests at t=0, then one request every 250 ms.\nfor (let i = 0; i < 8; i++) log.push(\"t=0 \" + (b.allow(0) ? \"✓\" : \"✗\"));\nfor (let t = 250; t <= 2000; t += 250) log.push(\"t=\" + t + \" \" + (b.allow(t) ? \"✓\" : \"✗\") + \" tokens=\" + b.tokens.toFixed(1));\nconsole.log(log.join(\"\\n\"));\n"
}
],
"takeaways": [
"Two knobs: bucket size (burst) and refill rate (sustained limit).",
"Usually one bucket per user or per API key, stored in a fast shared store."
],
"lang": "js"
},
"chapter-4-s5": {
"title": "Leaking bucket rate limiter",
"intro": "Requests join a fixed-size queue that drains at a constant rate. Output is perfectly smooth; if the queue is full, new requests are dropped.",
"blocks": [
{
"lang": "js",
"code": "class LeakingBucket {\n  constructor(size, leakPerSec) { this.size = size; this.interval = 1000 / leakPerSec; this.queue = []; this.nextLeak = 0; }\n  tick(now) {               // process requests whose turn has come\n    const done = [];\n    while (this.queue.length && now >= this.nextLeak) { done.push(this.queue.shift()); this.nextLeak += this.interval; }\n    if (!this.queue.length) this.nextLeak = Math.max(this.nextLeak, now);\n    return done;\n  }\n  offer(req, now) {\n    if (this.queue.length >= this.size) return false;\n    if (!this.queue.length) this.nextLeak = Math.max(this.nextLeak, now);\n    this.queue.push(req); return true;\n  }\n}\n\nconst lb = new LeakingBucket(3, 2); // queue of 3, processes 2 per second\nfor (let i = 1; i <= 6; i++) console.log(\"t=0 req\" + i, lb.offer(\"req\" + i, 0) ? \"queued\" : \"dropped (full)\");\nfor (let t = 0; t <= 2000; t += 500) { const out = lb.tick(t); if (out.length) console.log(\"t=\" + t, \"processed\", out.join(\", \")); }\n"
}
],
"takeaways": [
"Good when the backend needs a steady rate; bursts wait or are dropped."
],
"lang": "js"
},
"chapter-4-s6": {
"title": "Fixed window counter (and its edge problem)",
"intro": "Count requests per fixed window, such as each minute. It is cheap, but a burst straddling two windows can let through twice the limit.",
"blocks": [
{
"lang": "js",
"code": "class FixedWindow {\n  constructor(limit, windowMs) { this.limit = limit; this.windowMs = windowMs; this.counts = new Map(); }\n  allow(key, now) {\n    const w = Math.floor(now / this.windowMs);\n    const k = key + \":\" + w;\n    const n = (this.counts.get(k) || 0) + 1;\n    this.counts.set(k, n);\n    return n <= this.limit;\n  }\n}\n\nconst fw = new FixedWindow(5, 60_000); // 5 per minute\nlet ok = 0;\n// 5 requests at 0:59 and 5 more at 1:00\nfor (let i = 0; i < 5; i++) ok += fw.allow(\"u1\", 59_000);\nfor (let i = 0; i < 5; i++) ok += fw.allow(\"u1\", 60_000);\nconsole.log(\"allowed within 2 seconds:\", ok, \"(limit is 5 per minute!)\");\n"
}
],
"takeaways": [
"Simple and memory-light: one counter per key per window.",
"The window-edge burst is why sliding windows exist."
],
"lang": "js"
},
"chapter-4-s7": {
"title": "Sliding window log and sliding window counter",
"intro": "The log keeps every timestamp and is exact. The counter blends the current and previous windows and is a cheap approximation.",
"blocks": [
{
"lang": "js",
"code": "class SlidingLog {\n  constructor(limit, windowMs) { this.limit = limit; this.windowMs = windowMs; this.log = []; }\n  allow(now) {\n    while (this.log.length && this.log[0] <= now - this.windowMs) this.log.shift();\n    if (this.log.length < this.limit) { this.log.push(now); return true; }\n    return false;\n  }\n}\nclass SlidingCounter {\n  constructor(limit, windowMs) { this.limit = limit; this.windowMs = windowMs; this.cur = { w: 0, n: 0 }; this.prev = { w: -1, n: 0 }; }\n  allow(now) {\n    const w = Math.floor(now / this.windowMs);\n    if (w !== this.cur.w) { this.prev = w === this.cur.w + 1 ? this.cur : { w: w - 1, n: 0 }; this.cur = { w, n: 0 }; }\n    const overlap = 1 - (now % this.windowMs) / this.windowMs;      // share of previous window still \"inside\"\n    const estimate = this.cur.n + this.prev.n * overlap;\n    if (estimate < this.limit) { this.cur.n++; return true; }\n    return false;\n  }\n}\n\nfor (const [name, L] of [[\"log\", new SlidingLog(5, 60_000)], [\"counter\", new SlidingCounter(5, 60_000)]]) {\n  let ok = 0;\n  for (let i = 0; i < 5; i++) ok += L.allow(59_000);\n  for (let i = 0; i < 5; i++) ok += L.allow(60_000);\n  console.log(\"sliding \" + name + \": allowed \" + ok + \" of 10 around the window edge\");\n}\n"
}
],
"takeaways": [
"The log is exact but stores one timestamp per request.",
"The counter uses two numbers per key and is usually close enough."
],
"lang": "js"
},
"chapter-4-s9": {
"title": "Rate-limit middleware with standard headers",
"intro": "Wrap a handler so every response tells the client its limit and what is left, and over-limit calls get HTTP 429 with a Retry-After hint.",
"blocks": [
{
"lang": "js",
"code": "function rateLimited(handler, { limit, windowMs }) {\n  const windows = new Map();\n  return (req, now) => {\n    const w = Math.floor(now / windowMs), key = req.apiKey + \":\" + w;\n    const used = (windows.get(key) || 0) + 1;\n    windows.set(key, used);\n    const reset = (w + 1) * windowMs;\n    const headers = { \"X-RateLimit-Limit\": limit, \"X-RateLimit-Remaining\": Math.max(0, limit - used), \"X-RateLimit-Reset\": reset / 1000 };\n    if (used > limit) return { status: 429, headers: { ...headers, \"Retry-After\": Math.ceil((reset - now) / 1000) }, body: \"Too Many Requests\" };\n    return { ...handler(req), headers };\n  };\n}\n\nconst api = rateLimited(req => ({ status: 200, body: \"hello \" + req.apiKey }), { limit: 3, windowMs: 10_000 });\nfor (let i = 0; i < 5; i++) console.log(api({ apiKey: \"k1\" }, 4000 + i * 100));\nconsole.log(api({ apiKey: \"k2\" }, 4600).status, \"<- other keys have their own budget\");\n"
}
],
"takeaways": [
"Clients that read these headers can slow down before they get blocked."
],
"lang": "js"
},
"chapter-4-s10": {
"title": "Why distributed counters need atomic updates",
"intro": "Two servers doing \"read count, add one, write count\" can overwrite each other. An atomic increment (like Redis INCR or a Lua script) avoids the lost update.",
"blocks": [
{
"lang": "js",
"code": "const store = { count: 0 };\nconst sleep = ms => new Promise(r => setTimeout(r, ms));\n\nasync function unsafeIncrement() {          // read-modify-write with a gap\n  const v = store.count; await sleep(1); store.count = v + 1;\n}\nlet lock = Promise.resolve();\nfunction atomicIncrement() {                 // the store applies increments one at a time\n  lock = lock.then(() => { store.count += 1; });\n  return lock;\n}\n\nstore.count = 0;\nawait Promise.all(Array.from({ length: 100 }, unsafeIncrement));\nconsole.log(\"100 unsafe increments ->\", store.count);\nstore.count = 0;\nawait Promise.all(Array.from({ length: 100 }, atomicIncrement));\nconsole.log(\"100 atomic increments ->\", store.count);\n"
},
{
"lang": "lua",
"code": "-- KEYS[1] = counter key, ARGV[1] = limit, ARGV[2] = window seconds\nlocal n = redis.call(\"INCR\", KEYS[1])\nif n == 1 then redis.call(\"EXPIRE\", KEYS[1], ARGV[2]) end\nif n > tonumber(ARGV[1]) then return 0 end\nreturn 1\n",
"label": "Redis Lua script (runs atomically on the server)"
}
],
"takeaways": [
"Shared counters must be updated atomically, or concurrent servers undercount.",
"Running the check-and-increment as one server-side script keeps it atomic."
]
},
"chapter-5-s1": {
"title": "The rehashing problem with hash % N",
"intro": "With key → server chosen by hash(key) % N, changing N remaps almost every key, which empties caches all at once.",
"blocks": [
{
"lang": "js",
"code": "function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; }\nconst keys = Array.from({ length: 1000 }, (_, i) => \"user:\" + i);\n\nfor (const [from, to] of [[4, 5], [4, 3], [10, 11]]) {\n  const moved = keys.filter(k => hash(k) % from !== hash(k) % to).length;\n  console.log(from + \" -> \" + to + \" servers: \" + moved + \" of 1000 keys move (\" + (moved / 10).toFixed(0) + \"%)\");\n}\n"
}
],
"takeaways": [
"Ideally only about 1/N of keys should move when one server is added; modulo moves most of them."
],
"lang": "js"
},
"chapter-5-s2": {
"title": "A consistent hash ring",
"intro": "Servers and keys are hashed onto the same circle. A key belongs to the first server clockwise from it. Binary search makes lookups fast.",
"blocks": [
{
"lang": "js",
"code": "function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; }\n\nclass HashRing {\n  constructor() { this.points = []; } // sorted [{pos, server}]\n  add(server) { this.points.push({ pos: hash(server), server }); this.points.sort((a, b) => a.pos - b.pos); }\n  remove(server) { this.points = this.points.filter(p => p.server !== server); }\n  lookup(key) {\n    const h = hash(key); let lo = 0, hi = this.points.length;\n    while (lo < hi) { const mid = (lo + hi) >> 1; if (this.points[mid].pos < h) lo = mid + 1; else hi = mid; }\n    return this.points[lo % this.points.length].server;   // wrap around the circle\n  }\n}\n\nconst ring = new HashRing();\n[\"cache-A\", \"cache-B\", \"cache-C\"].forEach(s => ring.add(s));\nfor (const k of [\"alice\", \"bob\", \"carol\", \"dave\", \"erin\"]) console.log(k.padEnd(6), \"->\", ring.lookup(k));\n"
}
],
"takeaways": [
"Lookup cost is O(log N) in the number of ring points."
],
"lang": "js"
},
"chapter-5-s3": {
"title": "Adding a server moves only a slice of keys",
"intro": "Add a fourth server to the ring and count how many of 1,000 keys change owner, compared with modulo hashing.",
"blocks": [
{
"lang": "js",
"code": "function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; }\nclass Ring {\n  constructor(vnodes = 100) { this.v = vnodes; this.pts = []; }\n  add(s) { for (let i = 0; i < this.v; i++) this.pts.push([hash(s + \"#\" + i), s]); this.pts.sort((a, b) => a[0] - b[0]); }\n  get(k) { const h = hash(k); const p = this.pts.find(x => x[0] >= h) || this.pts[0]; return p[1]; }\n}\nconst keys = Array.from({ length: 1000 }, (_, i) => \"key-\" + i);\n\nconst ring = new Ring(); [\"s1\", \"s2\", \"s3\"].forEach(s => ring.add(s));\nconst before = keys.map(k => ring.get(k));\nring.add(\"s4\");\nconst moved = keys.filter((k, i) => ring.get(k) !== before[i]);\nconsole.log(\"Ring: \" + moved.length + \" keys moved, all of them to:\", [...new Set(moved.map(k => ring.get(k)))]);\nconsole.log(\"Modulo: \" + keys.filter(k => hash(k) % 3 !== hash(k) % 4).length + \" keys moved\");\n"
}
],
"takeaways": [
"Only keys between the new server and its predecessor move, about 1/N of the total."
],
"lang": "js"
},
"chapter-5-s5": {
"title": "Virtual nodes even out the load",
"intro": "With one point per server, the ring slices are uneven. Giving each server many virtual points makes the split close to equal.",
"blocks": [
{
"lang": "js",
"code": "function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return (h ^ (h >>> 15)) >>> 0; }\nfunction load(vnodes) {\n  const pts = [];\n  for (const s of [\"A\", \"B\", \"C\", \"D\"]) for (let i = 0; i < vnodes; i++) pts.push([hash(s + \"-vn\" + i), s]);\n  pts.sort((a, b) => a[0] - b[0]);\n  const count = { A: 0, B: 0, C: 0, D: 0 };\n  for (let k = 0; k < 20000; k++) { const h = hash(\"k\" + k); count[(pts.find(p => p[0] >= h) || pts[0])[1]]++; }\n  const vals = Object.values(count), avg = 5000;\n  return { count, maxOverAvg: (Math.max(...vals) / avg).toFixed(2) + \"x\" };\n}\nfor (const v of [1, 10, 100, 300]) console.log(String(v).padStart(3), \"virtual nodes each:\", load(v));\n"
}
],
"takeaways": [
"More virtual nodes means a more even split, at the cost of a bigger ring table.",
"Bigger servers can simply get more virtual nodes."
],
"lang": "js"
},
"chapter-5-s6": {
"title": "Finding which keys must move",
"intro": "When a server joins, only keys in the arc between its predecessor and itself need to be copied to it.",
"blocks": [
{
"lang": "js",
"code": "const SIZE = 360; // a small ring in degrees, easy to read\nconst servers = [{ name: \"s0\", pos: 10 }, { name: \"s1\", pos: 120 }, { name: \"s2\", pos: 250 }];\nconst keys = { k1: 30, k2: 100, k3: 140, k4: 200, k5: 300, k6: 355 };\nconst owner = (pos, list) => (list.filter(s => s.pos >= pos).sort((a, b) => a.pos - b.pos)[0] || [...list].sort((a, b) => a.pos - b.pos)[0]).name;\n\nfunction affected(newServer, list) {\n  const sorted = [...list].sort((a, b) => a.pos - b.pos);\n  const pred = [...sorted].reverse().find(s => s.pos < newServer.pos) || sorted[sorted.length - 1];\n  const inArc = p => pred.pos < newServer.pos ? p > pred.pos && p <= newServer.pos : p > pred.pos || p <= newServer.pos;\n  return Object.entries(keys).filter(([, p]) => inArc(p)).map(([k]) => k + \" (from \" + owner(keys[k], list) + \")\");\n}\nconsole.log(\"owners:\", Object.fromEntries(Object.entries(keys).map(([k, p]) => [k, owner(p, servers)])));\nconst s3 = { name: \"s3\", pos: 180 };\nconsole.log(\"Adding s3 at 180°, move:\", affected(s3, servers));\n"
}
],
"takeaways": [
"The arc is (predecessor, new server]; the same logic in reverse handles removals."
],
"lang": "js"
},
"chapter-6-s3": {
"title": "Placing replicas on the ring",
"intro": "Each key is stored on the first N distinct servers clockwise from it. That list is the key's preference list.",
"blocks": [
{
"lang": "js",
"code": "function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; }\nconst pts = [];\nfor (const s of [\"n1\", \"n2\", \"n3\", \"n4\", \"n5\"]) for (let v = 0; v < 3; v++) pts.push([hash(s + \"/\" + v), s]);\npts.sort((a, b) => a[0] - b[0]);\n\nfunction preferenceList(key, n) {\n  const h = hash(key); let i = pts.findIndex(p => p[0] >= h); if (i < 0) i = 0;\n  const out = [];\n  for (let step = 0; out.length < n && step < pts.length; step++) {\n    const s = pts[(i + step) % pts.length][1];\n    if (!out.includes(s)) out.push(s);       // skip virtual nodes of a server we already chose\n  }\n  return out;\n}\nfor (const k of [\"cart:17\", \"cart:18\", \"profile:9\"]) console.log(k.padEnd(10), \"-> replicas on\", preferenceList(k, 3));\n"
}
],
"takeaways": [
"Skipping duplicate physical servers matters once virtual nodes are used."
],
"lang": "js"
},
"chapter-6-s4": {
"title": "Quorum reads and writes (N, W, R)",
"intro": "A write succeeds when W replicas confirm; a read asks R replicas and keeps the newest version. If W + R > N, every read overlaps the latest write.",
"blocks": [
{
"lang": "js",
"code": "function simulate(N, W, R, trials = 2000) {\n  let stale = 0;\n  for (let t = 0; t < trials; t++) {\n    const replicas = Array.from({ length: N }, () => ({ v: 1 }));\n    // write version 2 to W random replicas (the others haven't caught up yet)\n    const order = [...replicas.keys()].sort(() => Math.random() - 0.5);\n    order.slice(0, W).forEach(i => (replicas[i].v = 2));\n    // read from R random replicas, keep the highest version\n    const readSet = [...replicas.keys()].sort(() => Math.random() - 0.5).slice(0, R);\n    if (Math.max(...readSet.map(i => replicas[i].v)) < 2) stale++;\n  }\n  return (stale / trials * 100).toFixed(1) + \"% stale reads\";\n}\nfor (const [N, W, R] of [[3, 1, 1], [3, 2, 1], [3, 2, 2], [3, 3, 1], [5, 3, 3]])\n  console.log(\"N=\" + N + \" W=\" + W + \" R=\" + R, (W + R > N ? \"(overlap)   \" : \"(no overlap)\"), simulate(N, W, R));\n"
}
],
"takeaways": [
"W + R > N guarantees overlap; smaller W or R is faster but can return stale data."
],
"lang": "js"
},
"chapter-6-s6": {
"title": "Vector clocks: detecting concurrent writes",
"intro": "Each version carries a counter per server. If one clock is ≥ the other in every slot, it is newer; otherwise the writes were concurrent and need resolving.",
"blocks": [
{
"lang": "js",
"code": "const inc = (vc, node) => ({ ...vc, [node]: (vc[node] || 0) + 1 });\nfunction compare(a, b) {\n  const nodes = new Set([...Object.keys(a), ...Object.keys(b)]);\n  let aBigger = false, bBigger = false;\n  for (const n of nodes) { if ((a[n] || 0) > (b[n] || 0)) aBigger = true; if ((b[n] || 0) > (a[n] || 0)) bBigger = true; }\n  return aBigger && bBigger ? \"concurrent (conflict)\" : aBigger ? \"a is newer\" : bBigger ? \"b is newer\" : \"equal\";\n}\nconst merge = (a, b) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(n => [n, Math.max(a[n] || 0, b[n] || 0)]));\n\nlet v1 = inc({}, \"Sx\");            // D1 written on Sx\nlet v2 = inc(v1, \"Sx\");            // D2 updated on Sx\nlet v3 = inc(v2, \"Sy\");            // D3 based on D2, written on Sy\nlet v4 = inc(v2, \"Sz\");            // D4 based on D2, written on Sz (at the same time)\nconsole.log(\"D2 vs D3:\", compare(v2, v3));\nconsole.log(\"D3 vs D4:\", compare(v3, v4), v3, v4);\nconst v5 = inc(merge(v3, v4), \"Sx\"); // client merges and writes back\nconsole.log(\"resolved D5:\", v5, \"| D5 vs D3:\", compare(v5, v3));\n"
}
],
"takeaways": [
"Vector clocks detect conflicts; the application (or the client) decides how to merge."
],
"lang": "js"
},
"chapter-6-s7": {
"title": "Gossip-based failure detection",
"intro": "Each node bumps its own heartbeat and periodically shares its member list with a few random peers. A node whose heartbeat stops rising is marked down.",
"blocks": [
{
"lang": "js",
"code": "const NODES = [\"a\", \"b\", \"c\", \"d\", \"e\"];\nconst state = Object.fromEntries(NODES.map(n => [n, Object.fromEntries(NODES.map(m => [m, { hb: 0, seen: 0 }]))]));\nconst dead = new Set();\n\nfunction round(t) {\n  for (const n of NODES) {\n    if (dead.has(n)) continue;\n    state[n][n] = { hb: state[n][n].hb + 1, seen: t };                 // bump own heartbeat\n    const peers = NODES.filter(p => p !== n && !dead.has(p)).sort(() => Math.random() - 0.5).slice(0, 2);\n    for (const p of peers) for (const m of NODES)                        // merge newer entries\n      if (state[n][m].hb > state[p][m].hb) state[p][m] = { hb: state[n][m].hb, seen: t };\n  }\n}\nfor (let t = 1; t <= 12; t++) {\n  if (t === 4) { dead.add(\"c\"); console.log(\"t=4: node c crashes\"); }\n  round(t);\n  const suspects = NODES.filter(m => m !== \"a\" && t - state.a[m].seen > 4);\n  if (suspects.length) { console.log(\"t=\" + t + \": node a marks down:\", suspects); break; }\n}\n"
}
],
"takeaways": [
"No central monitor is needed, and news spreads in O(log N) rounds."
],
"lang": "js"
},
"chapter-6-s8": {
"title": "Merkle trees: finding differences between replicas",
"intro": "Hash buckets of keys, then hash the hashes up to a root. Two replicas compare roots first and only walk down branches that differ.",
"blocks": [
{
"lang": "js",
"code": "async function h(s) { const b = await crypto.subtle.digest(\"SHA-256\", new TextEncoder().encode(s)); return [...new Uint8Array(b)].slice(0, 4).map(x => x.toString(16).padStart(2, \"0\")).join(\"\"); }\nasync function build(data, buckets = 8) {\n  const leaves = [];\n  for (let i = 0; i < buckets; i++) {\n    const items = Object.keys(data).filter(k => parseInt(k.slice(1)) % buckets === i).sort().map(k => k + \"=\" + data[k]);\n    leaves.push(await h(items.join(\",\")));\n  }\n  const levels = [leaves];\n  while (levels[0].length > 1) {\n    const up = [];\n    for (let i = 0; i < levels[0].length; i += 2) up.push(await h(levels[0][i] + levels[0][i + 1]));\n    levels.unshift(up);\n  }\n  return levels; // levels[0][0] is the root\n}\nfunction diff(A, B, lvl = 0, i = 0, out = []) {\n  if (A[lvl][i] === B[lvl][i]) return out;\n  if (lvl === A.length - 1) { out.push(i); return out; }\n  diff(A, B, lvl + 1, 2 * i, out); diff(A, B, lvl + 1, 2 * i + 1, out); return out;\n}\nconst r1 = {}; for (let i = 0; i < 40; i++) r1[\"k\" + i] = \"v\" + i;\nconst r2 = { ...r1, k13: \"CHANGED\" };\nconst [A, B] = [await build(r1), await build(r2)];\nconsole.log(\"roots:\", A[0][0], B[0][0]);\nconsole.log(\"buckets that differ:\", diff(A, B), \"-> only sync keys in those buckets\");\n"
}
],
"takeaways": [
"The amount of data compared is proportional to the differences, not the data size."
],
"lang": "js"
},
"chapter-6-s10": {
"title": "Write and read paths of a tiny LSM store",
"intro": "Writes go to a commit log and an in-memory table. A full memtable is flushed to an immutable sorted table. Reads check memory first, then tables from newest to oldest.",
"blocks": [
{
"lang": "js",
"code": "class TinyLSM {\n  constructor(limit = 3) { this.log = []; this.mem = new Map(); this.sstables = []; this.limit = limit; }\n  put(k, v) {\n    this.log.push(k + \"=\" + v);                 // 1. durable commit log\n    this.mem.set(k, v);                         // 2. memtable\n    if (this.mem.size >= this.limit) this.flush();\n  }\n  flush() {\n    const table = new Map([...this.mem.entries()].sort(([a], [b]) => a.localeCompare(b)));\n    this.sstables.unshift(table);               // newest first\n    this.mem = new Map(); this.log = [];        // log no longer needed for flushed data\n  }\n  get(k) {\n    if (this.mem.has(k)) return { v: this.mem.get(k), from: \"memtable\" };\n    for (let i = 0; i < this.sstables.length; i++) if (this.sstables[i].has(k)) return { v: this.sstables[i].get(k), from: \"sstable #\" + i };\n    return { v: undefined, from: \"not found\" };\n  }\n}\nconst db = new TinyLSM();\ndb.put(\"a\", 1); db.put(\"b\", 2); db.put(\"c\", 3);   // triggers a flush\ndb.put(\"a\", 10); db.put(\"d\", 4);\nconsole.log(\"a:\", db.get(\"a\"), \"| b:\", db.get(\"b\"), \"| z:\", db.get(\"z\"));\nconsole.log(\"sstables:\", db.sstables.map(t => Object.fromEntries(t)), \"memtable:\", Object.fromEntries(db.mem));\n"
}
],
"takeaways": [
"Writes are fast sequential appends; reads may need several lookups (Bloom filters help skip tables)."
],
"lang": "js"
},
"chapter-7-s3": {
"title": "UUID v4 generation and collision odds",
"intro": "A version 4 UUID is 122 random bits. No coordination is needed, but the IDs are long and not ordered by time.",
"blocks": [
{
"lang": "js",
"code": "const ids = Array.from({ length: 3 }, () => crypto.randomUUID());\nconsole.log(ids);\nconsole.log(\"The 13th hex digit is always the version:\", ids.map(id => id[14]));\nconsole.log(\"No timestamp inside, so IDs made later don't sort after earlier ones.\");\n\n// Birthday bound: chance of any collision after n IDs ≈ n² / 2^123\nconst p = n => (n * n) / 2 ** 123;\nfor (const n of [1e9, 1e12, 1e15]) console.log(n.toExponential(0) + \" IDs -> collision chance ≈ \" + p(n).toExponential(1));\n"
}
],
"takeaways": [
"UUIDs are great for independence but take 128 bits and do not sort by time."
],
"lang": "js"
},
"chapter-7-s4": {
"title": "A ticket server",
"intro": "One central counter hands out IDs. It is simple and gives small numeric IDs, but it is a single point of failure. Handing out blocks of IDs cuts round trips.",
"blocks": [
{
"lang": "js",
"code": "class TicketServer {\n  constructor() { this.next = 1; this.calls = 0; }\n  nextBlock(size) { this.calls++; const start = this.next; this.next += size; return [start, start + size - 1]; }\n}\nclass AppServer {\n  constructor(name, ticket, block = 100) { this.name = name; this.ticket = ticket; this.block = block; this.cur = 0; this.end = -1; }\n  id() { if (this.cur > this.end) [this.cur, this.end] = this.ticket.nextBlock(this.block); return this.cur++; }\n}\nconst ts = new TicketServer();\nconst a = new AppServer(\"app-a\", ts), b = new AppServer(\"app-b\", ts);\nconst out = [];\nfor (let i = 0; i < 250; i++) out.push(i % 2 ? b.id() : a.id());\nconsole.log(\"first ids:\", out.slice(0, 6), \"...\");\nconsole.log(\"unique:\", new Set(out).size === out.length, \"| ticket server calls:\", ts.calls);\n"
}
],
"takeaways": [
"Fetching IDs in blocks reduces load on the central server; a crash may skip some numbers."
],
"lang": "js"
},
"chapter-7-s5": {
"title": "A Snowflake-style 64-bit ID generator",
"intro": "Pack a timestamp, a machine ID and a per-millisecond sequence into one 64-bit number. IDs are unique without coordination and sort by time.",
"blocks": [
{
"lang": "js",
"code": "const EPOCH = 1704067200000n; // custom epoch: 2024-01-01\nclass Snowflake {\n  constructor(datacenter, worker) { this.dc = BigInt(datacenter); this.worker = BigInt(worker); this.lastMs = -1n; this.seq = 0n; }\n  next(nowMs = BigInt(Date.now())) {\n    if (nowMs === this.lastMs) {\n      this.seq = (this.seq + 1n) & 4095n;                 // 12 bits\n      if (this.seq === 0n) { while (nowMs <= this.lastMs) nowMs = BigInt(Date.now()); } // wait for next ms\n    } else this.seq = 0n;\n    this.lastMs = nowMs;\n    return ((nowMs - EPOCH) << 22n) | (this.dc << 17n) | (this.worker << 12n) | this.seq;\n  }\n}\nconst gen = new Snowflake(3, 7);\nconst ids = Array.from({ length: 5 }, () => gen.next());\nids.forEach(id => console.log(id.toString(), \"=\", id.toString(2).padStart(64, \"0\").replace(/^(.)(.{41})(.{5})(.{5})(.{12})$/, \"$1|$2|$3|$4|$5\")));\nconsole.log(\"time-sorted:\", ids.every((x, i) => i === 0 || x > ids[i - 1]));\n"
}
],
"takeaways": [
"Layout: 1 sign bit, 41 bits of milliseconds, 5 datacenter bits, 5 worker bits, 12 sequence bits."
],
"lang": "js"
},
"chapter-7-s6": {
"title": "Decoding a Snowflake ID and the timestamp maths",
"intro": "Shift and mask to get each part back, and work out how long 41 bits of milliseconds last.",
"blocks": [
{
"lang": "js",
"code": "const EPOCH = 1704067200000n;\nfunction decode(id) {\n  id = BigInt(id);\n  return {\n    time: new Date(Number((id >> 22n) + EPOCH)).toISOString(),\n    datacenter: Number((id >> 17n) & 31n),\n    worker: Number((id >> 12n) & 31n),\n    sequence: Number(id & 4095n),\n  };\n}\nconst sample = ((1735689600000n - EPOCH) << 22n) | (3n << 17n) | (7n << 12n) | 42n;\nconsole.log(sample.toString(), decode(sample));\n\nconst years = Number(2n ** 41n) / 1000 / 60 / 60 / 24 / 365;\nconsole.log(\"41 bits of ms last \" + years.toFixed(1) + \" years from the epoch\");\nconsole.log(\"max IDs per worker per second:\", 4096 * 1000);\n"
}
],
"takeaways": [
"Choosing a recent custom epoch buys the full ~69 years."
],
"lang": "js"
},
"chapter-8-s3": {
"title": "301 vs 302 redirect handler",
"intro": "A 301 lets browsers cache the redirect (less load, but you lose click counts). A 302 sends every click through your server (more load, full analytics).",
"blocks": [
{
"lang": "js",
"code": "const urls = new Map([[\"zn9edcu\", \"https://en.wikipedia.org/wiki/Systems_design\"]]);\nconst clicks = new Map();\nfunction redirect(code, { permanent }) {\n  const long = urls.get(code);\n  if (!long) return { status: 404 };\n  clicks.set(code, (clicks.get(code) || 0) + 1);\n  return permanent\n    ? { status: 301, headers: { Location: long, \"Cache-Control\": \"max-age=31536000\" } }\n    : { status: 302, headers: { Location: long, \"Cache-Control\": \"no-store\" } };\n}\n// Browser behaviour: a cached 301 never reaches the server again.\nfunction browser(times, permanent) {\n  const cache = new Map();\n  for (let i = 0; i < times; i++) { if (cache.has(\"zn9edcu\")) continue; const r = redirect(\"zn9edcu\", { permanent }); if (r.status === 301) cache.set(\"zn9edcu\", r); }\n}\nclicks.clear(); browser(10, true);  console.log(\"301: server saw\", clicks.get(\"zn9edcu\"), \"of 10 clicks\");\nclicks.clear(); browser(10, false); console.log(\"302: server saw\", clicks.get(\"zn9edcu\"), \"of 10 clicks\");\n"
}
],
"takeaways": [
"Choose 302 when analytics matter, 301 when reducing load matters more."
],
"lang": "js"
},
"chapter-8-s5": {
"title": "Hash + collision resolution",
"intro": "Take the first 7 characters of a hash of the long URL. If that code is already used by a different URL, append a salt and try again.",
"blocks": [
{
"lang": "js",
"code": "async function sha(s) { const b = await crypto.subtle.digest(\"SHA-256\", new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, \"0\")).join(\"\"); }\nconst db = new Map(); // short -> long\nasync function shorten(long, len = 7) {\n  let candidate = long, tries = 0;\n  while (true) {\n    const code = (await sha(candidate)).slice(0, len);\n    const existing = db.get(code);\n    if (!existing) { db.set(code, long); return { code, tries }; }\n    if (existing === long) return { code, tries, note: \"already shortened\" };\n    tries++; candidate = long + \"#salt\" + tries;      // collision: change input and retry\n  }\n}\nconsole.log(await shorten(\"https://example.com/a\"));\nconsole.log(await shorten(\"https://example.com/a\"));\n// Force collisions by using very short codes:\nfor (let i = 0; i < 12; i++) { const r = await shorten(\"https://example.com/page\" + i, 1); if (r.tries) console.log(\"page\" + i, r); }\n"
}
],
"takeaways": [
"Each retry costs a database lookup; a Bloom filter can answer \"definitely unused\" in memory."
],
"lang": "js"
},
"chapter-8-s6": {
"title": "Base 62 encoding of a unique ID",
"intro": "Give each URL a unique numeric ID (for example from a Snowflake generator) and convert it to base 62. No collisions are possible, and 7 characters cover 3.5 trillion URLs.",
"blocks": [
{
"lang": "js",
"code": "const ALPHABET = \"0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ\";\nfunction encode(n) {\n  if (n === 0) return \"0\";\n  let s = \"\";\n  while (n > 0) { s = ALPHABET[n % 62] + s; n = Math.floor(n / 62); }\n  return s;\n}\nfunction decode(s) { return [...s].reduce((n, c) => n * 62 + ALPHABET.indexOf(c), 0); }\n\nfor (const id of [11157, 2009215674938, 62 ** 7 - 1]) console.log(id, \"->\", encode(id), \"->\", decode(encode(id)));\nconsole.log(\"7 chars hold\", (62 ** 7).toLocaleString(), \"codes\");\n"
}
],
"takeaways": [
"Codes are predictable (sequential IDs), which may matter if links should be hard to guess."
],
"lang": "js"
},
"chapter-8-s7": {
"title": "Shorten and redirect flow with a cache",
"intro": "The write path assigns an ID and stores the mapping. The read path checks the cache first, then the database, and fills the cache on a miss.",
"blocks": [
{
"lang": "js",
"code": "const ALPHABET = \"0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ\";\nconst b62 = n => { let s = \"\"; do { s = ALPHABET[n % 62] + s; n = Math.floor(n / 62); } while (n); return s; };\nlet nextId = 2009215674938;\nconst db = { byCode: new Map(), byLong: new Map(), reads: 0 };\nconst cache = new Map();\n\nfunction shorten(long) {\n  if (db.byLong.has(long)) return db.byLong.get(long);      // same long URL -> same code\n  const code = b62(nextId++);\n  db.byCode.set(code, long); db.byLong.set(long, code);\n  return code;\n}\nfunction resolve(code) {\n  if (cache.has(code)) return { long: cache.get(code), from: \"cache\" };\n  db.reads++;\n  const long = db.byCode.get(code);\n  if (!long) return { status: 404 };\n  cache.set(code, long);\n  return { long, from: \"database\" };\n}\nconst c = shorten(\"https://example.com/a/very/long/path?with=params\");\nconsole.log(\"short code:\", c, \"| again:\", shorten(\"https://example.com/a/very/long/path?with=params\"));\nfor (let i = 0; i < 4; i++) console.log(resolve(c));\nconsole.log(\"database reads:\", db.reads, \"| unknown code:\", resolve(\"nope\"));\n"
}
],
"takeaways": [
"Reads vastly outnumber writes, so the cache carries most of the traffic."
],
"lang": "js"
},
"chapter-9-s3": {
"title": "A polite BFS crawler",
"intro": "Crawl breadth-first from seed URLs, keep one queue per host, and wait between requests to the same host. A made-up web graph stands in for the internet.",
"blocks": [
{
"lang": "js",
"code": "const WEB = {\n  \"a.com/\": [\"a.com/1\", \"a.com/2\", \"b.com/\"], \"a.com/1\": [\"a.com/2\", \"c.com/\"], \"a.com/2\": [],\n  \"b.com/\": [\"b.com/x\", \"a.com/\"], \"b.com/x\": [\"c.com/\"], \"c.com/\": [\"c.com/y\"], \"c.com/y\": [],\n};\nconst host = u => u.split(\"/\")[0];\nasync function crawl(seeds, delayMs = 30) {\n  const seen = new Set(seeds), perHost = new Map(), lastHit = new Map(), order = [];\n  const enqueue = u => { if (!perHost.has(host(u))) perHost.set(host(u), []); perHost.get(host(u)).push(u); };\n  seeds.forEach(enqueue);\n  const t0 = Date.now();\n  while ([...perHost.values()].some(q => q.length)) {\n    for (const [h, q] of perHost) {                         // round-robin across hosts\n      if (!q.length || Date.now() - (lastHit.get(h) || 0) < delayMs) continue;\n      const url = q.shift(); lastHit.set(h, Date.now());\n      order.push((Date.now() - t0 + \"ms\").padStart(6) + \" \" + url);\n      for (const link of WEB[url] || []) if (!seen.has(link)) { seen.add(link); enqueue(link); }\n    }\n    await new Promise(r => setTimeout(r, 5));\n  }\n  return order;\n}\nconsole.log((await crawl([\"a.com/\"])).join(\"\\n\"));\n"
}
],
"takeaways": [
"BFS finds pages close to the seeds first; per-host queues and delays keep the crawler polite."
],
"lang": "js"
},
"chapter-9-s4": {
"title": "Prioritising URLs in the frontier",
"intro": "Not all pages deserve the same attention. A priority queue picks important or stale pages first.",
"blocks": [
{
"lang": "js",
"code": "class PriorityFrontier {\n  constructor() { this.heap = []; }\n  push(url, priority) { this.heap.push({ url, priority }); this.heap.sort((a, b) => b.priority - a.priority); }\n  pop() { return this.heap.shift(); }\n  get size() { return this.heap.length; }\n}\nfunction score({ pageRank, hoursSinceCrawl, changesPerDay }) {\n  // important pages and pages that change often and haven't been seen lately go first\n  return pageRank * 10 + Math.min(hoursSinceCrawl * changesPerDay / 24, 10);\n}\nconst f = new PriorityFrontier();\nconst pages = {\n  \"news.example/home\": { pageRank: 0.9, hoursSinceCrawl: 2, changesPerDay: 48 },\n  \"blog.example/2019/old-post\": { pageRank: 0.2, hoursSinceCrawl: 700, changesPerDay: 0.01 },\n  \"shop.example/deals\": { pageRank: 0.5, hoursSinceCrawl: 30, changesPerDay: 4 },\n  \"wiki.example/topic\": { pageRank: 0.8, hoursSinceCrawl: 100, changesPerDay: 0.5 },\n};\nfor (const [u, p] of Object.entries(pages)) f.push(u, score(p));\nwhile (f.size) { const { url, priority } = f.pop(); console.log(priority.toFixed(1).padStart(5), url); }\n"
}
],
"takeaways": [
"Real frontiers combine a priority stage with per-host politeness queues."
],
"lang": "js"
},
"chapter-9-s6": {
"title": "URL normalisation and duplicate content",
"intro": "The same page often hides behind many URLs, and many pages carry identical content. Normalise URLs and hash page bodies to skip both kinds of duplicate.",
"blocks": [
{
"lang": "js",
"code": "function normalise(raw) {\n  const u = new URL(raw);\n  u.hash = \"\";\n  u.hostname = u.hostname.toLowerCase().replace(/^www\\./, \"\");\n  [...u.searchParams.keys()].filter(k => k.startsWith(\"utm_\")).forEach(k => u.searchParams.delete(k));\n  u.searchParams.sort();\n  if (u.pathname.length > 1) u.pathname = u.pathname.replace(/\\/+$/, \"\");\n  return u.toString();\n}\nasync function contentHash(html) { const b = await crypto.subtle.digest(\"SHA-256\", new TextEncoder().encode(html.replace(/\\s+/g, \" \").trim())); return [...new Uint8Array(b)].slice(0, 6).map(x => x.toString(16).padStart(2, \"0\")).join(\"\"); }\n\nconst urls = [\"https://WWW.Example.com/Docs/?b=2&a=1#intro\", \"https://example.com/Docs?a=1&b=2&utm_source=x\", \"https://example.com/other\"];\nconst seenUrls = new Set();\nfor (const u of urls) { const n = normalise(u); console.log(seenUrls.has(n) ? \"skip (seen URL)\" : \"fetch\", n); seenUrls.add(n); }\n\nconst seenBodies = new Set();\nfor (const body of [\"<p>Hello  world</p>\", \"<p>Hello world</p>\\n\", \"<p>Different</p>\"]) {\n  const h = await contentHash(body); console.log(seenBodies.has(h) ? \"duplicate content\" : \"new content\", h); seenBodies.add(h);\n}\n"
}
],
"takeaways": [
"Comparing short hashes is far cheaper than comparing whole pages."
],
"lang": "js"
},
"chapter-9-s7": {
"title": "Respecting robots.txt and avoiding traps",
"intro": "Parse a site's robots.txt before crawling it, and cap URL length and depth to escape infinite link loops.",
"blocks": [
{
"lang": "js",
"code": "function parseRobots(text, agent = \"*\") {\n  const rules = []; let applies = false;\n  for (const line of text.split(\"\\n\").map(l => l.split(\"#\")[0].trim()).filter(Boolean)) {\n    const [field, ...rest] = line.split(\":\"); const value = rest.join(\":\").trim();\n    if (/^user-agent$/i.test(field)) applies = value === \"*\" || value === agent;\n    else if (applies && /^disallow$/i.test(field) && value) rules.push({ allow: false, path: value });\n    else if (applies && /^allow$/i.test(field) && value) rules.push({ allow: true, path: value });\n  }\n  return path => {\n    const match = rules.filter(r => path.startsWith(r.path)).sort((a, b) => b.path.length - a.path.length)[0];\n    return match ? match.allow : true;   // longest matching rule wins\n  };\n}\nconst allowed = parseRobots(\"User-agent: *\\nDisallow: /admin\\nDisallow: /search\\nAllow: /search/help\\n\");\nfor (const p of [\"/\", \"/admin/users\", \"/search?q=x\", \"/search/help\", \"/blog\"]) console.log(p.padEnd(14), allowed(p) ? \"crawl\" : \"skip\");\n\nconst isTrap = url => url.length > 200 || url.split(\"/\").length > 12 || /(\\/[^/]+)\\1{3,}/.test(url);\nconsole.log(\"trap?\", isTrap(\"https://x.com\" + \"/cal\".repeat(5)), isTrap(\"https://x.com/a/b\"));\n"
}
],
"takeaways": [
"Robots rules are a courtesy contract; ignoring them gets crawlers blocked."
],
"lang": "js"
},
"chapter-10-s4": {
"title": "A queue per channel with retrying workers",
"intro": "Each channel (push, SMS, email) has its own queue and workers, so a slow email provider can't hold up push notifications. Failed sends are retried with backoff.",
"blocks": [
{
"lang": "js",
"code": "const sleep = ms => new Promise(r => setTimeout(r, ms));\nconst queues = { push: [], sms: [], email: [] };\nconst providers = {\n  push: async () => true,\n  sms: async () => Math.random() > 0.2,\n  email: async n => n.attempt >= 2,           // the email provider is flaky at first\n};\nfunction notify(channel, to, text) { queues[channel].push({ channel, to, text, attempt: 0 }); }\n\nasync function worker(channel) {\n  while (queues[channel].length) {\n    const n = queues[channel].shift();\n    n.attempt++;\n    if (await providers[channel](n)) { console.log(\"sent\", channel, \"to\", n.to, \"after\", n.attempt, \"attempt(s)\"); continue; }\n    if (n.attempt >= 4) { console.log(\"FAILED\", channel, n.to); continue; }\n    const backoff = 10 * 2 ** n.attempt;\n    console.log(\"retry\", channel, n.to, \"in\", backoff, \"ms\");\n    setTimeout(() => queues[channel].push(n), backoff);\n    await sleep(backoff + 1);\n  }\n}\nnotify(\"push\", \"phone-1\", \"Your order shipped\"); notify(\"email\", \"a@example.com\", \"Receipt\"); notify(\"sms\", \"+100\", \"Code 1234\");\nawait Promise.all(Object.keys(queues).map(worker));\n"
}
],
"takeaways": [
"Separate queues isolate failures; exponential backoff avoids hammering a struggling provider."
],
"lang": "js"
},
"chapter-10-s5": {
"title": "Deduplicating notifications with an event ID",
"intro": "Queues deliver \"at least once\", so the same event can arrive twice. Remember recent event IDs and skip repeats.",
"blocks": [
{
"lang": "js",
"code": "class Deduper {\n  constructor(ttlMs) { this.seen = new Map(); this.ttl = ttlMs; }\n  firstTime(id, now) {\n    for (const [k, t] of this.seen) if (now - t > this.ttl) this.seen.delete(k);   // forget old IDs\n    if (this.seen.has(id)) return false;\n    this.seen.set(id, now); return true;\n  }\n}\nconst d = new Deduper(60_000);\nconst deliveries = [\n  { id: \"evt-1\", t: 0 }, { id: \"evt-2\", t: 10 }, { id: \"evt-1\", t: 20 },   // redelivered after a worker crash\n  { id: \"evt-3\", t: 30 }, { id: \"evt-2\", t: 40 },\n];\nfor (const e of deliveries) console.log(e.id, d.firstTime(e.id, e.t) ? \"-> send\" : \"-> duplicate, skipped\");\n"
}
],
"takeaways": [
"Exactly-once delivery is hard; at-least-once plus deduplication gets close."
],
"lang": "js"
},
"chapter-10-s6": {
"title": "Templates, user settings and rate limits",
"intro": "Before sending, fill a template, check the user's opt-in for that channel, and cap how many notifications a user gets per hour.",
"blocks": [
{
"lang": "js",
"code": "const templates = { shipped: \"Hi {name}, your order {order} has shipped!\", sale: \"{name}, {pct}% off today only.\" };\nconst fill = (tpl, data) => tpl.replace(/\\{(\\w+)\\}/g, (_, k) => data[k] ?? \"{\" + k + \"}\");\nconst settings = { u1: { push: true, email: false }, u2: { push: true, email: true } };\nconst sentLog = new Map();\n\nfunction send(user, channel, template, data, now) {\n  if (!settings[user]?.[channel]) return user + \": opted out of \" + channel;\n  const recent = (sentLog.get(user) || []).filter(t => now - t < 3600_000);\n  if (recent.length >= 2) return user + \": rate limited\";\n  sentLog.set(user, [...recent, now]);\n  return user + \" via \" + channel + \": \" + fill(templates[template], data);\n}\nconsole.log(send(\"u1\", \"email\", \"shipped\", { name: \"Asha\", order: \"#9\" }, 0));\nconsole.log(send(\"u1\", \"push\", \"shipped\", { name: \"Asha\", order: \"#9\" }, 0));\nconsole.log(send(\"u1\", \"push\", \"sale\", { name: \"Asha\", pct: 20 }, 1000));\nconsole.log(send(\"u1\", \"push\", \"sale\", { name: \"Asha\", pct: 30 }, 2000));\n"
}
],
"takeaways": [
"Respecting settings and limits is what keeps users from turning notifications off entirely."
],
"lang": "js"
},
"chapter-11-s3": {
"title": "Fan-out on write vs fan-out on read",
"intro": "Push: copy each new post into every follower's feed at write time. Pull: build the feed by merging followees' posts at read time. Count the work each one does.",
"blocks": [
{
"lang": "js",
"code": "const follows = { ann: [\"bob\", \"cat\"], bob: [\"cat\"], dan: [\"ann\", \"bob\", \"cat\"] };\nconst followers = {}; for (const [u, list] of Object.entries(follows)) for (const f of list) (followers[f] = followers[f] || []).push(u);\nconst posts = [], feeds = {}; let writeOps = 0, readOps = 0;\n\nfunction postPush(author, text, t) { posts.push({ author, text, t }); for (const f of followers[author] || []) { (feeds[f] = feeds[f] || []).unshift({ author, text, t }); writeOps++; } }\nfunction feedPush(user) { readOps++; return (feeds[user] || []).slice(0, 3); }\nfunction feedPull(user) { const out = []; for (const f of follows[user] || []) { readOps++; out.push(...posts.filter(p => p.author === f)); } return out.sort((a, b) => b.t - a.t).slice(0, 3); }\n\npostPush(\"cat\", \"hello\", 1); postPush(\"bob\", \"lunch?\", 2); postPush(\"cat\", \"photo\", 3);\nconsole.log(\"push model: write ops\", writeOps);\nreadOps = 0; console.log(\"dan's feed (push):\", feedPush(\"dan\").map(p => p.author + \": \" + p.text), \"read ops\", readOps);\nreadOps = 0; console.log(\"dan's feed (pull):\", feedPull(\"dan\").map(p => p.author + \": \" + p.text), \"read ops\", readOps);\n"
}
],
"takeaways": [
"Push makes reads cheap but writes expensive for popular authors; pull is the reverse."
],
"lang": "js"
},
"chapter-11-s4": {
"title": "The hybrid fan-out used for celebrities",
"intro": "Push posts from regular users, but pull posts from accounts with huge follower counts at read time, then merge.",
"blocks": [
{
"lang": "js",
"code": "const CELEB_THRESHOLD = 1000;\nconst followerCount = { star: 5_000_000, maya: 120, raj: 300 };\nconst feeds = { you: [] }, celebPosts = { star: [] };\nconst youFollow = [\"star\", \"maya\", \"raj\"];\nlet fanoutWrites = 0;\n\nfunction publish(author, text, t) {\n  if (followerCount[author] >= CELEB_THRESHOLD) { celebPosts[author].push({ author, text, t }); return \"stored once (celebrity)\"; }\n  feeds.you.push({ author, text, t }); fanoutWrites += followerCount[author];\n  return \"fanned out to \" + followerCount[author] + \" feeds\";\n}\nfunction readFeed() {\n  const pulled = youFollow.filter(a => followerCount[a] >= CELEB_THRESHOLD).flatMap(a => celebPosts[a]);\n  return [...feeds.you, ...pulled].sort((a, b) => b.t - a.t).map(p => p.author + \": \" + p.text);\n}\nconsole.log(\"maya:\", publish(\"maya\", \"new blog post\", 1));\nconsole.log(\"star:\", publish(\"star\", \"tour dates!\", 2));\nconsole.log(\"raj:\", publish(\"raj\", \"coffee\", 3));\nconsole.log(\"your feed:\", readFeed());\nconsole.log(\"fan-out writes:\", fanoutWrites, \"(instead of\", fanoutWrites + 5_000_000, \"if star were pushed)\");\n"
}
],
"takeaways": [
"The threshold is a tuning knob; most systems use a hybrid like this."
],
"lang": "js"
},
"chapter-11-s5": {
"title": "Reading the feed: IDs first, then hydrate",
"intro": "Feed caches store only post IDs. On read, fetch the IDs, then load post and author details in bulk from their own caches.",
"blocks": [
{
"lang": "js",
"code": "const feedCache = { you: [903, 901, 897] };                 // just IDs, newest first\nconst postCache = new Map([[903, { author: 2, text: \"Shipped it!\" }], [901, { author: 3, text: \"Rainy day\" }], [897, { author: 2, text: \"Hello\" }]]);\nconst userCache = new Map([[2, { name: \"Maya\", avatar: \"m.png\" }], [3, { name: \"Raj\", avatar: \"r.png\" }]]);\nlet lookups = 0;\nconst multiGet = (cache, keys) => { lookups++; return keys.map(k => cache.get(k)); };   // one round trip per batch\n\nfunction getFeed(user, limit = 3) {\n  const ids = feedCache[user].slice(0, limit);\n  const posts = multiGet(postCache, ids);\n  const authors = multiGet(userCache, [...new Set(posts.map(p => p.author))]);\n  const byId = Object.fromEntries(authors.map((a, i) => [[...new Set(posts.map(p => p.author))][i], a]));\n  return posts.map((p, i) => ({ id: ids[i], by: byId[p.author].name, text: p.text }));\n}\nconsole.log(getFeed(\"you\"));\nconsole.log(\"round trips:\", lookups, \"(not one per post)\");\n"
}
],
"takeaways": [
"Storing IDs keeps feed caches small; batched lookups keep reads fast."
],
"lang": "js"
},
"chapter-12-s2": {
"title": "Polling, long polling and WebSocket compared",
"intro": "Simulate one minute of a chat where a message arrives every 15 seconds, and count the requests each approach makes and how late messages arrive.",
"blocks": [
{
"lang": "js",
"code": "const arrivals = [7, 22, 37, 52];                       // seconds when messages arrive\nfunction polling(every) {\n  let requests = 0, delay = 0;\n  for (let t = every; t <= 60; t += every) requests++;\n  for (const a of arrivals) delay += Math.ceil(a / every) * every - a;\n  return { requests, avgDelay: (delay / arrivals.length).toFixed(1) + \"s\" };\n}\nfunction longPolling(timeout = 30) {\n  let t = 0, requests = 0, i = 0;\n  while (t < 60) { requests++; const next = arrivals[i]; if (next !== undefined && next - t <= timeout) { t = next; i++; } else t += timeout; }\n  return { requests, avgDelay: \"0s (held open until data)\" };\n}\nconsole.log(\"Polling every 5s:  \", polling(5));\nconsole.log(\"Polling every 20s: \", polling(20));\nconsole.log(\"Long polling:      \", longPolling());\nconsole.log(\"WebSocket:         \", { requests: 1, avgDelay: \"0s (server pushes on one open connection)\" });\n"
}
],
"takeaways": [
"WebSockets keep one connection open in both directions, which suits chat best."
],
"lang": "js"
},
"chapter-12-s4": {
"title": "Message IDs that sort within a conversation",
"intro": "Messages need an order. A per-channel sequence (or a time-sortable ID) lets clients ask for \"everything after ID X\".",
"blocks": [
{
"lang": "js",
"code": "class ChannelStore {\n  constructor() { this.channels = new Map(); }\n  append(channel, from, text) {\n    const c = this.channels.get(channel) || { seq: 0, msgs: [] };\n    const msg = { id: ++c.seq, from, text };     // local sequence: unique within this channel\n    c.msgs.push(msg); this.channels.set(channel, c);\n    return msg.id;\n  }\n  since(channel, afterId, limit = 50) { return (this.channels.get(channel)?.msgs || []).filter(m => m.id > afterId).slice(0, limit); }\n}\nconst s = new ChannelStore();\ns.append(\"dm:ann-bob\", \"ann\", \"hi\"); s.append(\"dm:ann-bob\", \"bob\", \"hey!\"); s.append(\"dm:ann-bob\", \"ann\", \"lunch?\");\ns.append(\"group:team\", \"cat\", \"standup in 5\");\nconsole.log(\"bob's phone last saw id 1, fetches:\", s.since(\"dm:ann-bob\", 1));\nconsole.log(\"team channel:\", s.since(\"group:team\", 0));\n"
}
],
"takeaways": [
"IDs only need to be ordered within one conversation, which is far easier than global ordering."
],
"lang": "js"
},
"chapter-12-s5": {
"title": "Syncing several devices with a cursor",
"intro": "Each device remembers the largest message ID it has seen. On reconnect it asks for everything after that, so phone and laptop both catch up.",
"blocks": [
{
"lang": "js",
"code": "const inbox = [];\nlet nextId = 1;\nconst deliver = (from, text) => inbox.push({ id: nextId++, from, text });\nclass Device {\n  constructor(name) { this.name = name; this.cursor = 0; this.shown = []; }\n  sync() {\n    const fresh = inbox.filter(m => m.id > this.cursor);\n    fresh.forEach(m => this.shown.push(m.text));\n    if (fresh.length) this.cursor = fresh[fresh.length - 1].id;\n    console.log(this.name, \"got\", fresh.map(m => m.text), \"cursor now\", this.cursor);\n  }\n}\nconst phone = new Device(\"phone\"), laptop = new Device(\"laptop\");\ndeliver(\"bob\", \"hi\"); deliver(\"bob\", \"you there?\");\nphone.sync();\ndeliver(\"cat\", \"meeting moved\");\nphone.sync(); laptop.sync();   // laptop was offline: it gets all three\nlaptop.sync();                 // nothing new\n"
}
],
"takeaways": [
"The cursor is per device, so each one catches up independently."
],
"lang": "js"
},
"chapter-12-s7": {
"title": "Online presence with heartbeats",
"intro": "Clients send a heartbeat every few seconds. A user is shown offline only if no heartbeat arrives for longer than a grace period, so brief network blips don't flicker.",
"blocks": [
{
"lang": "js",
"code": "class Presence {\n  constructor(graceMs) { this.last = new Map(); this.grace = graceMs; }\n  heartbeat(user, now) { this.last.set(user, now); }\n  status(user, now) { const t = this.last.get(user); return t !== undefined && now - t <= this.grace ? \"online\" : \"offline\"; }\n}\nconst p = new Presence(30_000);\nconst beats = { ann: [0, 5, 10, 15, 20, 25, 30, 35, 40], bob: [0, 5, 10] };   // bob's phone loses signal at 10s\nfor (const [u, ts] of Object.entries(beats)) ts.forEach(t => p.heartbeat(u, t * 1000));\nfor (const t of [12, 30, 41, 45]) console.log(\"t=\" + t + \"s  ann:\", p.status(\"ann\", t * 1000), \" bob:\", p.status(\"bob\", t * 1000));\n"
}
],
"takeaways": [
"Heartbeats plus a grace period handle flaky mobile connections gracefully."
],
"lang": "js"
},
"chapter-13-s3": {
"title": "A trie for prefix search",
"intro": "Each node is one character; walking down the prefix finds all completions below it. Rank them by how often they were searched.",
"blocks": [
{
"lang": "js",
"code": "class Trie {\n  constructor() { this.root = { kids: {}, count: 0 }; }\n  insert(word, count) { let n = this.root; for (const c of word) n = n.kids[c] = n.kids[c] || { kids: {}, count: 0 }; n.count += count; }\n  topK(prefix, k) {\n    let n = this.root; for (const c of prefix) { n = n.kids[c]; if (!n) return []; }\n    const out = [];\n    (function walk(node, word) { if (node.count) out.push([word, node.count]); for (const [c, kid] of Object.entries(node.kids)) walk(kid, word + c); })(n, prefix);\n    return out.sort((a, b) => b[1] - a[1]).slice(0, k);\n  }\n}\nconst t = new Trie();\nObject.entries({ tree: 10, true: 35, try: 29, toy: 14, wish: 25, win: 50, trie: 8, trip: 21 }).forEach(([w, c]) => t.insert(w, c));\nconsole.log(\"tr ->\", t.topK(\"tr\", 3));\nconsole.log(\"w  ->\", t.topK(\"w\", 3));\nconsole.log(\"x  ->\", t.topK(\"x\", 3));\n"
}
],
"takeaways": [
"Searching the whole subtree is slow for short prefixes; the next example caches answers in each node."
],
"lang": "js"
},
"chapter-13-s4": {
"title": "Caching the top results in every trie node",
"intro": "Store the top-k completions directly in each node. A lookup is then just a walk down the prefix, with no subtree search.",
"blocks": [
{
"lang": "js",
"code": "const K = 3;\nfunction build(words) {\n  const root = { kids: {}, top: [] };\n  for (const [w, c] of Object.entries(words)) {\n    let n = root;\n    const visit = node => { node.top.push([w, c]); node.top.sort((a, b) => b[1] - a[1]); node.top.length = Math.min(node.top.length, K); };\n    visit(n);\n    for (const ch of w) { n = n.kids[ch] = n.kids[ch] || { kids: {}, top: [] }; visit(n); }\n  }\n  return root;\n}\nfunction suggest(root, prefix, maxLen = 50) {\n  let n = root, steps = 0;\n  for (const ch of prefix.slice(0, maxLen)) { n = n.kids[ch]; steps++; if (!n) return { results: [], steps }; }\n  return { results: n.top.map(([w]) => w), steps };\n}\nconst root = build({ tree: 10, true: 35, try: 29, toy: 14, wish: 25, win: 50, trie: 8, trip: 21, twitter: 40 });\nfor (const p of [\"t\", \"tr\", \"tri\", \"w\"]) console.log(p.padEnd(4), suggest(root, p));\n"
}
],
"takeaways": [
"Lookup is O(prefix length); the price is extra memory and rebuilding the cache when counts change."
],
"lang": "js"
},
"chapter-13-s5": {
"title": "Aggregating query logs into weekly counts",
"intro": "Autocomplete doesn't need real-time counts. Batch the query log, count per query, drop rare queries, and rebuild the trie from the result.",
"blocks": [
{
"lang": "js",
"code": "const log = `2025-01-06 tree\n2025-01-06 try\n2025-01-07 tree\n2025-01-07 true\n2025-01-08 tree\n2025-01-08 typo123\n2025-01-09 try\n2025-01-10 true`.split(\"\\n\").map(l => { const [day, q] = l.split(\" \"); return { day, q }; });\n\nfunction weeklyCounts(entries, minCount = 2) {\n  const counts = new Map();\n  for (const { q } of entries) counts.set(q, (counts.get(q) || 0) + 1);\n  return [...counts].filter(([, n]) => n >= minCount).sort((a, b) => b[1] - a[1]);\n}\nconsole.log(weeklyCounts(log));\n"
}
],
"takeaways": [
"A weekly batch is plenty for most products and keeps the serving path simple and fast."
],
"lang": "js"
},
"chapter-13-s6": {
"title": "Filtering and sharding suggestions",
"intro": "Drop blocked terms before showing suggestions, and split the trie across servers by first letter, using a lookup map so busy letters can get their own shard.",
"blocks": [
{
"lang": "js",
"code": "const BLOCKED = new Set([\"badword\"]);\nconst filter = list => list.filter(w => !BLOCKED.has(w));\nconst shardMap = [[\"a\", \"c\", \"shard-1\"], [\"d\", \"m\", \"shard-2\"], [\"n\", \"r\", \"shard-3\"], [\"s\", \"s\", \"shard-4\"], [\"t\", \"z\", \"shard-5\"]];\nconst shardFor = prefix => (shardMap.find(([lo, hi]) => prefix[0] >= lo && prefix[0] <= hi) || [, , \"shard-1\"])[2];\n\nfor (const p of [\"apple\", \"data\", \"sun\", \"sql\", \"tree\"]) console.log(p.padEnd(6), \"->\", shardFor(p));\nconsole.log(filter([\"badminton\", \"badword\", \"badge\"]));\n"
}
],
"takeaways": [
"Splitting by plain letters gives uneven shards (many words start with \"s\"); a shard map fixes that."
],
"lang": "js"
},
"chapter-14-s3": {
"title": "Resumable chunked upload",
"intro": "Split the video into chunks and upload each separately. After a dropped connection, ask the server which chunks it has and send only the rest.",
"blocks": [
{
"lang": "js",
"code": "const CHUNK = 4;\nconst file = \"ABCDEFGHIJKLMNOPQRSTUVWX\";                  // stands in for video bytes\nconst chunks = Array.from({ length: Math.ceil(file.length / CHUNK) }, (_, i) => file.slice(i * CHUNK, (i + 1) * CHUNK));\nconst server = { received: new Map() };\nlet sent = 0;\n\nasync function upload(failAt = -1) {\n  const have = new Set(server.received.keys());          // resume: skip what's already there\n  for (let i = 0; i < chunks.length; i++) {\n    if (have.has(i)) continue;\n    if (i === failAt) throw new Error(\"network dropped at chunk \" + i);\n    server.received.set(i, chunks[i]); sent++;\n  }\n}\ntry { await upload(3); } catch (e) { console.log(e.message, \"| server has chunks\", [...server.received.keys()]); }\nawait upload();\nconst assembled = [...server.received].sort((a, b) => a[0] - b[0]).map(([, c]) => c).join(\"\");\nconsole.log(\"complete:\", assembled === file, \"| chunks sent in total:\", sent, \"of\", chunks.length);\n"
}
],
"takeaways": [
"Chunks also allow parallel uploads and are uploaded straight to blob storage via pre-signed URLs."
],
"lang": "js"
},
"chapter-14-s6": {
"title": "Running a transcoding DAG",
"intro": "Video processing is a graph of tasks: split, then encode several resolutions and generate thumbnails in parallel, then merge. Run each task when its inputs are ready.",
"blocks": [
{
"lang": "js",
"code": "const sleep = ms => new Promise(r => setTimeout(r, ms));\nconst dag = {\n  split: [], \"encode-360p\": [\"split\"], \"encode-720p\": [\"split\"], \"encode-1080p\": [\"split\"],\n  thumbnails: [\"split\"], audio: [\"split\"], merge: [\"encode-360p\", \"encode-720p\", \"encode-1080p\", \"audio\"], publish: [\"merge\", \"thumbnails\"],\n};\nconst cost = { split: 20, \"encode-360p\": 30, \"encode-720p\": 60, \"encode-1080p\": 90, thumbnails: 15, audio: 25, merge: 20, publish: 5 };\n\nasync function run(graph) {\n  const done = new Map(), t0 = Date.now();\n  const start = name => done.get(name) || done.set(name, (async () => {\n    await Promise.all(graph[name].map(start));            // wait for dependencies\n    await sleep(cost[name]);\n    console.log(String(Date.now() - t0).padStart(4) + \"ms finished \" + name);\n  })()).get(name);\n  await Promise.all(Object.keys(graph).map(start));\n  return Date.now() - t0;\n}\nconst total = await run(dag);\nconsole.log(\"Total\", total, \"ms vs\", Object.values(cost).reduce((a, b) => a + b), \"ms if run one by one\");\n"
}
],
"takeaways": [
"Independent tasks run in parallel; the slowest path through the graph sets the total time."
],
"lang": "js"
},
"chapter-15-s3": {
"title": "Splitting files into blocks and syncing only changes",
"intro": "Cut a file into blocks and hash each one. When the file changes, upload only the blocks whose hash is new; identical blocks are stored once.",
"blocks": [
{
"lang": "js",
"code": "async function h(s) { const b = await crypto.subtle.digest(\"SHA-256\", new TextEncoder().encode(s)); return [...new Uint8Array(b)].slice(0, 5).map(x => x.toString(16).padStart(2, \"0\")).join(\"\"); }\nconst BLOCK = 8;\nconst blockStore = new Map();            // hash -> bytes (shared by all files and users)\nasync function save(content) {\n  const hashes = [];\n  let uploaded = 0;\n  for (let i = 0; i < content.length; i += BLOCK) {\n    const block = content.slice(i, i + BLOCK), hash = await h(block);\n    if (!blockStore.has(hash)) { blockStore.set(hash, block); uploaded++; }\n    hashes.push(hash);\n  }\n  return { hashes, uploaded };\n}\nconst v1 = await save(\"The quick brown fox jumps over the lazy dog. \");\nconsole.log(\"v1: uploaded\", v1.uploaded, \"of\", v1.hashes.length, \"blocks\");\nconst v2 = await save(\"The quick brown fox jumps over the LAZY dog. \");\nconsole.log(\"v2: uploaded\", v2.uploaded, \"of\", v2.hashes.length, \"blocks (only the changed one)\");\nconst restored = v2.hashes.map(x => blockStore.get(x)).join(\"\");\nconsole.log(\"rebuild v2 from blocks:\", JSON.stringify(restored));\n"
}
],
"takeaways": [
"A file version is just a list of block hashes; old versions share most of their blocks."
],
"lang": "js"
},
"chapter-15-s4": {
"title": "Detecting edit conflicts with versions",
"intro": "Each save says which version it was based on. If the server has moved on, the save is a conflict: keep both copies and let the user choose.",
"blocks": [
{
"lang": "js",
"code": "const server = { version: 1, content: \"Draft A\" };\nfunction save(basedOn, content, who) {\n  if (basedOn === server.version) { server.version++; server.content = content; return who + \": saved as v\" + server.version; }\n  return who + \": CONFLICT (based on v\" + basedOn + \", server is v\" + server.version + \") -> saved as \\\"\" + content + \" (conflicted copy)\\\"\";\n}\nconst laptopBase = server.version, phoneBase = server.version;   // both opened v1 while offline\nconsole.log(save(laptopBase, \"Draft A + laptop edits\", \"laptop\"));\nconsole.log(save(phoneBase, \"Draft A + phone edits\", \"phone\"));\nconsole.log(\"server now:\", server);\n"
}
],
"takeaways": [
"The first writer wins; the second gets a conflicted copy instead of silently losing work."
],
"lang": "js"
},
"chapter-15-s6": {
"title": "Saving storage: dedup and version limits",
"intro": "Store identical blocks once, keep only the last few versions, and estimate the savings.",
"blocks": [
{
"lang": "js",
"code": "function plan({ users, filesPerUser, avgMB, duplicateShare, versionsKept, changePerVersion }) {\n  const raw = users * filesPerUser * avgMB;\n  const afterDedup = raw * (1 - duplicateShare);\n  const versions = afterDedup * changePerVersion * (versionsKept - 1);  // only changed blocks per version\n  return { rawTB: (raw / 1e6).toFixed(0), afterDedupTB: (afterDedup / 1e6).toFixed(0), withVersionsTB: ((afterDedup + versions) / 1e6).toFixed(0) };\n}\nconsole.log(plan({ users: 10e6, filesPerUser: 200, avgMB: 0.5, duplicateShare: 0.3, versionsKept: 5, changePerVersion: 0.1 }));\n"
}
],
"takeaways": [
"Block-level dedup and delta versions keep storage growth far below \"copy every file every time\"."
],
"lang": "js"
}
});
