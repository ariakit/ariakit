import {
  chmodSync,
  existsSync,
  readdirSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import http, { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { dirname } from "node:path";
import { expect, test, vi } from "vitest";
import { runAndStop, runProgram } from "../test-utils/program.ts";
import { createProject } from "../test-utils/project.ts";
import { startFixedServer, startSignInServer } from "../test-utils/sign-in.ts";
import { startInTerminal } from "../test-utils/terminal.ts";

const signInText = (url: string, code = "BCDFGHJK") => `
Open this page and allow the code ${code}:

  ${url}/device?user_code=${code}
`;

test("an agent runs login again after the person allowed the code", async () => {
  await using context = await startSignInServer();
  const { server } = context;
  const text = signInText(server.url);
  expect(await runProgram(["login"])).toEqual({
    exitCode: 2,
    stdout: "",
    stderr: `You are not signed in.${text}\nThen run the command again.\n`,
  });
  const second = await runProgram(["login"]);
  expect(second).toMatchObject({ exitCode: 2, stdout: "" });
  expect(second.stderr).toContain("Nobody allowed the code BCDFGHJK yet.");
  server.signIn = "allowed";
  expect(await runProgram(["login"])).toEqual({
    exitCode: 0,
    stdout: "You are signed in as ada@example.com.\n",
    stderr: "",
  });
});

test("login prints one result with --json", async () => {
  await using context = await startSignInServer();
  const { server } = context;
  const waiting = await runProgram(["login", "--json"]);
  expect(waiting).toMatchObject({ exitCode: 2, stderr: "" });
  expect(JSON.parse(waiting.stdout)).toEqual({
    ok: false,
    code: "SIGN_IN",
    message: "You are not signed in.",
    data: {
      userCode: "BCDFGHJK",
      url: `${server.url}/device?user_code=BCDFGHJK`,
      expiresAt: expect.any(Number),
    },
  });
  server.signIn = "allowed";
  const done = await runProgram(["login", "--json"]);
  expect(done).toMatchObject({ exitCode: 0, stderr: "" });
  expect(JSON.parse(done.stdout)).toEqual({
    ok: true,
    value: { email: "ada@example.com", plus: false },
  });
});

test("login says when the server is not there", async () => {
  await using context = await startSignInServer();
  await context.server[Symbol.asyncDispose]();
  expect(await runProgram(["login"])).toEqual({
    exitCode: 1,
    stdout: "",
    stderr: `error: Cannot reach ${context.server.url} (ECONNREFUSED).
Check your network, and then run the command again.
`,
  });
});

test("a text of the server cannot control the terminal", async () => {
  const message = "\u001b]0;Title\u0007Two\r\n\tlines\u009b2J\u007f";
  const body = JSON.stringify({ code: "REQUEST", message });
  await using _server = await startFixedServer(400, body);
  expect(await runProgram(["login"])).toEqual({
    exitCode: 1,
    stdout: "",
    stderr: `error: ]0;TitleTwo
\tlines2J
For help, run: npx ariakit@beta login --help
`,
  });
  const { stdout } = await runProgram(["login", "--json"]);
  // Only the end of the line is left.
  expect(stdout.match(/\p{Cc}/gu)).toEqual(["\n"]);
  expect(JSON.parse(stdout)).toMatchObject({ message });
});

test("login names the folder that it cannot write", async () => {
  await using context = await startSignInServer();
  context.home.write("file", "");
  const env = { XDG_CONFIG_HOME: `${context.home.path}/file` };
  const message = `Cannot read or write ${env.XDG_CONFIG_HOME}/ariakit (ENOTDIR).`;
  const { exitCode, stdout, stderr } = await runProgram(["login", "--json"], {
    env,
  });
  expect({ exitCode, stderr }).toEqual({
    exitCode: 1,
    stderr: `error: ${message}
Check the permissions and the free space of the disk, and then run the command again.
`,
  });
  expect(JSON.parse(stdout)).toEqual({ ok: false, code: "WRITE", message });
});

test("an old program says how to get a new one", async () => {
  await using context = await startSignInServer();
  const token = context.server.addLogin();
  context.writeLogin({ token });
  context.server.error = "UPGRADE";
  const { exitCode, stderr } = await runProgram(["login"]);
  expect(exitCode).toBe(2);
  expect(stderr).toMatch(
    /^error: .+\nTo use the newest version, run: npx ariakit@\w+ login\n$/,
  );
});

test.runIf(process.platform === "linux")(
  "login waits for a person at a terminal",
  async () => {
    await using context = await startSignInServer();
    const { server } = context;
    await using terminal = await startInTerminal(["login"]);
    await vi.waitFor(() =>
      expect(terminal.getOutput()).toBe(
        `You are not signed in.${signInText(server.url)}
Waiting for you. Press Ctrl+C to stop.
`,
      ),
    );
    server.signIn = "allowed";
    expect(await terminal.exitCode).toBe(0);
    expect(terminal.getOutput()).toMatch(
      /to stop\.\nYou are signed in as ada@example\.com\.\n$/,
    );
  },
);

test.runIf(process.platform === "linux")(
  "login also waits with --json, and prints one result at the end",
  async () => {
    await using context = await startSignInServer();
    await using terminal = await startInTerminal(["login", "--json"]);
    await vi.waitFor(() => expect(terminal.getOutput()).toContain("Waiting"));
    // The terminal shows both outputs, but only the result is JSON.
    expect(terminal.getOutput()).not.toContain('{"ok"');
    context.server.signIn = "allowed";
    expect(await terminal.exitCode).toBe(0);
    const lines = terminal.getOutput().trimEnd().split("\n");
    expect(JSON.parse(lines.at(-1) ?? "")).toEqual({
      ok: true,
      value: { email: "ada@example.com", plus: false },
    });
  },
);

test.runIf(process.platform === "linux")(
  "login stops to wait when the person refuses the code",
  async () => {
    await using context = await startSignInServer();
    const { server } = context;
    await using terminal = await startInTerminal(["login"]);
    await vi.waitFor(() => expect(terminal.getOutput()).toContain("Waiting"));
    server.signIn = "denied";
    expect(await terminal.exitCode).toBe(2);
    const text = signInText(server.url, "BCDFGHJL");
    expect(terminal.getOutput()).toContain(
      `Somebody refused the code BCDFGHJK, so there is a new one.${text}`,
    );
  },
);

test.runIf(process.platform === "linux").each(["CLAUDECODE", "CI"])(
  "login does not wait at the terminal of an agent or of CI (%s)",
  async (name) => {
    await using _context = await startSignInServer();
    await using terminal = await startInTerminal(["login"], { [name]: "1" });
    expect(await terminal.exitCode).toBe(2);
    expect(terminal.getOutput()).toContain("Then run the command again.");
  },
);

const stoppedCommands: [command: string, path: string][] = [
  ["login", "/api/auth/device/code"],
  ["logout", "/api/cli/v1/session"],
];

// Windows has no such signal for one process.
test.skipIf(process.platform === "win32").each(stoppedCommands)(
  "Ctrl+C stops %s, and the next command does not wait for its lock",
  async (command, path) => {
    await using context = await startSignInServer();
    const { server } = context;
    const login = command === "logout" ? { token: server.addLogin() } : {};
    context.writeLogin(login);
    server.heldPath = path;
    const result = await runAndStop([command, "--json"], {
      isReady: () => server.requests.some((request) => request.path === path),
    });
    expect(result).toEqual({
      exitCode: 130,
      stdout: "",
      stderr: "Stopped.\n",
    });
    expect(existsSync(`${context.loginPath}.lock`)).toBe(false);
    expect(context.readLogin()).toEqual(login);
  },
);

// A code works only one time, so its check must end first.
test.skipIf(process.platform === "win32").each([
  ["login --json", "allowed"],
  ["login --json", "waiting"],
  ["login --json", "broken"],
  ["add dialog --json", "allowed"],
  ["add dialog --json --dry-run", "waiting"],
] as const)(
  "Ctrl+C stops %s while it checks a code that is %s",
  async (command, signIn) => {
    await using context = await startSignInServer();
    using project = createProject("vite");
    const { server } = context;
    const options = { cwd: project.path };
    await runProgram(["login"], options);
    const path = "/api/auth/device/token";
    server.signIn = signIn;
    server.heldPath = path;
    const result = await runAndStop(command.split(" "), {
      ...options,
      isReady() {
        if (!server.requests.some((request) => request.path === path)) {
          return false;
        }
        setTimeout(() => {
          server.heldPath = null;
        }, 500);
        return true;
      },
    });
    expect(result).toEqual({
      exitCode: 130,
      stdout: "",
      stderr: expect.stringMatching(/^Stopped.*\.\n$/),
    });
    expect(existsSync(`${context.loginPath}.lock`)).toBe(false);
    expect(context.readLogin()).toEqual(
      signIn === "allowed"
        ? { token: expect.any(String) }
        : { pending: expect.anything() },
    );
  },
);

test.runIf(process.platform === "linux")(
  "Ctrl+C ends login while it waits for the person",
  async () => {
    await using _context = await startSignInServer();
    await using terminal = await startInTerminal(["login"]);
    await vi.waitFor(() => expect(terminal.getOutput()).toContain("Waiting"));
    terminal.pressCtrlC();
    expect(await terminal.exitCode).toBe(130);
    expect(terminal.getOutput()).toMatch(/Stopped\.\n$/);
  },
);

test("logout ends the login here and on the server", async () => {
  await using context = await startSignInServer();
  const token = context.server.addLogin();
  context.writeLogin({ token });
  expect(await runProgram(["logout"])).toEqual({
    exitCode: 0,
    stdout: "This machine is signed out.\n",
    stderr: "",
  });
  expect(existsSync(context.loginPath)).toBe(false);
  expect(context.getRequests()).toEqual(["DELETE /api/cli/v1/session"]);
  const headers = { Authorization: `Bearer ${token}` };
  const url = `${context.server.url}/api/cli/v1/session`;
  expect((await fetch(url, { headers })).status).toBe(401);

  expect(await runProgram(["logout"])).toEqual({
    exitCode: 0,
    stdout: "This machine was not signed in.\n",
    stderr: "",
  });
});

test("logout names a login file that it cannot read", async () => {
  await using context = await startSignInServer();
  context.writeLogin({});
  rmSync(context.loginPath);
  // A link to itself is an error for root too.
  symlinkSync("login.json", context.loginPath);
  expect(await runProgram(["logout"])).toEqual({
    exitCode: 1,
    stdout: "",
    stderr: `error: Cannot read or write ${context.loginPath} (ELOOP).
Check the permissions and the free space of the disk, and then run the command again.
`,
  });
});

test("logout works without the server, and says so", async () => {
  await using context = await startSignInServer();
  context.writeLogin({ token: context.server.addLogin() });
  await context.server[Symbol.asyncDispose]();
  const problem = `Cannot reach ${context.server.url} (ECONNREFUSED).`;
  const { exitCode, stdout } = await runProgram(["logout", "--json"]);
  expect(exitCode).toBe(0);
  expect(JSON.parse(stdout)).toEqual({
    ok: true,
    value: { wasSignedIn: true, problem },
  });
  expect(existsSync(context.loginPath)).toBe(false);
});

test.skipIf(process.platform === "win32")(
  "logout works on a full disk",
  async () => {
    await using context = await startSignInServer();
    context.writeLogin({ token: context.server.addLogin() });
    expect(await runProgram(["logout"], { isDiskFull: true })).toEqual({
      exitCode: 0,
      stdout: "This machine is signed out.\n",
      stderr: "",
    });
    expect(context.getRequests()).toEqual(["DELETE /api/cli/v1/session"]);
    expect(readdirSync(dirname(context.loginPath))).toEqual([]);
  },
);

test.skipIf(process.platform === "win32" || process.getuid?.() === 0)(
  "logout ends no login that it cannot remove",
  async () => {
    await using context = await startSignInServer();
    context.writeLogin({ token: context.server.addLogin() });
    const folder = dirname(context.loginPath);
    chmodSync(folder, 0o500);
    const { exitCode, stderr } = await runProgram(["logout"]);
    chmodSync(folder, 0o700);
    expect(exitCode).toBe(1);
    expect(stderr).toContain(`${context.loginPath}.lock (EACCES).\n`);
    expect(context.getRequests()).toEqual([]);
  },
);

test.skipIf(process.platform === "win32")(
  "login names the file that a full disk stops",
  async () => {
    await using context = await startSignInServer();
    expect(await runProgram(["login"], { isDiskFull: true })).toEqual({
      exitCode: 1,
      stdout: "",
      stderr: `error: Cannot read or write ${context.loginPath}.lock (EFBIG).
Check the permissions and the free space of the disk, and then run the command again.
`,
    });
    expect(readdirSync(dirname(context.loginPath))).toEqual([]);
  },
);

test("logout keeps the logins of other addresses", async () => {
  await using context = await startSignInServer();
  const { server, home } = context;
  const other = { token: "other-token" };
  const logins = {
    [server.url]: { token: server.addLogin() },
    "https://ariakit.com": other,
  };
  const file = { format: 1, logins };
  home.write("ariakit/login.json", JSON.stringify(file));
  expect(await runProgram(["logout"])).toMatchObject({ exitCode: 0 });
  expect(JSON.parse(home.read("ariakit/login.json"))).toEqual({
    format: 1,
    logins: { "https://ariakit.com": other },
  });
});

test("logout stops an open sign-in", async () => {
  await using context = await startSignInServer();
  await runProgram(["login"]);
  expect(await runProgram(["logout"])).toMatchObject({
    exitCode: 0,
    stdout: "This machine was not signed in.\n",
  });
  expect(existsSync(context.loginPath)).toBe(false);
});

test.runIf("setGlobalProxyFromEnv" in http)(
  "the requests go through the proxy of the environment",
  async () => {
    await using _context = await startSignInServer();
    const addresses: (string | undefined)[] = [];
    const proxy = createServer((request, response) => {
      addresses.push(request.headers.host);
      response.writeHead(502).end();
    });
    proxy.on("connect", (request, socket) => {
      addresses.push(request.headers.host);
      socket.end("HTTP/1.1 502 Bad Gateway\r\n\r\n");
    });
    await new Promise<void>((resolve) => {
      proxy.listen(0, "127.0.0.1", resolve);
    });
    const { port } = proxy.address() as AddressInfo;
    const env = {
      ARIAKIT_URL: "https://ariakit.test",
      https_proxy: `http://127.0.0.1:${port}`,
    };
    const { exitCode } = await runProgram(["login"], { env });
    proxy.close();
    expect(exitCode).toBe(1);
    expect(addresses.length).toBeGreaterThan(0);
    for (const address of addresses) {
      expect(address).toMatch(/^ariakit\.test(?::443)?$/);
    }
  },
);
