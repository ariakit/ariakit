// Runs a command and reports wall time, CPU use of the machine, and CPU seconds by kind of process.
import { execFile, spawn } from "node:child_process";
import os from "node:os";
const [label, ...cmd] = process.argv.slice(2);
const max = new Map();
const kind = (c) =>
  /workerd/.test(c)
    ? "workerd"
    : /cf-preview|astro|opennextjs|wrangler/.test(c)
      ? "preview servers (node)"
      : /WebKit.*WebContent|WebContent/.test(c)
        ? "webkit content"
        : /WebKit.*Networking|Networking/.test(c)
          ? "webkit network"
          : /GPU/.test(c)
            ? "webkit gpu"
            : /Playwright\.app|pw_run|WebKit|MiniBrowser/i.test(c)
              ? "webkit ui"
              : /vitest/.test(c)
                ? "vitest node"
                : /playwright/.test(c)
                  ? "playwright node"
                  : "other";
const secs = (t) => {
  const p = t.split(":").map(Number);
  return p.reduce((a, b) => a * 60 + b, 0);
};
const sample = () =>
  new Promise((r) =>
    execFile(
      "ps",
      ["-Ao", "pid=,lstart=,time=,command="],
      { maxBuffer: 5e7 },
      (e, out = "") => {
        for (const l of out.split("\n")) {
          const m = l.match(
            /^\s*(\d+)\s+(\S+\s+\S+\s+\S+\s+\S+\s+\d{4})\s+([\d:.]+)\s+(.*)$/,
          );
          if (!m) continue;
          const k = m[1] + m[2];
          if (!base.has(k) && !started) base.set(k, secs(m[3]));
          max.set(k, [
            kind(m[4]),
            secs(m[3]) - (base.get(k) ?? 0),
            m[4].split(" -")[0].split("/").at(-1).split(" ")[0].slice(0, 40),
          ]);
        }
        r();
      },
    ),
  );
const base = new Map();
let started = false;
const tot = () =>
  os.cpus().reduce((a, c) => {
    for (const [k, v] of Object.entries(c.times)) a[k] = (a[k] ?? 0) + v;
    return a;
  }, {});
await sample();
started = true;
const t0 = Date.now(),
  c0 = tot();
const child = spawn(cmd[0], cmd.slice(1), { stdio: "inherit" });
let on = true;
const loop = (async () => {
  while (on) {
    await sample();
    await new Promise((r) => setTimeout(r, 2000));
  }
})();
const code = await new Promise((r) => child.on("exit", r));
const c1 = tot();
on = false;
await loop;
const d = Object.fromEntries(Object.keys(c1).map((k) => [k, c1[k] - c0[k]]));
const all = Object.values(d).reduce((a, b) => a + b);
const by = {};
for (const [k, v] of max.values()) by[k] = (by[k] ?? 0) + v;
console.log(
  `DIAG ${label} exit=${code} cores=${os.cpus().length} wall=${((Date.now() - t0) / 1000).toFixed(0)}s cpu=${(100 - (d.idle / all) * 100).toFixed(0)}% ` +
    Object.entries(by)
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `${k}:${v.toFixed(0)}`)
      .join(" | "),
);
const o = {};
for (const [k, v, n] of max.values()) if (k === "other") o[n] = (o[n] ?? 0) + v;
console.log(
  `DIAG other ${label} ` +
    Object.entries(o)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 18)
      .map(([k, v]) => `${k}:${v.toFixed(1)}`)
      .join(" | "),
);
