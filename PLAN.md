# CineMetric: Build Plan

> **Status (2026-12-17):** Phases 1–9 are built and checked in a headless browser: no console errors, no external requests,
> and 33/33 tests pass. Phase 2 still needs the **hand audit of the ratings** (`docs/DATA_AUDIT.md`). Phase 10 (deploy and README
> screenshots) is still to do.

Source: `CineMetric_Project_Proposal.pdf`. The constraints in that proposal still apply: vanilla HTML5/CSS3/ES6+, no frameworks, no backend, a local dataset of 50+ real films, and localStorage. This plan meets every feature in the proposal and builds it to a production standard.

---

## 1. What makes it "premium"

These rules hold for the whole build:

1. **Pure logic with no DOM, kept apart from rendering.** Scoring, filtering and sorting are pure functions, so they can be tested and demonstrated on their own.
2. **One state object is the source of truth.** Each UI change goes through `setState(patch)` → derive the results → render. There are no scattered DOM reads such as `if (checkbox.checked)` inside the logic.
3. **Correct data.** Every rating can be traced to a source and an "as of" date. Missing scores are handled honestly and never faked.
4. **It works offline.** Posters and fonts are stored locally, and nothing loads from a CDN. The live demo cannot fail because of Wi-Fi.
5. **Accessible by default.** Keyboard navigation works everywhere, the dialogs manage focus, live regions announce result counts, AA contrast is met, and `prefers-reduced-motion` is respected.
6. **A deliberate visual system.** Design tokens set colour, spacing, type and motion. There are no magic numbers in the CSS.

---

## 2. Things the proposal leaves open (and how this plan settles them)

| Issue | Decision |
|---|---|
| **Missing scores.** Many Bengali, Hindi and some Korean or Japanese films have **no Metacritic or RT score.** | Store missing scores as `null`. TrueScore **renormalizes the weights over the sources that exist**, so with no Metacritic, Balanced becomes 40/30 → 57/43. Cards show a "2 of 3 sources" coverage marker. This is the most important correctness decision in the project. |
| The "Maximum Runtime" filter includes *Epic (> 120)*, which is a minimum, not a maximum | Name the control **Runtime** and use buckets: All / Short (<100) / Standard (100–120) / Epic (>120). Document the bucket edges. |
| Section 4.2 lists "Newest Release Year" but the master prompt leaves it out | Include it. Section 4 is the spec. |
| ES modules (`import`) do **not** work over `file://` | Run with VS Code **Live Server** or `npx serve`, which works offline. Note this in the README. |
| Poster URLs hotlinked from TMDB/IMDb break and need a network | Download posters into `assets/posters/{id}.webp` (about 300px wide, about 25 KB each). The generated SVG fallback still applies. |
| "Surprise Me" on an empty result set | Disable the button and give a tooltip that explains why. |

---

## 3. Architecture

```
cinemetric/
├── index.html
├── README.md                 # run instructions, features, data sources, screenshots
├── assets/
│   ├── posters/              # local webp posters, named by movie id
│   ├── fonts/                # self-hosted woff2 fonts
│   └── icons.svg             # SVG sprite (bookmark, search, dice, close, star…)
├── css/
│   ├── tokens.css            # design tokens (colour, type scale, spacing, radius, motion)
│   ├── base.css              # reset, typography, focus rings, utilities
│   ├── layout.css            # app shell, sidebar, grid, responsive breakpoints
│   └── components.css        # card, pill, slider, score ring, dialog, toast, badge
├── js/
│   ├── movies.js             # data (export const MOVIES, DATA_AS_OF)
│   ├── scoring.js            # PURE: normalize, trueScore, presets, divergence
│   ├── filters.js            # PURE: filterMovies(movies, filters), sortMovies(list, key)
│   ├── state.js              # store: state, setState, subscribe; URL + localStorage sync
│   ├── storage.js            # safe localStorage wrapper (versioned keys, try/catch)
│   ├── render.js             # card/grid/empty-state templates, DOM diffing by id
│   ├── dialogs.js            # detail modal + Surprise Me spotlight (<dialog>)
│   └── app.js                # entry point: wire events → state → render
└── tests/
    └── index.html            # browser test runner with assertions for scoring.js and filters.js
```

> The proposal names three JS files. This layout **extends** them: `movies.js`, `scoring.js` and `app.js` are still there with the same jobs, and app.js is split so that no single file grows past about 600 lines. If the course needs exactly three files, merge `filters/state/storage/render/dialogs` back into `app.js` as clearly marked sections.

**Data flow**

```
user event ─▶ setState(patch) ─▶ derive(): scored = MOVIES.map(withTrueScore(weights))
                                         filtered = filterMovies(scored, filters)
                                         sorted = sortMovies(filtered, sortKey)
                               ─▶ render(sorted)   ─▶ syncURL() / persist()
```

Memoize `scored`, and recompute it only when the weights change. Filtering 50 items is trivial, but the clean pattern is what gets marked.

---

## 4. Data layer (`movies.js`)

**Schema** (a superset of the proposal's schema):

```js
{
  id: "inception-2010",            // stable slug id, safe in URLs and filenames
  title: "Inception",
  originalTitle: null,             // e.g. "기생충" for Parasite
  year: 2010,
  genres: ["Sci-Fi", "Thriller", "Action"],   // only from the 8 allowed genres
  language: "English",
  runtime: 148,
  director: "Christopher Nolan",
  cast: ["Leonardo DiCaprio", "Joseph Gordon-Levitt", "Elliot Page"],  // optional, top 3
  ratings: { imdb: 8.8, rottenTomatoes: 87, metacritic: 74 },          // null when absent
  poster: "assets/posters/inception-2010.webp",
  synopsis: "…"
}
```

**Curation targets (about 54 films):**
- Language mix: English ~24, Korean 6, Japanese 6, Hindi 6, Spanish 6, Bengali 6. Every option in the language dropdown has to return results.
- Each of the 8 genres appears in at least 6 films. Horror and Romance are the usual gaps.
- Every runtime bucket has at least 8 films.
- Include **deliberately divisive films**, where critics and audiences disagree, so the weighting modes visibly re-rank the list. Examples are films with high IMDb and low MC, and the reverse. Without these, the core feature looks like it does nothing.
- Bengali picks should be films that *do* appear on IMDb, and some RT ratings where they exist (Satyajit Ray titles often have RT scores).

**Verification step (required):** fill a `data-audit` checklist and check each rating against IMDb, RT and Metacritic by hand. Record `DATA_AS_OF = "2026-12"`. AI-generated ratings **will** contain errors, so this step cannot be skipped. Add a dev-only validator in `tests/` that asserts the schema, value ranges, unique ids, allowed genres and allowed languages.

---

## 5. Scoring engine (`scoring.js`)

```js
export const PRESETS = {
  balanced: { imdb: .40, rt: .30, mc: .30 },
  audience: { imdb: .60, rt: .20, mc: .20 },
  critics:  { imdb: .20, rt: .40, mc: .40 },
};
export const normalize = ({ imdb, rottenTomatoes, metacritic }) => ({
  imdb: imdb ?? null, rt: rottenTomatoes != null ? rottenTomatoes / 10 : null,
  mc: metacritic != null ? metacritic / 10 : null,
});
export function trueScore(ratings, weights) {
  // weighted mean over available sources only; renormalize the weights
  // returns { score, coverage, contributions: {imdb, rt, mc} } — or score:null if no sources
}
export const divergence = (n) => /* |audience (imdb) − critics avg(rt, mc)| */;
```

- Round only for display (`toFixed(1)`) and never inside the calculation, so sorting stays stable.
- Return **contributions** so the modal can show *why* a film scored what it did.
- **Divergence badge:** if |audience − critics| ≥ 1.5, the card shows "Divisive" with an arrow for which side rates it higher. This links straight back to the proposal's motivation and is a strong demo moment.
- *Optional stretch:* a **Custom** mode with three linked sliders that always sum to 100%.

---

## 6. Features (mapped to the proposal)

| Proposal § | Feature | Premium detail |
|---|---|---|
| 3 | Weight-mode toggle | Segmented control; on switch, cards **animate to their new positions** (View Transitions API, with a FLIP fallback) |
| 4.1 | Genre pills + AND/OR | `aria-pressed` toggle buttons; each pill shows a live count, e.g. "Horror · 7" |
| 4.1 | Min TrueScore slider 5.0–9.5 | Styled range input with a filled track; live "7.5+" output in an `<output>` element |
| 4.1 | Runtime buckets | Radio-group pills |
| 4.1 | Language dropdown | Native `<select>`, styled |
| 4.1 | Search title/director | Debounced at 150 ms, matches highlighted with `<mark>`, `/` focuses search, `Esc` clears it |
| 4.1 | Reset | Shows only when filters are active; the active filters appear as removable chips above the grid |
| 4.2 | Sort (6 keys) | Stable sort with a title tiebreaker; nulls always sort last |
| 4.2 | Surprise Me | Spotlight dialog with a short "shuffle" reel animation, then a reveal; "Roll again" never repeats the last pick |
| 4.2 | Detail modal | Poster, metadata, **score breakdown bars** (raw → normalized → weighted contribution), TrueScore ring, YouTube trailer search link (`rel="noopener"`), watchlist toggle |
| 4.2 | Watchlist | Header tab with a count badge; stores ids only, versioned key `cinemetric:v1:watchlist`; empty state; toast with **Undo** on remove |

**Extras that cost little and look strong:**
- **Shareable URL state:** filters, sort and mode serialize to the query string, so `?g=Horror,Thriller&min=7.5&mode=critics` reproduces a view, and back/forward work.
- Preferences (mode, sort) persist in localStorage. The filters live in the URL.
- Skeleton cards on first paint, an empty state with a "Loosen filters" suggestion, and a result count in an `aria-live` region.
- A light theme is *not* needed. Commit to the cinematic dark theme.

---

## 7. Visual design system

- **Mood:** a theatre with the house lights down. The base is near-black with a slight warm tint (`#0d0c0f`) and raised surfaces (`#16151a`, `#1f1d24`).
- **One accent:** marquee amber (`#f5b544`) for the TrueScore, the active state and focus. The source colours are muted, e.g. IMDb yellow, RT tomato red and MC green at about 70% saturation, and appear only in the breakdowns.
- **Score colour scale:** under 6 muted, 6–7.4 neutral, 7.5–8.4 amber, 8.5+ amber with a glow. Every value is checked for contrast.
- **Type:** a display serif for titles (*Fraunces* or *Instrument Serif*) and *Inter* for the UI, both self-hosted. A modular scale of 1.25. Use tabular numerals for all scores.
- **Cards:** 2:3 poster, 12px radius, a gradient scrim at the bottom carrying the title, year and runtime, and a TrueScore ring in the top corner. On hover the card lifts 4px, the shadow deepens and the poster zooms 1.03×. Movement is limited to 200 ms `cubic-bezier(.2,.8,.2,1)`.
- **Poster fallback:** an SVG generated from a hash of the title, with a two-tone gradient, the initials in the display serif and the year. It never shows a broken-image icon.
- **Layout:** a sticky 300px filter sidebar on desktop (≥1024px). Below that it becomes a slide-in drawer with a "Filters (3)" button. The grid uses `repeat(auto-fill, minmax(180px, 1fr))`.
- Use the native `<dialog>` with `::backdrop` blur. Lock body scroll and return focus to the card that opened the dialog.

---

## 8. Build phases

Each phase ends in a working, demo-able state.

| # | Phase | Deliverable / done when |
|---|---|---|
| 1 | **Foundation** | Folder structure, tokens.css, base.css, HTML shell with semantic landmarks, Live Server running |
| 2 | **Data** | 54 films in `movies.js`, posters downloaded, validator passes, ratings audited by hand |
| 3 | **Engine** | `scoring.js` and `filters.js` are pure and covered by `tests/index.html`, including the null-rating and renormalization cases |
| 4 | **State + grid** | Store, render the grid, cards with fallback posters, sorting, mode switch re-ranks the list |
| 5 | **Filters** | All of 4.1 wired up, chips, reset, URL sync, debounced search with highlighting |
| 6 | **Dialogs** | Detail modal with breakdown, Surprise Me spotlight, focus management |
| 7 | **Watchlist** | Persistence, badge, tab view, undo toast |
| 8 | **Motion + polish** | Re-sort transitions, skeletons, empty states, hover states, reduced-motion support |
| 9 | **Responsive + a11y** | Mobile drawer; keyboard-only pass; Lighthouse ≥ 95 for Accessibility, Best Practices and Performance; AA contrast check |
| 10 | **Ship** | README with screenshots and a GIF, deployed to GitHub Pages or Netlify (static), demo script rehearsed |

---

## 9. Quality bar (checklist before submission)

- [ ] No console errors or warnings, and no network requests except to local assets
- [ ] Works offline, tested with Wi-Fi off
- [ ] Keyboard only: every control is reachable, the dialogs trap and return focus, `Esc` closes them
- [ ] Every film with a missing score shows "n/a" and a correct renormalized TrueScore
- [ ] Switching modes visibly changes the order of the top 10, which proves the divisive picks are in the data
- [ ] Clearing localStorage, or corrupting it, does not crash the app
- [ ] Looks right at 360px, 768px, 1280px and 1920px
- [ ] Code is ESLint-clean (flat config, recommended rules), with JSDoc on public functions in `scoring.js` and `filters.js`

---

## 10. Demo script (about 3 minutes)

1. Open the app with the default Balanced sort. Point out the TrueScore and the source coverage.
2. Switch to **Critics** and watch the grid re-rank. Open a "Divisive" film and walk through the breakdown bars.
3. Filter: Korean + Thriller, min 7.5, Epic. Copy the URL and open it in a new tab to show the same view.
4. Press **Surprise Me**, then add the pick to the Watchlist. Reload the page and the watchlist is still there.
5. Turn Wi-Fi off and reload. Everything still works.
6. Open `tests/` to show all the assertions passing.
