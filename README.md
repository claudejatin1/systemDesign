# System Design Studio

An interactive, chapter-by-chapter study app for system design interviews. It follows the chapter structure of *System Design Interview: An Insider's Guide* (Vol. 1); explanations, labs and quizzes are written from scratch.

Open `index.html` in a browser. No build step, no dependencies. Progress and quiz scores are saved in your browser's localStorage.

- `index.html` – home page and chapter list
- `chapter-1.html` – Scale from zero to millions of users (12 lessons, 8 interactive labs, flashcards, quiz)
- `chapter-2.html` – Back-of-the-envelope estimation (9 lessons, 8 interactive labs, flashcards, quiz)
- `chapter-3.html` – A framework for system design interviews (7 lessons, 7 labs, flashcards, quiz)
- `chapter-4.html` – Design a rate limiter (10 lessons, 9 labs, flashcards, quiz)
- `chapter-5.html` – Design consistent hashing (7 lessons, 6 labs, flashcards, quiz)
- `chapter-6.html` – Design a key-value store (10 lessons, 9 labs, flashcards, quiz)
- `chapter-7.html` – Design a unique ID generator (7 lessons, 7 labs, flashcards, quiz)
- `chapter-8.html` – Design a URL shortener (8 lessons, 8 labs, flashcards, quiz)
- `chapter-9.html` – Design a web crawler (7 lessons, 6 labs, flashcards, quiz)
- `chapter-10.html` – Design a notification system (7 lessons, 6 labs, flashcards, quiz)
- `chapter-11.html` – Design a news feed system (6 lessons, 6 labs, flashcards, quiz)
- `chapter-12.html` – Design a chat system (7 lessons, 7 labs, flashcards, quiz)
- `chapter-13.html` – Design a search autocomplete system (6 lessons, 6 labs, flashcards, quiz)
- `chapter-14.html` – Design YouTube (7 lessons, 6 labs, flashcards, quiz)
- `chapter-15.html` – Design Google Drive (7 lessons, 6 labs, flashcards, quiz)
- `chapter-16.html` – The learning continues (patterns recap, mock interview generator, matching game, progress dashboard, reading list)
- `assets/` – shared styles and scripts

## Notes

- `notes-fundamentals.html` – System design fundamentals (topics from the System Design Primer, rewritten)
- `notes-lld.html` – Low-level design: OOP, SOLID, design patterns, UML, concurrency, LLD problems (topics from awesome-low-level-design)
- `notes-interview-prep.html` – Interview prep playbook: plans, resume, outreach, OAs, coding patterns, behavioural, offers (topics from FAANG Interview Prep)

## Mobile & offline (PWA)

The site is responsive and installable as an app (Add to Home Screen / Install). `sw.js` precaches every page so it works offline; bump `VERSION` in `sw.js` (and the `?v=` asset query strings) whenever files change.
