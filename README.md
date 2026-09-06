# Flashcards

A local, single-user flashcard study app in the spirit of Quizlet's study modes.
Everything runs in the browser and is stored in IndexedDB. No accounts, no
server, no network.

## Run it

```
npm install
npm run dev
```

Open the printed URL (usually http://localhost:5173). A sample Oceanography
deck is created the first time the app runs.

Other scripts: `npm run build` (production build into `dist/`), `npm run
preview` (serve the build), `npm run lint`.

## What's in it

- **Subjects → Decks → Cards.** Cards have a front, a back and an optional
  image. Add, edit and delete everything in place.
- **Flashcards.** Flip through a deck. `Space` flips, `←`/`→` move, `S`
  toggles shuffle, `R` restarts. Optionally start with the definition side.
- **Learn.** Cards cycle through a queue and you grade each one "Got it" or
  "Still learning". Misses come back two cards later; hits come back five
  cards later until a card has two correct answers in a row, at which point it
  is marked *known* and drops out. Known cards resurface for review on a
  Leitner schedule (1, 3, 7, 14, 30, 60 days); a miss during review sends the
  card back to *learning*.
- **Quiz.** Multiple choice or typed answers generated from the deck, in
  either direction. Answers count toward card progress.
- **Import.** Paste a term/definition list (tab, comma or custom separator,
  Quizlet export format works as-is) or upload a two-column CSV.
- **Export.** Download any deck as CSV, or export the whole database as a
  JSON backup from the Subjects page and restore it later.
- **Stats.** Per-deck known / learning / new counts, accuracy, cards due for
  review, and a session history.

## Generate questions from notes

"Generate from notes" (in the header, or from any deck page) takes plain-text
class notes and produces multiple-choice and short-answer questions. You can
edit them, take them as a test, and turn any of them into cards in a deck.

This is the one feature that needs a language model. It uses a local model
through [Ollama](https://ollama.com), so nothing leaves your machine:

1. Install Ollama and pull a model, e.g. `ollama pull llama3.1` (any instruct
   model works; larger models write better questions).
2. Open **Settings** in the app, check the connection, and pick the model.

Ollama accepts requests from localhost by default. If you serve this app from
a different host, set `OLLAMA_ORIGINS` to that origin when starting Ollama.
Very long notes (over 60,000 characters) are refused; split them up.

## Where the data lives

In the browser's IndexedDB for this origin. Clearing site data removes it, so
use the JSON backup export now and then. Data is not shared between browsers
or devices.

If access from other devices on the home network is ever wanted, the storage
layer (`src/db/`) is the only part that would change: swap Dexie for a small
local API in front of SQLite. That is a deliberate decision to make later,
not something this version does.

## Project layout

```
src/
  ai/          notes-to-questions: settings, prompt, output schema, providers
  db/          Dexie schema, seed data, study-state logic, data helpers
  lib/         import/export parsing, backup, image resizing, formatting
  hooks/       live deck data, keyboard shortcuts
  components/  shared UI pieces
  pages/       one component per route
```
