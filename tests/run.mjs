// Node runner: `npm test`
import { run } from "./suite.js";

const results = await run();
const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? "  ✓" : "  ✗"} ${r.name}${r.ok ? "" : `\n      ${r.error}`}`);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
