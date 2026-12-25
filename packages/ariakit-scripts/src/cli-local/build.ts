// Builds one version in a thread of its own. The MCP server can answer
// meanwhile, and the next build loads the changed code again.
import { workerData } from "node:worker_threads";
import { z } from "zod";
import { buildVersion } from "../../../../app/src/lib/cli-version.ts";
import { getCommit, writeVersion } from "../cli-version.ts";

const { id, dir, rootDir } = z
  .object({ id: z.string(), dir: z.string(), rootDir: z.string() })
  .parse(workerData);

const commit = getCommit(rootDir);
writeVersion(dir, await buildVersion({ version: id, commit, source: rootDir }));
