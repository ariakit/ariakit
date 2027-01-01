// Counts requests in a log. Prints no file names, because some files are private.
import fs from "fs";
const [label, f, div] = process.argv.slice(2);
if (!fs.existsSync(f)) {
  console.log("DIAG reqs", label, "no log");
  process.exit();
}
const L = fs.readFileSync(f, "utf8").trim().split("\n");
const u = L.map((l) => l.split("\t").at(-1));
const st = {};
for (const l of L) {
  const p = l.split("\t");
  if (p.length > 1) st[p[0]] = (st[p[0]] ?? 0) + 1;
}
console.log(
  `DIAG reqs ${label} total=${L.length} unique=${new Set(u).size} ${JSON.stringify(st)}`,
);
fs.rmSync(f);
