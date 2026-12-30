import { createServer } from "node:http";
import type { IncomingMessage } from "node:http";
import { text } from "node:stream/consumers";
import { setTimeout as wait } from "node:timers/promises";
import { z } from "zod";
import { errorExamples } from "../api-examples.ts";
import { getNeededIds } from "../place-files.ts";
import type {
  DeviceCodeAnswer,
  DeviceTokenAnswer,
  DeviceTokenErrorCode,
  DocsAnswer,
  ErrorAnswer,
  FileId,
  FilesAnswer,
  GuideAnswer,
  ListAnswer,
  Manifest,
  Name,
  NamesAnswer,
  ServerCode,
  SessionAnswer,
} from "../protocol.ts";
import {
  CLIENT_HEADER,
  CLIENT_ID,
  MAX_NAMES,
  clientSchema,
  serverCodes,
} from "../protocol.ts";
import {
  getVersion,
  lockComponents,
  versionList,
  versions,
} from "./fixtures.ts";
import type { Version, VersionData } from "./fixtures.ts";

export interface TestRequest {
  method: string;
  /** With the search, such as `/api/cli/v1/list?group=dialog`. */
  path: string;
  headers: IncomingMessage["headers"];
}

/** A test can change each field that is not `readonly` at any time. */
export interface TestServer extends AsyncDisposable {
  readonly url: string;
  readonly requests: TestRequest[];
  /**
   * What the person did with the code. With `limited`, the library refuses the
   * request because there were too many. With `broken`, nobody can read its
   * answer.
   */
  signIn: "waiting" | "allowed" | "denied" | "expired" | "limited" | "broken";
  /** In seconds. Zero lets a test ask again without a wait. */
  interval: number;
  /** Whether the account has Ariakit Plus. */
  plus: boolean;
  notice: string;
  /** The components that are free only in the first version, by their names. */
  lockedNames: string[];
  /** Gives the versions after the first one another content. */
  changeVersion: (version: VersionData) => VersionData;
  /**
   * The newest version. The first one stands for the time before the second.
   */
  latest: Version | null;
  /** Each address under `/api/cli/v1/` answers with this error. */
  error: ServerCode | null;
  /**
   * This path, such as `/api/cli/v1/list`, gets no answer until the field
   * changes.
   */
  heldPath: string | null;
  /** Adds a login without the sign-in, and returns its token. */
  addLogin: () => string;
}

/** What the sign-in takes. */
const deviceBodySchema = z.object({
  client_id: z.string().optional(),
  device_code: z.string().optional(),
});

function parseDeviceBody(body: string) {
  try {
    return deviceBodySchema.parse(JSON.parse(body));
  } catch {
    return null;
  }
}

class ServerError extends Error {
  readonly answer: ErrorAnswer;
  constructor(answer: ErrorAnswer) {
    super(answer.message);
    this.answer = answer;
  }
}

function isOlder(version: string, other: string) {
  const order = versionList.versions.map(({ id }) => id);
  return order.indexOf(version) < order.indexOf(other);
}

function isExample(id: FileId) {
  return id.startsWith("examples/");
}

/** The name of today for a name or an alias. */
function findName(manifest: Manifest, name: Name) {
  if (Object.hasOwn(manifest.items, name)) return name;
  const entries = Object.entries(manifest.items);
  return entries.find(([, item]) => item.aliases?.includes(name))?.[0];
}

function getLastPart(name: Name) {
  return name.slice(name.lastIndexOf("/") + 1);
}

function isSimilar(a: Name, b: Name) {
  const [first, second] = [getLastPart(a), getLastPart(b)];
  return first.startsWith(second) || second.startsWith(first);
}

function pick<K extends string, V>(record: Record<K, V>, keys: Iterable<K>) {
  // The keys are the ones of the record.
  const result = {} as Record<K, V>;
  for (const key of keys) {
    if (!Object.hasOwn(record, key)) throw new Error(`There is no ${key}`);
    result[key] = record[key];
  }
  return result;
}

/** The files that the own files of the item import. */
function getImports(manifest: Manifest, name: Name) {
  return (manifest.items[name]?.own ?? []).flatMap((id) =>
    Object.values(manifest.files[id]?.imports ?? {}),
  );
}

/** The other `ui/` names with a file that the own files of the item import. */
function getImportedComponents(manifest: Manifest, name: Name) {
  const imported = getImports(manifest, name);
  return Object.entries(manifest.items)
    .filter(([, { type }]) => type === "component")
    .filter(([other]) => other !== name)
    .filter(([, { own }]) => own.some((id) => imported.includes(id)))
    .map(([component]) => component)
    .sort();
}

interface PickManifestParams {
  manifest: Manifest;
  names: Name[];
  hasPlus: boolean;
}

/** The manifest as `FilesAnswer` describes it. */
function pickManifest({ manifest, names, hasPlus }: PickManifestParams) {
  const { free, plus } = manifest.models;
  const ids = names.flatMap((name) => [
    ...(manifest.items[name]?.own ?? []),
    ...getImports(manifest, name),
  ]);
  return {
    ...manifest,
    items: pick(manifest.items, names),
    files: pick(manifest.files, [...new Set(ids)].sort()),
    models: hasPlus && plus ? { free, plus } : { free },
    gone: [],
  };
}

/**
 * Starts a local server that answers all addresses of `protocol.ts` from the
 * fixtures.
 */
export async function startServer(): Promise<TestServer> {
  const tokens = new Set<string>();
  const codes = new Map<string, { checkedAt?: number }>();
  let logins = 0;
  let codeCount = 0;

  const addLogin = () => {
    const token = `token-${++logins}`;
    tokens.add(token);
    return token;
  };

  const state = {
    requests: [] as TestRequest[],
    signIn: "waiting" as TestServer["signIn"],
    interval: 5,
    plus: false,
    notice: "",
    lockedNames: [] as string[],
    changeVersion: (version: VersionData) => version,
    latest: versions[1] as Version | null,
    error: null as ServerCode | null,
    heldPath: null as string | null,
    addLogin,
  };

  const getAnswer = (requested: string | null) => {
    const newest = state.latest;
    const version = versions.find((id) => id === (requested ?? newest));
    if (!newest || !version) {
      const message = requested
        ? `The version ${requested} does not exist.`
        : "There is no version yet.";
      throw new ServerError({ code: "VERSION", message });
    }
    const data = getVersion(version);
    return {
      ...(version === versions[0]
        ? data
        : state.changeVersion(lockComponents(data, state.lockedNames))),
      answer: {
        version,
        latest: isOlder(newest, version) ? version : newest,
        ...(state.notice && { notice: state.notice }),
      },
    };
  };

  const findNames = (
    { manifest, answer }: ReturnType<typeof getAnswer>,
    names: Name[],
  ) => {
    const missing = names.filter((name) => !findName(manifest, name));
    if (!missing.length) {
      return names.flatMap((name) => findName(manifest, name) ?? []);
    }
    const getMissing = (version: Version) => {
      const { manifest } = getVersion(version);
      return missing.filter((name) => !findName(manifest, name));
    };
    const unknown = getMissing(answer.latest);
    // A version between can have a name that the newest one lost.
    const nextVersions = unknown.length
      ? []
      : versions.slice(versions.indexOf(answer.version));
    const since = nextVersions.find((version) => !getMissing(version).length);
    const similar = Object.keys(manifest.items).filter((name) =>
      unknown.some((other) => isSimilar(name, other)),
    );
    throw new ServerError({
      code: "NAME",
      message: `Unknown name: ${(since ? missing : unknown).join(", ")}`,
      ...(since ? { names: missing, since } : { names: unknown, similar }),
    });
  };

  const getList = (search: URLSearchParams): ListAnswer => {
    const { manifest, answer } = getAnswer(search.get("version"));
    const group = search.get("group");
    if (group && !Object.hasOwn(manifest.groups, group)) {
      const similar = Object.keys(manifest.groups).filter((name) =>
        isSimilar(name, group),
      );
      const message = `Unknown group: ${group}`;
      throw new ServerError({
        code: "NAME",
        message,
        names: [group],
        similar,
      });
    }
    const items = Object.entries(manifest.items)
      .filter(([, item]) => !group || item.group === group)
      .map(([name, item]) => ({
        name,
        type: item.type,
        title: item.title,
        group: item.group,
        ...(item.plus ? { plus: item.plus } : {}),
        ...(item.readOnly ? { readOnly: item.readOnly } : {}),
        ...(group ? { use: item.use } : {}),
      }));
    return { ...answer, groups: manifest.groups, items };
  };

  const getDocs = (search: URLSearchParams): DocsAnswer => {
    const requested = search.get("name");
    if (!requested) {
      const message = "The name is missing.";
      throw new ServerError({ code: "REQUEST", message });
    }
    const version = getAnswer(search.get("version"));
    const { manifest, answer } = version;
    const [name = requested] = findNames(version, [requested]);
    const item = manifest.items[name];
    if (!item) throw new Error(`${name} has no item`);
    const isLocked = !!item.plus && !state.plus;
    const answerManifest = pickManifest({
      manifest,
      names: [name],
      hasPlus: state.plus,
    });
    const packages = getNeededIds(item.own, manifest.files).flatMap((id) => {
      const { packages = [], devPackages = [] } = manifest.files[id] ?? {};
      return [...packages, ...devPackages];
    });
    const texts = { ...version.files, ...version.plus };
    return {
      ...answer,
      name,
      docs: version.docs[name] ?? "",
      source: isLocked ? null : pick(texts, item.own.filter(isExample)),
      manifest: {
        ...answerManifest,
        packages: pick(manifest.packages, [...new Set(packages)].sort()),
      },
      components: getImportedComponents(manifest, name),
    };
  };

  const getGuide = (search: URLSearchParams): GuideAnswer => {
    const topic = search.get("topic");
    if (!topic) {
      const message = "The topic is missing.";
      throw new ServerError({ code: "REQUEST", message });
    }
    const { guides, answer } = getAnswer(search.get("version"));
    if (!state.plus) {
      throw new ServerError({
        code: "PLUS",
        message: "The guides need Ariakit Plus.",
        url: "/plus",
        command: "npx ariakit@latest list",
      });
    }
    const text = Object.entries(guides).find(([name]) => name === topic)?.[1];
    if (text == null) {
      throw new ServerError({
        code: "NAME",
        message: `Unknown topic: ${topic}`,
        names: [topic],
        similar: Object.keys(guides),
      });
    }
    return { ...answer, topic, text };
  };

  const getFiles = (search: URLSearchParams): FilesAnswer => {
    const requested = (search.get("names") ?? "").split(",").filter(Boolean);
    if (!requested.length || requested.length > MAX_NAMES) {
      const message = `Ask for 1 to ${MAX_NAMES} names.`;
      throw new ServerError({ code: "REQUEST", message });
    }
    const version = getAnswer(search.get("version"));
    const { manifest, answer } = version;
    const from = search.get("from");
    if (from && isOlder(answer.version, getAnswer(from).answer.version)) {
      const message = `The project already has the version ${from}.`;
      throw new ServerError({ code: "REQUEST", message });
    }
    const hasAll = requested.includes("ui/*");
    const names = findNames(
      version,
      requested.filter((name) => name !== "ui/*"),
    );
    const items = Object.values(pick(manifest.items, names));
    const readOnlyName = names.find((name) => manifest.items[name]?.readOnly);
    if (readOnlyName) {
      const message = `${readOnlyName}: ${manifest.items[readOnlyName]?.readOnly}`;
      throw new ServerError({ code: "REQUEST", message });
    }
    const hasExamples = search.get("examples") !== "false";
    const locked = names.filter((name) => manifest.items[name]?.plus);
    const isPlusComponent = (name: Name) =>
      name.startsWith("ui/") && !!manifest.items[name]?.plus;
    const hasPlusPart = names.some((name) =>
      [name, ...getImportedComponents(manifest, name)].some(isPlusComponent),
    );
    const needsPlus = hasPlusPart || (hasExamples && locked.length > 0);
    if (needsPlus && !state.plus) {
      const free = names
        .flatMap((name) =>
          locked.includes(name) ? getImportedComponents(manifest, name) : name,
        )
        .filter((name) => !manifest.items[name]?.plus);
      const others = free.filter((name) => !hasAll || !name.startsWith("ui/"));
      const all = [...new Set(hasAll ? ['"ui/*"', ...others] : others)];
      const command = all.length ? `add ${all.join(" ")}` : "list";
      throw new ServerError({
        code: "PLUS",
        message: `${locked.join(", ")} needs Ariakit Plus.`,
        url: "/plus",
        command: `npx ariakit@latest ${command}`,
      });
    }
    const componentNames = Object.keys(manifest.items).filter((name) =>
      name.startsWith("ui/"),
    );
    const own = items.flatMap((item) => item.own);
    return {
      ...answer,
      manifest: {
        ...pickManifest({
          manifest,
          names: hasAll
            ? [...new Set([...names, ...componentNames])].sort()
            : names,
          hasPlus: state.plus,
        }),
        gone: hasAll ? manifest.gone : [],
      },
      files: hasExamples
        ? pick(
            { ...version.files, ...version.plus },
            [...new Set(own)].filter(isExample).sort(),
          )
        : {},
    };
  };

  /** The text of a part of the model. */
  const getModelText = (search: URLSearchParams) => {
    const [version, part] = [search.get("version"), search.get("part")];
    if (version == null || !(part === "free" || part === "plus")) {
      const message =
        "The model needs a version, and free or plus as the part.";
      throw new ServerError({ code: "REQUEST", message });
    }
    const { modelTexts } = getAnswer(version || "nothing");
    if (part === "plus" && !state.plus) {
      throw new ServerError({
        code: "PLUS",
        message: "These components need Ariakit Plus.",
        url: "/plus",
        command: "npx ariakit@latest list",
      });
    }
    const text = modelTexts[part];
    if (text) return text;
    const message = `The version ${version} does not exist.`;
    throw new ServerError({ code: "VERSION", message });
  };

  const getNames = (): NamesAnswer => {
    if (!state.latest) return { version: null, commit: null, names: {} };
    const { manifest } = getVersion(state.latest);
    const names: NamesAnswer["names"] = {};
    for (const [name, item] of Object.entries(manifest.items)) {
      names[name] = item.readOnly ? "read" : "add";
    }
    return { version: manifest.version, commit: manifest.commit, names };
  };

  const startSignIn = (): DeviceCodeAnswer => {
    // Each code differs in the last letter.
    const letters = "BCDFGHJKLMNPQRSTVWXZ";
    const lastLetter = letters[(7 + codeCount) % letters.length];
    const userCode = `BCDFGHJ${lastLetter}`;
    const deviceCode = `device-code-${++codeCount}`;
    codes.set(deviceCode, {});
    return {
      device_code: deviceCode,
      user_code: userCode,
      verification_uri: `${server.url}/device`,
      verification_uri_complete: `${server.url}/device?user_code=${userCode}`,
      expires_in: 1800,
      interval: state.interval,
    };
  };

  const checkSignIn = (
    deviceCode?: string,
  ): DeviceTokenAnswer | DeviceTokenErrorCode => {
    const code = deviceCode && codes.get(deviceCode);
    if (!code) return "invalid_grant";
    const now = Date.now();
    const { checkedAt } = code;
    code.checkedAt = now;
    if (checkedAt && now - checkedAt < state.interval * 1000) {
      return "slow_down";
    }
    if (state.signIn === "waiting") return "authorization_pending";
    // Each code works one time.
    codes.delete(deviceCode);
    if (state.signIn === "denied") return "access_denied";
    if (state.signIn === "expired") return "expired_token";
    const day = 24 * 60 * 60;
    return {
      access_token: addLogin(),
      token_type: "Bearer",
      expires_in: 30 * day,
    };
  };

  const httpServer = createServer(async (request, response) => {
    const { method = "GET", url: path = "/", headers } = request;
    state.requests.push({ method, path, headers });
    const { pathname, searchParams } = new URL(path, "http://localhost");
    const address = `${method} ${pathname}`;
    while (state.heldPath === pathname) {
      // The client stopped the request.
      if (response.destroyed) return;
      await wait(10);
    }
    const send = (
      status: number,
      answer?: unknown,
      answerHeaders: Record<string, string> = {},
    ) => {
      response.writeHead(status, {
        "content-type": "application/json",
        ...answerHeaders,
      });
      response.end(answer === undefined ? undefined : JSON.stringify(answer));
    };

    if (pathname.startsWith("/api/auth/device/")) {
      if (state.signIn === "limited") {
        const message = "Too many requests. Please try again later.";
        return send(429, { message }, { "x-retry-after": "10" });
      }
      if (state.signIn === "broken") return send(400, { message: "Broken" });
      const [contentType = ""] = (headers["content-type"] ?? "").split(";");
      if (contentType.trim().toLowerCase() !== "application/json") {
        const message = `Content-Type "${contentType}" is not allowed.`;
        return send(415, { message });
      }
      const body = parseDeviceBody(await text(request));
      if (!body) {
        return send(400, { message: "Invalid JSON in request body" });
      }
      if (body.client_id !== CLIENT_ID) {
        return send(400, { error: "invalid_grant" });
      }
      if (address === "POST /api/auth/device/code") {
        return send(200, startSignIn());
      }
      if (address === "POST /api/auth/device/token") {
        const answer = checkSignIn(body.device_code);
        if (typeof answer === "string") return send(400, { error: answer });
        return send(200, answer);
      }
    }

    const token = headers.authorization?.replace(/^Bearer /, "") ?? "";
    try {
      if (state.error) {
        throw new ServerError(errorExamples[state.error].answer);
      }
      // The end of a login works a second time too.
      if (address === "DELETE /api/cli/v1/session") {
        tokens.delete(token);
        return send(204);
      }
      if (address === "GET /api/cli/v1/names") {
        return send(200, getNames());
      }
      if (!tokens.has(token)) {
        throw new ServerError(errorExamples.SIGN_IN.answer);
      }
      const client = clientSchema.safeParse(
        headers[CLIENT_HEADER.toLowerCase()],
      );
      if (!client.success) {
        const message = `The header ${CLIENT_HEADER} is missing.`;
        throw new ServerError({ code: "REQUEST", message });
      }
      if (address === "GET /api/cli/v1/session") {
        const answer: SessionAnswer = {
          email: "ada@example.com",
          plus: state.plus,
        };
        return send(200, answer);
      }
      const sendAnswer = (
        answer: ListAnswer | DocsAnswer | GuideAnswer | FilesAnswer | string,
      ) => {
        if (client.data === "mcp" && !state.plus) {
          throw new ServerError({
            code: "PLUS",
            message: "The MCP server needs Ariakit Plus.",
            url: "/plus",
            command: "npx ariakit@latest list",
          });
        }
        if (typeof answer !== "string") return send(200, answer);
        response.writeHead(200, { "content-type": "application/json" });
        response.end(answer);
      };
      if (address === "GET /api/cli/v1/list") {
        return sendAnswer(getList(searchParams));
      }
      if (address === "GET /api/cli/v1/docs") {
        return sendAnswer(getDocs(searchParams));
      }
      if (address === "GET /api/cli/v1/guide") {
        return sendAnswer(getGuide(searchParams));
      }
      if (address === "GET /api/cli/v1/files") {
        return sendAnswer(getFiles(searchParams));
      }
      if (address === "GET /api/cli/v1/model") {
        return sendAnswer(getModelText(searchParams));
      }
      const message = `There is no address ${address}`;
      throw new ServerError({ code: "REQUEST", message });
    } catch (error) {
      if (error instanceof ServerError) {
        return send(serverCodes[error.answer.code], error.answer);
      }
      console.error(error);
      const message = "The test server has a problem.";
      return send(500, { code: "SERVER", message } satisfies ErrorAnswer);
    }
  });

  await new Promise<void>((resolve) => {
    httpServer.listen(0, "127.0.0.1", resolve);
  });
  const address = httpServer.address();
  if (!address || typeof address === "string") {
    throw new Error("The server has no port");
  }

  const server: TestServer = Object.assign(state, {
    url: `http://127.0.0.1:${address.port}`,
    async [Symbol.asyncDispose]() {
      httpServer.closeAllConnections();
      await new Promise((resolve) => httpServer.close(resolve));
    },
  });
  return server;
}
