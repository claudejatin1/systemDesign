// Notes: low-level design labs.
(() => {
  const CH = "notes-lld";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NS = "http://www.w3.org/2000/svg";
  const svgEl = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const log = (box, html, cls = "") => { const d = document.createElement("div"); d.className = cls; d.innerHTML = html; box.prepend(d); while (box.children.length > 60) box.lastChild.remove(); };
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  SD.initChapter(CH);

  // generic multiple-choice drill
  const drill = (items, opts, ids) => {
    let order = shuffle(items), i = 0, right = 0, seen = 0, answered = false;
    const show = () => {
      const it = order[i % order.length]; answered = false;
      $(ids.q).innerHTML = it.q; $(ids.note).textContent = "";
      $(ids.opts).innerHTML = opts.map(o => `<button class="btn">${o}</button>`).join("");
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

  /* ---------- SOLID drill ---------- */
  drill([
    { q: "class Report {\n  String build() { ... }\n  void saveToDisk() { ... }\n  void emailTo(String who) { ... }\n}", a: "Single responsibility", why: "Building, saving and emailing are three reasons to change. Split into Report, ReportRepository, ReportMailer." },
    { q: "double fee(String type) {\n  if (type.equals(\"card\")) return 2.0;\n  else if (type.equals(\"upi\")) return 0.0;\n  else if (type.equals(\"wallet\")) return 1.0;\n  // add new types here...\n}", a: "Open/closed", why: "Every new type edits this method. Use a PaymentMethod interface with its own fee()." },
    { q: "class Rectangle { void setWidth(int w); void setHeight(int h); }\nclass Square extends Rectangle {\n  void setWidth(int w) { super.setWidth(w); super.setHeight(w); }\n}", a: "Liskov substitution", why: "Code expecting a Rectangle breaks when width and height change together. Square shouldn't extend Rectangle here." },
    { q: "interface Worker { void code(); void attendMeetings(); void cookLunch(); }\nclass Robot implements Worker {\n  void cookLunch() { throw new UnsupportedOperationException(); }\n}", a: "Interface segregation", why: "Clients are forced to implement methods they don't need. Split into smaller interfaces." },
    { q: "class OrderService {\n  private MySqlOrderRepo repo = new MySqlOrderRepo();\n  void place(Order o) { repo.save(o); }\n}", a: "Dependency inversion", why: "High-level logic is welded to a concrete database. Depend on an OrderRepo interface and inject it." },
    { q: "class Bird { void fly() { ... } }\nclass Ostrich extends Bird {\n  void fly() { throw new IllegalStateException(\"can't fly\"); }\n}", a: "Liskov substitution", why: "An Ostrich can't stand in for a Bird. Model flying as a separate capability (FlyingBird)." },
    { q: "class User {\n  void register() { ... }\n  String renderProfileHtml() { ... }\n  void writeAuditLog() { ... }\n}", a: "Single responsibility", why: "Domain logic, presentation and logging are mixed together." }
  ], ["Single responsibility", "Open/closed", "Liskov substitution", "Interface segregation", "Dependency inversion"], { q: "#soCode", opts: "#soOpts", note: "#soNote", score: "#soScore", next: "#soNext" });

  /* ---------- Pattern drill ---------- */
  drill([
    { q: "Users can pay by card, UPI or wallet, and new methods keep being added.", a: "Strategy", why: "Each payment method is an interchangeable algorithm behind one interface." },
    { q: "When a stock price changes, every watching app and widget must update.", a: "Observer", why: "Subscribers register and get notified on change." },
    { q: "Build a complex HTTP request with many optional headers, params and body.", a: "Builder", why: "Step-by-step construction with readable chained calls." },
    { q: "Our app needs a third-party SMS SDK whose methods don't match our Notifier interface.", a: "Adapter", why: "Wrap the SDK so it looks like a Notifier." },
    { q: "Add milk, sugar and whipped cream to a coffee in any combination, each changing price.", a: "Decorator", why: "Each add-on wraps the beverage and adds cost." },
    { q: "An elevator behaves differently when idle, moving up, moving down or under maintenance.", a: "State", why: "Each state is an object with its own behaviour and transitions." },
    { q: "Exactly one configuration manager must exist across the whole application.", a: "Singleton", why: "One shared instance with a global access point." },
    { q: "A text editor needs undo/redo for every action.", a: "Command", why: "Each action is an object with execute() and undo()." },
    { q: "Create the right notification object (email, SMS, push) from a type string.", a: "Factory", why: "A factory hides which concrete class gets instantiated." },
    { q: "An ATM dispenses ₹2000 notes, then passes the remainder to ₹500, then ₹100 handlers.", a: "Chain of responsibility", why: "Each handler deals with what it can and passes the rest on." }
  ], ["Strategy", "Observer", "Builder", "Adapter", "Decorator", "State", "Singleton", "Command", "Factory", "Chain of responsibility"], { q: "#ptScen", opts: "#ptOpts", note: "#ptNote", score: "#ptScore", next: "#ptNext" });

  /* ---------- Vending state machine ---------- */
  (() => {
    const ST = { idle: [80, 85, "Idle"], coin: [320, 85, "Has coin"], disp: [560, 85, "Dispensing"], sold: [320, 150, "Sold out"] };
    let state = "idle", stock = 3;
    const svg = $("#vmSvg");
    const draw = msg => {
      svg.innerHTML = "";
      const ed = [["idle", "coin", "insert coin"], ["coin", "idle", "refund"], ["coin", "disp", "select"], ["disp", "idle", "done"]];
      ed.forEach(([a, b, l], k) => {
        const [x1, y1] = ST[a], [x2, y2] = ST[b], off = (a === "coin" && b === "idle") ? 18 : (a === "disp" && b === "idle") ? -40 : -10;
        svgEl("path", { d: `M${x1} ${y1} Q${(x1 + x2) / 2} ${y1 + off * 2} ${x2} ${y2}`, class: "edge" }, svg);
        svgEl("text", { x: (x1 + x2) / 2, y: y1 + off + 4, "text-anchor": "middle", "font-size": 11, fill: "var(--muted)" }, svg).textContent = l;
      });
      Object.entries(ST).forEach(([k, [x, y, l]]) => {
        const g = svgEl("g", { class: "node" + (k === state ? " hot" : "") }, svg);
        svgEl("rect", { x: x - 55, y: y - 16, width: 110, height: 32, rx: 9 }, g);
        svgEl("text", { x, y: y + 4, "text-anchor": "middle" }, g).textContent = l;
      });
      $("#vmNote").innerHTML = `${msg}<br><span class="readout">State: <b>${ST[state][2]}</b> · stock: ${stock}</span>`;
    };
    $("#vmCoin").onclick = () => { if (state === "idle") { state = "coin"; draw("Coin accepted."); } else if (state === "sold") draw("Sold out: coin returned. The SoldOut state ignores coins."); else draw(`Can't insert a coin while in <b>${ST[state][2]}</b>.`); };
    $("#vmPick").onclick = async () => {
      if (state !== "coin") return draw(state === "idle" ? "Insert a coin first. The Idle state rejects selections." : "Not now.");
      state = "disp"; stock--; draw("Dispensing your snack…"); await sleep(900);
      state = stock > 0 ? "idle" : "sold"; draw(stock > 0 ? "Enjoy! Back to Idle." : "That was the last one → Sold out.");
    };
    $("#vmRefund").onclick = () => { if (state === "coin") { state = "idle"; draw("Coin refunded."); } else draw("Nothing to refund."); };
    $("#vmEmpty").onclick = () => { stock = stock ? 0 : 3; state = stock ? "idle" : "sold"; draw(stock ? "Restocked." : "Stock removed."); };
    draw("Each state object decides how to react to each event. That's the State pattern.");
  })();

  /* ---------- Race condition ---------- */
  (() => {
    $("#rcRun").onclick = () => {
      const lock = $("#rcLock").checked, lg = $("#rcLog"); lg.innerHTML = "";
      let count = 0, lost = 0, shown = 0;
      for (let i = 0; i < 1000; i++) {
        if (lock || Math.random() > 0.18) { count += 2; continue; }
        const read = count; count = read + 1; lost++;
        if (shown++ < 4) log(lg, `T1 reads ${read}, T2 reads ${read}, T1 writes ${read + 1}, T2 writes ${read + 1} → one increment lost`, "miss");
      }
      if (lock) log(lg, "Each thread locks, reads, adds, writes, unlocks. No interleaving inside the critical section.", "hit");
      $("#rcGot").textContent = count; $("#rcLost").textContent = 2000 - count;
    };
  })();

  /* ---------- Problems ---------- */
  (() => {
    const P = [
      ["🅿️ Parking lot", "Easy", "ParkingLot, Level, Spot, Vehicle (subtypes), Ticket, FeeStrategy, Gate", "Strategy (fees), Singleton (lot), Factory (vehicles)", "Two cars racing for the last spot; matching vehicle to spot size."],
      ["🥤 Vending machine", "Easy", "VendingMachine, Inventory, Product, Coin/Note, State classes", "State", "Valid transitions; change-making; refunds on failure."],
      ["📝 Logging framework", "Easy", "Logger, LogLevel, Appender (console/file/db), Formatter", "Singleton, Chain of responsibility, Strategy", "Thread-safe writes; filtering by level per appender."],
      ["🚦 Traffic signal", "Easy", "Intersection, Signal, Light, Timer, Controller", "State, Observer", "Coordinating directions; emergency vehicle override."],
      ["🗂 LRU cache", "Medium", "LRUCache, Node, doubly linked list + hash map", "–", "O(1) get/put; thread safety; eviction order."],
      ["🛗 Elevator system", "Medium", "ElevatorSystem, Elevator, Request, Direction, Dispatcher", "State, Strategy (scheduling)", "Choosing which car serves a request; avoiding starvation."],
      ["❌⭕ Tic-tac-toe", "Medium", "Game, Board, Player, Move, WinChecker", "Strategy (AI player)", "O(1) win detection with row/column/diagonal counters."],
      ["📣 Pub-sub system", "Medium", "Broker, Topic, Publisher, Subscriber, Message", "Observer", "Delivery guarantees; slow subscribers; ordering per topic."],
      ["🏧 ATM", "Medium", "ATM, Card, Account, Transaction, CashDispenser, Bank", "State, Chain of responsibility", "Atomic withdraw; dispensing notes; session timeout."],
      ["🎟 Concert/movie booking", "Hard", "Show, Venue/Screen, Seat, Booking, Payment, SeatLock", "Strategy (pricing), Observer", "Two users picking the same seat: temporary locks with expiry."],
      ["💸 Splitwise", "Hard", "User, Group, Expense, Split (equal/exact/percent), BalanceSheet", "Strategy (split types)", "Simplifying debts to the fewest transfers."],
      ["♟ Chess", "Hard", "Game, Board, Cell, Piece (subtypes), Move, Player", "Strategy/polymorphism for moves", "Validating moves, check/checkmate, castling and en passant."],
      ["🚕 Ride sharing", "Hard", "Rider, Driver, Trip, Location, Matcher, FareStrategy", "Strategy, Observer, State (trip)", "Matching nearby drivers; trip lifecycle; surge pricing."],
      ["🍔 Food delivery", "Hard", "Restaurant, Menu, Order, Cart, DeliveryAgent, Payment", "State (order), Observer, Strategy", "Order lifecycle and assignment of delivery agents."]
    ];
    const g = $("#prGrid");
    g.innerHTML = P.map(([n, d], i) => `<div class="pane" data-i="${i}"><b>${n}</b><br><span class="tag">${d}</span></div>`).join("");
    $$(".pane", g).forEach(e => e.onclick = () => {
      $$(".pane", g).forEach(x => x.classList.toggle("on", x === e));
      const [n, , cls, pat, hard] = P[+e.dataset.i];
      $("#prNote").innerHTML = `<b>${n}</b><br>Core classes: ${cls}<br>Patterns: ${pat}<br>Tricky part: ${hard}`;
    });
  })();

  SD.flashcards([
    ["Encapsulation", "Private state, public behaviour."],
    ["Polymorphism", "Same call, behaviour picked by the object's real type."],
    ["Aggregation vs composition", "Aggregation: parts live on their own. Composition: parts die with the whole."],
    ["SRP", "One reason to change per class."],
    ["Open/closed", "Extend with new classes rather than editing old ones."],
    ["Liskov", "Subtypes must be usable anywhere the parent is."],
    ["Dependency inversion", "Depend on interfaces; inject implementations."],
    ["Strategy", "Swap algorithms behind one interface."],
    ["Observer", "Notify subscribers of changes."],
    ["Decorator", "Wrap to add behaviour without subclass explosion."],
    ["State", "Object behaviour depends on a state object; transitions are explicit."],
    ["Builder", "Readable step-by-step construction of complex objects."],
    ["Race condition", "Outcome depends on thread timing; protect critical sections."],
    ["Deadlock prevention", "Acquire locks in a fixed global order, or use timeouts."],
    ["LLD answer order", "Requirements → objects → class diagram → flow → patterns → concurrency → code."]
  ]);

  SD.quiz(CH, [
    ["Hiding fields behind methods is…", ["Inheritance", "Encapsulation", "Polymorphism", "Aggregation"], 1, "Control how state changes."],
    ["A House and its Rooms (rooms can't exist without it) is…", ["Association", "Composition", "Aggregation", "Dependency"], 1, "Lifetimes are tied."],
    ["Adding a new shape requires editing a switch statement. Which principle is broken?", ["SRP", "Open/closed", "ISP", "DIP"], 1, "Extend, don't modify."],
    ["Which pattern adds toppings to a pizza dynamically?", ["Singleton", "Decorator", "Facade", "Iterator"], 1, "Wrap to add behaviour and cost."],
    ["Which pattern fits an order moving through placed → packed → shipped?", ["Adapter", "State", "Prototype", "Bridge"], 1, "Behaviour per lifecycle state."],
    ["A simple single entry point to a complex subsystem is a…", ["Proxy", "Facade", "Composite", "Visitor"], 1, "Hide the mess."],
    ["Two threads both do count++ without a lock. What can happen?", ["Nothing", "Lost updates", "Deadlock always", "Faster code"], 1, "Read-modify-write races."],
    ["Best way to prevent deadlock?", ["More threads", "Take locks in a consistent order", "Remove all locks", "Sleep randomly"], 1, "No circular wait."],
    ["Which diagram shows calls between objects over time?", ["Class", "Sequence", "Use case", "Deployment"], 1, "Lifelines and messages."],
    ["Two users try to book the same seat. A good fix?", ["Ignore it", "A temporary seat lock with expiry and atomic booking", "Book both", "Cache the seat map"], 1, "Classic booking concurrency."]
  ]);
})();
