/**
 * One-time asset fetcher: `npm run assets`
 *
 * Downloads (1) poster thumbnails from each film's Wikipedia article and (2) the two
 * variable fonts, so the finished app makes zero network requests at runtime.
 * It then writes js/posters.js, a manifest of the posters that downloaded successfully.
 * Films without a poster fall back to the generated SVG art, so the app never shows a broken image.
 *
 * Posters are low-resolution, non-free images used for educational, non-commercial purposes.
 */
import { mkdir, writeFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, extname } from "node:path";
import { MOVIES } from "../js/movies.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const POSTER_DIR = join(ROOT, "assets", "posters");
const FONT_DIR = join(ROOT, "assets", "fonts");
const UA = "CineMetricAssetFetcher/1.0 (educational project; contact via repository)";

/** English Wikipedia article for each film (only where it differs from the title). */
const WIKI = {
  "interstellar-2014": "Interstellar (film)",
  "fight-club-1999": "Fight Club",
  "gone-girl-2014": "Gone Girl (film)",
  "get-out-2017": "Get Out",
  "hereditary-2018": "Hereditary (film)",
  "the-conjuring-2013": "The Conjuring",
  "a-quiet-place-2018": "A Quiet Place (film)",
  "la-la-land-2016": "La La Land",
  "knives-out-2019": "Knives Out",
  "arrival-2016": "Arrival (film)",
  "venom-2018": "Venom (2018 film)",
  "bohemian-rhapsody-2018": "Bohemian Rhapsody (film)",
  "the-notebook-2004": "The Notebook",
  "whiplash-2014": "Whiplash (2014 film)",
  "the-shining-1980": "The Shining (film)",
  "moon-2009": "Moon (2009 film)",
  "parasite-2019": "Parasite (2019 film)",
  "oldboy-2003": "Oldboy (2003 film)",
  "burning-2018": "Burning (2018 film)",
  "your-name-2016": "Your Name",
  "ringu-1998": "Ring (1998 film)",
  "shoplifters-2018": "Shoplifters (film)",
  "drive-my-car-2021": "Drive My Car (film)",
  "3-idiots-2009": "3 Idiots",
  "dangal-2016": "Dangal (2016 film)",
  "meghe-dhaka-tara-1960": "Meghe Dhaka Tara (1960 film)",
  "wild-tales-2014": "Wild Tales (film)",
  "lagaan-2001": "Lagaan",
  "drishyam-2015": "Drishyam (2015 film)",
  "kahaani-2012": "Kahaani",
  "nayak-1966": "Nayak (1966 film)",
  "sonar-kella-1974": "Sonar Kella",
  "aynabaji-2016": "Aynabaji",
  "the-secret-in-their-eyes-2009": "The Secret in Their Eyes",
  "roma-2018": "Roma (2018 film)",
  "the-orphanage-2007": "The Orphanage (2007 film)",
  "the-invisible-guest-2016": "The Invisible Guest",
  "the-platform-2019": "The Platform (film)",
  "rec-2007": "REC (film)",
  "eternal-sunshine-2004": "Eternal Sunshine of the Spotless Mind",
  "everything-everywhere-2022": "Everything Everywhere All at Once",
  "the-babadook-2014": "The Babadook",
};

const FONTS = [
  ["inter-var.woff2", "https://cdn.jsdelivr.net/fontsource/fonts/inter:vf@latest/latin-wght-normal.woff2"],
  ["fraunces-var.woff2", "https://cdn.jsdelivr.net/fontsource/fonts/fraunces:vf@latest/latin-wght-normal.woff2"],
  ["fraunces-var-italic.woff2", "https://cdn.jsdelivr.net/fontsource/fonts/fraunces:vf@latest/latin-wght-italic.woff2"],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, as = "json") {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": UA, "Api-User-Agent": UA } });
    if (res.ok) return as === "json" ? res.json() : Buffer.from(await res.arrayBuffer());
    if (res.status === 404) throw new Error("404");
    await sleep(500 * attempt);
  }
  throw new Error(`failed: ${url}`);
}

async function fetchPoster(movie) {
  const existing = (await readdir(POSTER_DIR)).find((f) => f.startsWith(movie.id + "."));
  if (existing) return existing;

  const article = WIKI[movie.id] ?? movie.title;
  const summary = await get(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(article.replaceAll(" ", "_"))}`);
  const img = summary.thumbnail ?? summary.originalimage;
  if (!img?.source) throw new Error("no image on article");

  // Ask for a width of about 400px when the URL is a resizable thumbnail.
  const src = img.source.replace(/\/(\d+)px-/, "/400px-");
  const ext = (extname(new URL(src).pathname).toLowerCase() || ".jpg").replace(".jpeg", ".jpg");
  if (![".jpg", ".png", ".webp"].includes(ext)) throw new Error(`unsupported ${ext}`);
  let bytes;
  try { bytes = await get(src, "bin"); } catch { bytes = await get(img.source, "bin"); }
  const file = movie.id + ext;
  await writeFile(join(POSTER_DIR, file), bytes);
  return file;
}

async function main() {
  await mkdir(POSTER_DIR, { recursive: true });
  await mkdir(FONT_DIR, { recursive: true });

  for (const [name, url] of FONTS) {
    const dest = join(FONT_DIR, name);
    if (existsSync(dest)) { console.log(`font  ✓ ${name} (cached)`); continue; }
    try { await writeFile(dest, await get(url, "bin")); console.log(`font  ✓ ${name}`); }
    catch (e) { console.warn(`font  ✗ ${name}: ${e.message}`); }
  }

  const manifest = {};
  for (const movie of MOVIES) {
    try {
      manifest[movie.id] = `assets/posters/${await fetchPoster(movie)}`;
      console.log(`poster ✓ ${movie.title}`);
    } catch (e) {
      console.warn(`poster ✗ ${movie.title}: ${e.message} (it will use the generated art)`);
    }
    await sleep(120); // be polite to the Wikipedia API
  }

  const body =
    "// AUTO-GENERATED by tools/fetch-assets.mjs. Do not edit by hand.\n" +
    "// Maps a movie id to its local poster. Films not listed here use the generated SVG poster.\n" +
    `export const POSTERS = Object.freeze(${JSON.stringify(manifest, null, 2)});\n`;
  await writeFile(join(ROOT, "js", "posters.js"), body);
  console.log(`\n${Object.keys(manifest).length}/${MOVIES.length} posters → js/posters.js`);
}

main().catch((e) => { console.error(e); process.exit(1); });
