// Builds versions of the files for the CLI from a checkout, and keeps them. The
// id of a version comes from the texts that it is made of, so the same source
// has the same version, and a change gives a new one.
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import type { VersionList } from "ariakit/protocol";
import type { VersionStore } from "../../../../app/src/lib/versions.ts";

/**
 * All that `buildVersion` reads, and its own code. More than needed only costs
 * a build, but a missing path would leave an old version in place.
 */
const sourcePaths = [
  "app/package.json",
  "app/src/docs",
  "app/src/lib",
  "app/src/recipes",
  "app/src/styles",
  "nextjs/app",
  "nextjs/package.json",
  "packages",
  "tsconfig*.json",
  ":!packages/ariakit-scripts",
  ":!*.test.ts",
  ":!*.test.tsx",
  ":!*.e2e.ts",
  ":!*.perf.ts",
  ":!*.perf.tsx",
];

/** Each one has about 8 MB. A project of an older one needs a new start. */
const MAX_VERSIONS = 20;

/** The source can change while a build reads it. */
const MAX_BUILDS = 3;

const run = promisify(execFile);

/** Opens one file at a time, because a system can limit the open files. */
function readSource(path: string) {
  try {
    return fs.readFileSync(path);
  } catch (error) {
    // Git still lists a file that somebody deleted.
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return;
    }
    throw error;
  }
}

/** Lists the files of a repository, also the ones without a commit. */
async function listFiles(dir: string, patterns: string[]) {
  const args = ["ls-files", "-z", "--cached", "--others", "--exclude-standard"];
  const { stdout } = await run("git", [...args, "--", ...patterns], {
    cwd: dir,
    maxBuffer: 100_000_000,
  });
  return stdout.split("\0").filter(Boolean);
}

/** The id for the source as it is now, also without a commit. */
async function getSourceId(rootDir: string) {
  const files = await listFiles(rootDir, sourcePaths);
  // A repository of its own, so Git does not list its files with the others.
  const plusDir = "app/src/plus";
  if (fs.existsSync(join(rootDir, plusDir, ".git"))) {
    const plusPaths = ["guides", "recipes", "ui"];
    const plusFiles = await listFiles(join(rootDir, plusDir), plusPaths);
    files.push(...plusFiles.map((file) => `${plusDir}/${file}`));
  }
  const paths = [...new Set(files)].sort();
  const hash = createHash("sha256");
  for (const path of paths) {
    const text = readSource(join(rootDir, path));
    if (!text) continue;
    hash.update(`${path}\0${text.length}\0`).update(text);
  }
  return `local-${hash.digest("hex").slice(0, 10)}`;
}

export interface LocalStoreParams {
  /** The checkout. */
  rootDir: string;
  /** Where the versions stay. */
  cacheDir: string;
  /** Writes the version with this id into the folder. */
  build: (id: string, dir: string) => Promise<void>;
}

export interface LocalStore extends VersionStore {
  /** Builds the version of the checkout if it is not there yet. */
  prepare: () => Promise<string>;
}

/** The saved versions of a checkout. The one of its source is the newest. */
export function createLocalStore({
  rootDir,
  cacheDir,
  build,
}: LocalStoreParams): LocalStore {
  const versionsDir = join(cacheDir, "versions");
  let running: Promise<string> | undefined;

  /** From the oldest to the newest. */
  const getSavedVersions = () =>
    fs
      .readdirSync(versionsDir)
      // The system can put other files there, such as `.DS_Store`.
      .filter((id) => id.startsWith("local-"))
      .map((id) => {
        const { mtimeMs } = fs.statSync(join(versionsDir, id));
        return { id, time: mtimeMs };
      })
      .sort((a, b) => a.time - b.time)
      .map(({ id }) => id);

  const saveVersion = (id: string, dir: string) => {
    try {
      fs.renameSync(dir, join(versionsDir, id));
    } catch (error) {
      // Another process of this checkout can be faster.
      if (!fs.existsSync(join(versionsDir, id))) throw error;
    }
    for (const old of getSavedVersions().slice(0, -MAX_VERSIONS)) {
      fs.rmSync(join(versionsDir, old), { recursive: true, force: true });
    }
  };

  const buildSource = async () => {
    fs.mkdirSync(versionsDir, { recursive: true });
    for (let i = 0; i < MAX_BUILDS; i++) {
      const id = await getSourceId(rootDir);
      if (fs.existsSync(join(versionsDir, id))) return id;
      using temp = fs.mkdtempDisposableSync(join(cacheDir, "build-"));
      const dir = join(temp.path, id);
      await build(id, dir);
      // Otherwise, the version can have texts that its id does not stand for.
      if ((await getSourceId(rootDir)) !== id) continue;
      saveVersion(id, dir);
      return id;
    }
    throw new Error("The files of this checkout changed during each build");
  };

  // Calls at the same time wait for the same build.
  const prepare = () => {
    running ??= buildSource().finally(() => {
      running = undefined;
    });
    return running;
  };

  const readJson = async (path: string): Promise<unknown> => {
    const text = readSource(path);
    return text ? JSON.parse(text.toString()) : null;
  };

  const readList = async (): Promise<VersionList> => {
    const latest = await prepare();
    const ids = getSavedVersions().filter((id) => id !== latest);
    // No answer needs these commits. They are in the manifests, and the one of
    // another branch can have a form that this source does not know.
    const versions = [...ids, latest].map((id) => ({ id, commit: "" }));
    return { format: 1, latest, versions };
  };

  return {
    prepare,
    read: (path) =>
      path === "versions.json" ? readList() : readJson(join(cacheDir, path)),
    async open(path) {
      const file = join(cacheDir, path);
      if (!fs.existsSync(file)) return null;
      return (await fs.openAsBlob(file)).stream();
    },
  };
}
