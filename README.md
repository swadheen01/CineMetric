# CineMetric: Multi-Source Movie Finder & TrueScore Engine

A client-side movie discovery app. It combines **IMDb**, **Rotten Tomatoes** and **Metacritic** into one weighted
**TrueScore**, and you can re-weight that score toward audiences or critics in real time.

It is built with **vanilla HTML5, CSS3 and ES-module JavaScript**, with no frameworks, no build step and no backend.
Films come from **TMDB** (every film, updated daily) with ratings from **OMDb**. A bundled set of 66 top-rated films
stands in automatically when the online catalogue isn't configured or can't be reached.

> Web Development course project · Swadheen Islam Robi · Leading University, Sylhet

---

## Run it

ES modules don't load from `file://`, so serve the folder over http:

```bash
npm start            # zero-dependency dev server → http://localhost:5173
```

VS Code's **Live Server** extension works too.

### API keys (one-time, site owner only)

Visitors never see any setup. To switch on the full online catalogue, create `js/config.local.js`:

```js
export const TMDB_KEY = "your TMDB API key";   // https://www.themoviedb.org/settings/api
export const OMDB_KEY = "your OMDb API key";   // https://www.omdbapi.com/apikey.aspx (free tier)
```

This file is listed in `.gitignore`, so keys are never committed. Without it the site runs fully offline on the
bundled films (posters and fonts are stored in the project). See `js/config.js` for details.

| Command | What it does |
|---|---|
| `npm start` | Static dev server (`tools/serve.mjs`) |
| `npm test` | Runs the test suite in Node (37 tests). You can also open `/tests/` in the browser. |
| `npm run assets` | Re-downloads posters and fonts and regenerates `js/posters.js` |
| `npm run audit` | Regenerates `docs/DATA_AUDIT.md` from the dataset |

Requires Node 18+ only for these tooling scripts. The app itself is plain static files.

---

## Features

**TrueScore engine**
- Normalizes every source to 0–10 (IMDb as-is, RT % ÷ 10, Metacritic ÷ 10).
- Three live weighting modes: **Balanced** 40/30/30, **Audience** 60/20/20, **Critics** 20/40/40. When you switch,
  every film is re-scored and the grid **animates to its new order** (View Transitions API).
- **Honest handling of missing data.** Many Bengali and Hindi films have no RT or Metacritic score. Instead of inventing
  one, the engine shares the missing weight among the sources that exist, and the UI shows "1 of 3 sources" with a full explanation.
- **Audience vs critics divergence.** Films where the two sides disagree by 1.5+ points get an *Audience pick* or
  *Critics' pick* badge.

**Discovery**
- Multi-select genre pills with **Match any / Match all**, and live per-genre result counts
- Minimum TrueScore slider (5.0–9.5, step 0.1). At its floor it means "any score".
- Runtime buckets: Short (<100), Standard (100–120), Epic (>120)
- Language filter: English, Bengali, Hindi, Korean, Spanish, Japanese
- Search any film. Results rank by **best match** (like IMDb), and you can re-sort them by any score. `/` focuses the search box.
- Sort by TrueScore, IMDb, Rotten Tomatoes, Metacritic, runtime, release year or popularity. Missing values always sort last.
- Loads 20 films at a time with **Show more films**. Ratings are cached in the browser for 7 days.
- Removable active-filter chips, one-click reset, and an empty state that suggests the nearest wider search

**Interaction**
- **Detail view:** a score breakdown (raw → normalized → weight → points contributed), the film's score under all three modes
  (click one to re-rank the catalogue), an audience vs critics meter, and a YouTube trailer search link
- **Surprise me:** a slot-machine style shuffle reel that picks from the *current filtered results* and never repeats the last pick
- **Watchlist:** stored in localStorage, with a count badge, a dedicated view, **Undo** on remove, and sync across browser tabs
- **Shareable URLs:** filters, sort, mode and view live in the query string, so back/forward and bookmarks work
  (e.g. `?genres=Horror,Thriller&min=7.5&lang=Korean&mode=critics`)

**Accounts** (front-end only for now; the backend comes later)
- Sign in, register, email verification, forgot password and reset password pages in `account/`
- Passwords are hashed with PBKDF2 in a demo service (`js/auth/auth-service.js`) that the real API will replace

**Quality**
- Accessible: semantic landmarks, native `<dialog>` with focus return, `aria-pressed` toggles, live result count,
  a skip link, visible focus rings, a modal filter drawer on mobile (`inert` background) and full `prefers-reduced-motion` support
- Responsive from 360px to wide desktop: sticky sidebar on desktop, slide-in drawer below 1024px
- Robust: corrupted or disabled localStorage and invalid URL params fall back to defaults instead of crashing

---

## Architecture

```
index.html            semantic shell, icon sprite, dialogs
account/              sign-in, register, verify-email, forgot- and reset-password pages
css/
  tokens.css          design tokens: colour, type scale, spacing, motion, @font-face
  base.css            reset, typography, focus, utilities
  layout.css          header, shell, sidebar/drawer, grid, breakpoints
  components.css      buttons, pills, slider, score ring, card, dialogs, toasts
  forms.css · auth.css account pages and form controls
js/
  config.js           where API keys go (empty in the repo; real keys live in git-ignored config.local.js)
  live/               online catalogue: tmdb.js · omdb.js · catalog.js (paging, caching, fallback) · keys.js
  auth/               demo auth service, validation, form helpers, account menu, one script per account page
  movies.js           curated dataset (66 films) + DATA_AS_OF
  posters.js          generated manifest of local poster files
  scoring.js          PURE: normalize, trueScore, divergence, presets
  filters.js          PURE: filter, sort, facet counts, active-filter list
  state.js            store + URL ⇄ state + persistence
  storage.js          safe, versioned localStorage wrapper
  render.js           templates, generated poster art, keyed grid reconciliation
  dialogs.js          detail view, spotlight, toasts
  app.js              controller: events → state → render
tests/                suite.js (shared) · index.html (browser) · run.mjs (Node)
tools/                serve.mjs · fetch-assets.mjs · audit-sheet.mjs
docs/DATA_AUDIT.md    rating verification checklist
```

**Data flow:** `event → update(patch) → store → render()`, with URL sync and localStorage persistence running as side effects.
All the logic (scoring, filtering, sorting, URL parsing) is in **pure functions with no DOM access**, which is why it can
be tested in Node.

> The proposal named three JS files. They are all still here with the same roles. `app.js` was split into focused modules so that no file mixes concerns.

### The TrueScore formula

```
TrueScore = Σ wᵢ · normᵢ / Σ wᵢ      (summed over the sources that have a score)
```

With all three sources present this reduces to the proposal's formula, e.g. Balanced = 0.4·IMDb + 0.3·RT + 0.3·MC.

**Known behaviour:** a film with very few sources can rank high in one mode. *Andhadhun*, for example, has IMDb 8.2 and RT 100%
(from a small number of reviews) but no Metacritic score, so in Critics mode its RT score carries most of the weight. This is the
intended, transparent result of the rule. The source-coverage badge and the breakdown panel make it visible rather than hiding it.

---

## Data

With API keys configured, films and ratings come live from TMDB and OMDb. The bundled `js/movies.js` holds 66 films across 6 languages and 8 genres. It deliberately includes films that audiences and critics disagree on, so
that switching modes visibly changes the ranking. **Ratings must be checked by hand before submission.** Use the checklist in
[docs/DATA_AUDIT.md](docs/DATA_AUDIT.md).

Posters are low-resolution images from each film's Wikipedia article, used for non-commercial educational purposes. If a poster is
missing or fails to load, the app shows a generated typographic poster instead of a broken image.

Fonts: [Inter](https://rsms.me/inter/) and [Fraunces](https://fonts.google.com/specimen/Fraunces) (SIL Open Font License), self-hosted.
