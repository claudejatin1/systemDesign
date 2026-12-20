// Shared helpers: theme toggle and progress tracking (stored in localStorage).
(function () {
  const KEY = "sd-study-progress-v1";
  const THEME = "sd-study-theme";

  const Progress = {
    all() {
      try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
    },
    save(data) { localStorage.setItem(KEY, JSON.stringify(data)); },
    chapter(id) { return this.all()[id] || { sections: {}, quiz: null }; },
    setSection(chapterId, sectionId, done) {
      const data = this.all();
      const ch = data[chapterId] || { sections: {}, quiz: null };
      if (done) ch.sections[sectionId] = true; else delete ch.sections[sectionId];
      data[chapterId] = ch; this.save(data);
    },
    setQuiz(chapterId, score, total) {
      const data = this.all();
      const ch = data[chapterId] || { sections: {}, quiz: null };
      ch.quiz = { score, total, at: Date.now() };
      data[chapterId] = ch; this.save(data);
    },
    percent(chapterId, totalSections) {
      const n = Object.keys(this.chapter(chapterId).sections).length;
      return totalSections ? Math.round((n / totalSections) * 100) : 0;
    },
    reset() { localStorage.removeItem(KEY); }
  };

  function applyTheme(t) {
    if (t) document.documentElement.setAttribute("data-theme", t);
    else document.documentElement.removeAttribute("data-theme");
  }
  applyTheme(localStorage.getItem(THEME));

  document.addEventListener("DOMContentLoaded", () => {
    const btn = document.getElementById("themeBtn");
    if (btn) {
      btn.addEventListener("click", () => {
        const cur = document.documentElement.getAttribute("data-theme") ||
          (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
        const next = cur === "dark" ? "light" : "dark";
        localStorage.setItem(THEME, next); applyTheme(next);
      });
    }
  });

  // Shared chapter-page wiring: table of contents, "mark as done", reading bar, mobile menu.
  function initChapter(chapterId) {
    const $ = (s) => document.querySelector(s);
    const $$ = (s) => [...document.querySelectorAll(s)];
    const lessons = $$("section.lesson[data-title]");
    const tocList = $("#tocList");
    lessons.forEach((s, i) => {
      const li = document.createElement("li");
      li.innerHTML = `<a href="#${s.id}" data-id="${s.id}"><span class="chk">${i + 1}</span>${s.dataset.title}</a>`;
      tocList.appendChild(li);
    });
    function refresh() {
      const done = Progress.chapter(chapterId).sections;
      $$(".toc a[data-id]").forEach(a => {
        const ok = !!done[a.dataset.id];
        a.classList.toggle("complete", ok);
        a.querySelector(".chk").textContent = ok ? "✓" : (lessons.findIndex(s => s.id === a.dataset.id) + 1);
      });
      $$(".mark-done").forEach(b => {
        const ok = !!done[b.dataset.sec];
        b.classList.toggle("done", ok);
        b.textContent = ok ? "✓ Done" : "Mark as done";
      });
      $("#chapterPill").textContent = `${Progress.percent(chapterId, lessons.length)}% complete`;
    }
    $$(".mark-done").forEach(b => b.addEventListener("click", () => {
      Progress.setSection(chapterId, b.dataset.sec, !Progress.chapter(chapterId).sections[b.dataset.sec]);
      refresh();
    }));
    refresh();
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) $$(".toc a").forEach(a => a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id));
      });
    }, { rootMargin: "-40% 0px -55% 0px" });
    $$("section.lesson").forEach(s => io.observe(s));
    addEventListener("scroll", () => {
      const h = document.documentElement;
      $("#readBar").style.width = (h.scrollTop / (h.scrollHeight - h.clientHeight)) * 100 + "%";
    }, { passive: true });
    $("#tocToggle").addEventListener("click", () => $("#toc").classList.toggle("open"));
    $$(".toc a").forEach(a => a.addEventListener("click", () => $("#toc").classList.remove("open")));
  }

  // Flashcards widget: expects #fc, #fcFront, #fcBack, #fcPrev, #fcNext, #fcShuffle, #fcPos, #flashcards.
  function flashcards(cards) {
    const $ = (s) => document.querySelector(s);
    let i = 0;
    const fc = $("#fc");
    const show = () => {
      fc.classList.remove("flipped");
      setTimeout(() => { $("#fcFront").textContent = cards[i][0]; $("#fcBack").textContent = cards[i][1]; }, 150);
      $("#fcPos").textContent = `${i + 1} / ${cards.length}`;
    };
    fc.onclick = () => fc.classList.toggle("flipped");
    $("#fcPrev").onclick = () => { i = (i - 1 + cards.length) % cards.length; show(); };
    $("#fcNext").onclick = () => { i = (i + 1) % cards.length; show(); };
    $("#fcShuffle").onclick = () => { cards = cards.sort(() => Math.random() - .5); i = 0; show(); };
    document.addEventListener("keydown", e => {
      const r = $("#flashcards").getBoundingClientRect();
      if (r.top > innerHeight || r.bottom < 0 || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
      if (e.key === " ") { e.preventDefault(); fc.classList.toggle("flipped"); }
      if (e.key === "ArrowRight") $("#fcNext").click();
      if (e.key === "ArrowLeft") $("#fcPrev").click();
    });
    $("#fcFront").textContent = cards[0][0]; $("#fcBack").textContent = cards[0][1]; $("#fcPos").textContent = `1 / ${cards.length}`;
  }

  // Quiz widget: Q = [[question, [options], correctIndex, explanation], ...]; expects #quizBox, #quizScore, #quizRetry.
  function quiz(chapterId, Q) {
    const $ = (s, r = document) => r.querySelector(s);
    const $$ = (s, r = document) => [...r.querySelectorAll(s)];
    let answered = 0, score = 0;
    function build() {
      answered = 0; score = 0; $("#quizScore").textContent = "";
      $("#quizBox").innerHTML = Q.map((q, i) => `<div class="quiz-q" data-i="${i}"><p class="q">${i + 1}. ${q[0]}</p>${q[1].map((o, j) => `<button class="btn opt" data-j="${j}">${o}</button>`).join("")}<p class="explain">💡 ${q[3]}</p></div>`).join("");
      $$(".quiz-q").forEach(box => {
        const q = Q[+box.dataset.i];
        $$(".opt", box).forEach(b => b.onclick = () => {
          if (box.classList.contains("answered")) return;
          box.classList.add("answered");
          const j = +b.dataset.j;
          $$(".opt", box)[q[2]].classList.add("right");
          if (j !== q[2]) b.classList.add("wrong"); else score++;
          answered++;
          if (answered === Q.length) {
            const prev = Progress.chapter(chapterId).quiz;
            if (!prev || score >= prev.score) Progress.setQuiz(chapterId, score, Q.length);
            $("#quizScore").textContent = `Score: ${score}/${Q.length} ${score === Q.length ? "🏆 Perfect!" : score >= 7 ? "🎉 Nice work!" : "📖 Review the labs and try again."}`;
          } else $("#quizScore").textContent = `${answered}/${Q.length} answered`;
        });
      });
    }
    $("#quizRetry").onclick = build;
    build();
  }

  // ---------- PWA: service worker, install button, offline badge ----------
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }
  let deferredPrompt = null;
  window.addEventListener("beforeinstallprompt", e => {
    e.preventDefault(); deferredPrompt = e;
    const b = document.getElementById("installBtn"); if (b) b.classList.add("show");
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    const b = document.getElementById("installBtn"); if (b) b.classList.remove("show");
  });
  document.addEventListener("DOMContentLoaded", () => {
    const b = document.getElementById("installBtn");
    if (b) b.addEventListener("click", async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      deferredPrompt = null; b.classList.remove("show");
    });
    const setOffline = () => document.body.classList.toggle("offline", !navigator.onLine);
    addEventListener("online", setOffline); addEventListener("offline", setOffline); setOffline();
  });

  window.SD = { Progress, initChapter, flashcards, quiz };
})();
