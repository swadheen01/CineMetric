/**
 * Writes docs/DATA_AUDIT.md: a checklist of every rating in js/movies.js to verify by hand.
 * Run it with `node tools/audit-sheet.mjs` after you change the dataset.
 */
import { writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { MOVIES, DATA_AS_OF } from "../js/movies.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

// Entries where the published value is most likely to differ or drift: small review
// counts, regional releases, or scores that sit on a rounding boundary.
const PRIORITY = new Set([
  "fight-club-1999", "la-la-land-2016", "the-shining-1980", "oldboy-2003", "the-handmaiden-2016",
  "your-name-2016", "ringu-1998", "3-idiots-2009", "dangal-2016", "andhadhun-2018", "lagaan-2001",
  "drishyam-2015", "kahaani-2012", "ddlj-1995", "pather-panchali-1955", "charulata-1964", "nayak-1966",
  "sonar-kella-1974", "meghe-dhaka-tara-1960", "aynabaji-2016", "bhooter-bhabishyat-2012",
  "the-invisible-guest-2016", "rec-2007", "the-babadook-2014", "moon-2009", "the-platform-2019",
]);

const cell = (v, unit = "") => (v === null ? "—" : `${v}${unit}`);
const rows = MOVIES.map((m) =>
  `| [ ] | ${PRIORITY.has(m.id) ? "⚠️ " : ""}${m.title} (${m.year}) | ${m.language} | ${cell(m.ratings.imdb)} | ${cell(m.ratings.rottenTomatoes, "%")} | ${cell(m.ratings.metacritic)} | ${m.runtime} |`
);

const md = `# Data audit checklist

Ratings in \`js/movies.js\` were compiled for the ${DATA_AS_OF} snapshot. **Check each value against the live
platforms before you submit or demo the project.** IMDb averages drift over time, and regional films often gain or lose
critic scores.

How to check one film:
1. Look it up on IMDb (user rating), Rotten Tomatoes (Tomatometer) and Metacritic (Metascore).
2. Fix any wrong value in \`js/movies.js\`. If a platform has **no** score, use \`null\`. Never guess a number.
3. Tick the box. When you're done, update \`DATA_AS_OF\` and run \`npm test\` (the schema and coverage checks must still pass).

⚠️ = check these first: they have small review counts, regional releases, or values near a rounding boundary.

| ✓ | Film | Language | IMDb | RT | MC | Runtime |
|---|------|----------|------|----|----|---------|
${rows.join("\n")}

_Regenerate with \`node tools/audit-sheet.mjs\`._
`;

await mkdir(join(ROOT, "docs"), { recursive: true });
await writeFile(join(ROOT, "docs", "DATA_AUDIT.md"), md);
console.log(`docs/DATA_AUDIT.md written (${MOVIES.length} films, ${PRIORITY.size} flagged)`);
