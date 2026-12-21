// DDIA 4: encoding and evolution.
(() => {
  const { $, $$, log, sleep, drill } = DK;
  SD.initChapter("ddia-4");

  /* ---------- Encoding size ---------- */
  (() => {
    const varint = n => { let b = 1; n = Math.abs(n); while (n >= 128) { n = Math.floor(n / 128); b++; } return b; };
    const upd = () => {
      const name = $("#enName").value, city = $("#enCity").value, num = +$("#enNum").value || 0, tags = $("#enTags").checked;
      const obj = { userName: name, city, followers: num }; if (tags) obj.tags = ["jazz", "piano"];
      const json = JSON.stringify(obj), jl = new TextEncoder().encode(json).length;
      const enc = s => new TextEncoder().encode(s).length;
      // tag-based: 1 byte tag + length byte + bytes per string; tag + varint for number
      let pb = 2 + enc(name) + 2 + enc(city) + 1 + varint(num) + (tags ? 2 + 4 + 2 + 5 : 0);
      let avro = 1 + enc(name) + 1 + enc(city) + varint(num * 2) + (tags ? 1 + 1 + 4 + 1 + 5 + 1 : 0);
      const blk = (n, cls = "") => `<div class="bytes">${"<i class='" + cls + "'></i>".repeat(n)}</div>`;
      $("#enOut").innerHTML = `<pre class="code">${json.replace(/</g, "&lt;")}</pre>
        <div class="hostrow"><span>JSON</span><div class="b"><i style="width:100%;background:var(--muted)"></i></div><span>${jl} B</span></div>
        <div class="hostrow"><span>Protobuf-style</span><div class="b"><i style="width:${pb / jl * 100}%"></i></div><span>${pb} B</span></div>
        <div class="hostrow"><span>Avro-style</span><div class="b"><i style="width:${avro / jl * 100}%;background:var(--good)"></i></div><span>${avro} B</span></div>
        <p class="readout">JSON repeats every field name in every record. Tag-based formats replace names with a 1-byte field tag; Avro drops tags too and relies on the schema for order. Numbers become compact variable-length integers.</p>`;
    };
    $$("#s1 input").forEach(i => i.oninput = i.onchange = upd); upd();
  })();

  /* ---------- Evolution drill ---------- */
  drill([
    { q: "Protobuf: add a new optional field `nickname = 7`.", a: "Safe both ways", why: "Old code skips unknown tag 7; new code treats it as missing when reading old data." },
    { q: "Protobuf: add a new REQUIRED field `email = 8`.", a: "Breaks backward", why: "New code would reject old records that lack it. New fields must be optional or defaulted." },
    { q: "Protobuf: rename field 3 from `city` to `hometown`.", a: "Safe both ways", why: "Only the tag goes on the wire; names live in code." },
    { q: "Protobuf: delete optional field 4 and later reuse tag 4 for a new `score` field.", a: "Breaks forward", why: "Old data's tag 4 would be misread as score. Never reuse a tag." },
    { q: "Avro: add a field `country` with default \"IN\".", a: "Safe both ways", why: "Readers with the new schema fill in the default for old data; old readers ignore it." },
    { q: "Avro: add a field `country` with no default.", a: "Breaks backward", why: "A new reader can't fill it in when reading old data." },
    { q: "Change a field from 32-bit to 64-bit integer.", a: "Breaks forward", why: "New code is fine, but old code may truncate large 64-bit values it reads." },
    { q: "Avro: remove a field that has a default.", a: "Safe both ways", why: "Old readers use the default for the missing field." }
  ], ["Safe both ways", "Breaks backward", "Breaks forward"], { q: "#evQ", opts: "#evOpts", note: "#evNote", score: "#evScore", next: "#evNext" });

  /* ---------- Lost field ---------- */
  (() => {
    let busy = false;
    $("#lfRun").onclick = async () => {
      if (busy) return; busy = true; const lg = $("#lfLog"); lg.innerHTML = ""; const keep = $("#lfKeep").checked;
      const steps = [
        ["🆕 New code (v2) writes { name: 'Priya', city: 'Pune', <b>photoUrl: '…/p.jpg'</b> }", ""],
        ["👴 Old code (v1) reads it. v1 doesn't know <b>photoUrl</b>.", ""],
        [keep ? "👴 v1 keeps the unknown field in a side bag while decoding." : "👴 v1 decodes into its model object, which has no photoUrl slot: the field is dropped.", keep ? "hit" : "miss"],
        ["👴 v1 changes city to 'Mumbai' and writes the record back.", ""],
        [keep ? "✅ Stored: { name, city: 'Mumbai', photoUrl } — nothing lost." : "❌ Stored: { name, city: 'Mumbai' } — the user's photo silently disappeared.", keep ? "hit" : "miss"]
      ];
      for (const [t, c] of steps.reverse().reverse()) { log(lg, t, c); await sleep(550); }
      busy = false;
    };
  })();

  SD.flashcards([
    ["Encoding / serialisation", "Turning in-memory data into bytes (and decoding back)."],
    ["Why avoid language-specific formats?", "Language lock-in, security risks on decode, poor versioning."],
    ["JSON weaknesses", "Ambiguous numbers, no binary strings, verbose field names."],
    ["Field tag", "Number identifying a field in Protobuf/Thrift; on the wire instead of the name."],
    ["Adding a field safely", "Make it optional or give it a default; use a new tag."],
    ["Never…", "Reuse a deleted field's tag."],
    ["Avro writer/reader schema", "Data decoded with the writer's schema, resolved into the reader's by field name."],
    ["Backward compatible", "New code reads old data."],
    ["Forward compatible", "Old code reads new data."],
    ["Data outlives code", "Old rows may sit in old formats for years."],
    ["RPC pitfalls", "Timeouts with unknown outcome, retries need idempotence, variable latency."],
    ["Message broker benefits", "Buffering, redelivery, decoupling, fan-out."]
  ]);
  SD.quiz("ddia-4", [
    ["Forward compatibility means…", ["New code reads old data", "Old code reads new data", "Data is encrypted", "Schemas are versioned"], 1, "Old code must ignore new fields."],
    ["In Protobuf, what identifies a field on the wire?", ["Its name", "Its numeric tag", "Its position", "Its type only"], 1, "Names live in code."],
    ["Why must new fields be optional?", ["Smaller bytes", "So new code can read old data that lacks them", "Faster parsing", "For encryption"], 1, "Backward compatibility."],
    ["Avro differs from Protobuf because it…", ["Uses XML", "Has no field tags; resolves writer and reader schemas", "Can't evolve", "Is language-specific"], 1, "Order plus schema."],
    ["Danger of Python pickle for stored data?", ["Too small", "Language lock-in and code execution on decode", "No compression", "Too slow"], 1, "Avoid for long-lived data."],
    ["During rolling upgrades, old code rewriting new records may…", ["Speed up", "Drop unknown fields", "Corrupt the schema registry", "Nothing"], 1, "Preserve unknown fields."],
    ["For services, which usually upgrades first?", ["Clients", "Servers", "Databases", "Brokers"], 1, "So requests must be backward compatible."],
    ["A retried RPC that charges a card twice shows the need for…", ["Compression", "Idempotency", "Avro", "Caching"], 1, "Retries must be safe."],
    ["JSON's number problem?", ["No decimals", "Large integers can lose precision", "Only strings", "No negatives"], 1, "Floats can't hold big ints exactly."],
    ["Which dataflow mode buffers messages when receivers are down?", ["REST", "Message brokers", "Shared files", "DNS"], 1, "Asynchronous delivery."]
  ]);
})();
