// Tests the packed program as people and editors start it, with npm and from an
// empty folder:
//
//   node src/test-package.ts <archive>
//
// It runs on each system and with each version of Node.js that we support, so
// it has no `using`, which Node.js 22 does not know.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { text } from "node:stream/consumers";
import { standards, TestClient } from "./mcp/test-client.ts";
import { createFolder, readAll } from "./test-utils/project.ts";
import { startServer } from "./test-utils/server.ts";
import { version } from "./version.ts";

const [path] = process.argv.slice(2);
if (!path) throw new Error("Expected the path of the archive");
const archive = resolve(path);

const server = await startServer();
server.interval = 0;
const folder = createFolder();
const home = createFolder();
const isWindows = process.platform === "win32";
const configPath = join(home.path, isWindows ? "AppData/Roaming" : ".config");
const loginPath = join(configPath, "ariakit/login.json");
const env: NodeJS.ProcessEnv = {
  ...process.env,
  ARIAKIT_URL: server.url,
  // The proxy of a developer cannot reach the server of a test.
  NO_PROXY: "127.0.0.1",
  no_proxy: "127.0.0.1",
  HOME: home.path,
  USERPROFILE: home.path,
  APPDATA: configPath,
  npm_config_cache: join(home.path, "npm-cache"),
};
// GitHub sets it on Linux, and most people do not.
delete env.XDG_CONFIG_HOME;

function start(...args: string[]) {
  const command = `npm exec --yes --package="${archive}" -- ariakit`;
  // On Windows, npm is a script, which needs a shell.
  const child = spawn([command, ...args].join(" "), {
    cwd: folder.path,
    env,
    shell: true,
    stdio: ["pipe", "pipe", "inherit"],
  });
  return { child, exit: once(child, "close") };
}

async function run(...args: string[]) {
  const { child, exit } = start(...args);
  child.stdin.end();
  const stdout = await text(child.stdout);
  const [exitCode] = await exit;
  return { exitCode, stdout };
}

/** Runs one check, and prints its name when it is done. */
async function check(name: string, callback: () => Promise<void>) {
  await callback();
  console.log(`ok: ${name}`);
}

console.log(`${process.platform}, Node.js ${process.version}`);

await check("--version", async () => {
  const { exitCode, stdout } = await run("--version");
  assert.deepEqual([exitCode, stdout.trim()], [0, version]);
});

await check("login", async () => {
  const first = await run("login", "--json");
  assert.equal(first.exitCode, 2, first.stdout);
  assert.equal(JSON.parse(first.stdout).code, "SIGN_IN");
  server.signIn = "allowed";
  const second = await run("login", "--json");
  assert.equal(second.exitCode, 0, second.stdout);
  assert(existsSync(loginPath), `There is no ${loginPath}`);
});

for (const standard of standards) {
  await check(`mcp (${standard})`, async () => {
    const { child, exit } = start("mcp");
    const client = new TestClient(child.stdin, child.stdout, { standard });
    const answer = client.open().then(() => client.callTool("list"));
    // Without an answer, the client waits for ever.
    const end = exit.then(([exitCode]) => {
      throw new Error(`The server ended early, with exit code ${exitCode}`);
    });
    const { text, isError } = await Promise.race([answer, end]);
    assert(!isError, text);
    assert.match(text, /dialog/);
    child.stdin.end();
    assert.deepEqual(await exit, [0, null]);
  });
}

const project = createFolder();
const button = "src/components/ui/button.tsx";
project.write(
  "package.json",
  '{ "dependencies": { "react": "^19.0.0", "tailwindcss": "^4.3.3" } }',
);
project.write("tsconfig.json", "{}");
project.write("src/index.css", '@import "tailwindcss";\r\n');

function runAdd(...names: string[]) {
  return run("add", ...names, "--cwd", `"${project.path}"`, "--json");
}

await check("add writes nothing when the install fails", async () => {
  // Only the npm that `add` starts reads it.
  project.write(".npmrc", "offline=true\n");
  const before = readAll(project);
  const { exitCode, stdout } = await runAdd("ui/button");
  assert.equal(exitCode, 1, stdout);
  assert.equal(JSON.parse(stdout).code, "INSTALL");
  assert.deepEqual(readAll(project), before);
});

await check("add installs the packages and writes the files", async () => {
  rmSync(join(project.path, ".npmrc"));
  const { exitCode, stdout } = await runAdd("ui/button", "dialog");
  assert.equal(exitCode, 0, stdout);
  assert.match(project.read("package.json"), /"@ariakit\/react"/);
  assert(existsSync(join(project.path, "node_modules/@ariakit/react")));
  assert(existsSync(join(project.path, button)), `There is no ${button}`);
  assert.equal(
    project.read("src/index.css"),
    '@import "tailwindcss";\r\n@import "./components/ui/index.css";\r\n',
  );
  assert(!existsSync(join(project.path, ".ariakit.lock")));
});

await check("list prints the names", async () => {
  const { exitCode, stdout } = await run("list");
  assert.equal(exitCode, 0, stdout);
  assert.match(stdout, /^ {2}ui\/button: /m);
});

await check("docs prints the source that add wrote", async () => {
  const args = ["dialog", "--cwd", `"${project.path}"`, "--json"];
  const { exitCode, stdout } = await run("docs", ...args);
  assert.equal(exitCode, 0, stdout);
  const example = "src/components/dialog-example.tsx";
  const { source } = JSON.parse(stdout).value;
  assert.equal(source[example], project.read(example));
});

await check("logout", async () => {
  const { exitCode, stdout } = await run("logout");
  assert.equal(exitCode, 0, stdout);
  assert(!existsSync(loginPath), `There is still a ${loginPath}`);
});

await server[Symbol.asyncDispose]();
folder[Symbol.dispose]();
project[Symbol.dispose]();
home[Symbol.dispose]();
