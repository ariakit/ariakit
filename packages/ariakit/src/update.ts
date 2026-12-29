// Makes the plan for `update`, which brings our files in a project to another
// version. It writes nothing.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { checkPlan } from "./change-project.ts";
import { CONFIG_FILE } from "./config.ts";
import { catchFileFailure } from "./file-failure.ts";
import { createFileFormat } from "./format-files.ts";
import type { FindFormattersOptions } from "./format.ts";
import { getModel } from "./get-model.ts";
import { getInstallCommand } from "./install-command.ts";
import { checkRanges, checkRequirements, comparePackages } from "./packages.ts";
import type { PackageProblems } from "./packages.ts";
import { readProject } from "./project.ts";
import type {
  Manifest,
  Plan,
  PlanUpdate,
  Result,
  UpdateOptions,
} from "./protocol.ts";
import { getFiles } from "./requests.ts";
import type { GetFilesParams } from "./requests.ts";
import type { ImportConfig } from "./source.ts";
import { getEndings } from "./tsconfig.ts";
import { updateComposed } from "./update-composed.ts";

/** The packages that our files need, with the ones for development apart. */
function getPackages(manifest: Manifest) {
  const infos = Object.values(manifest.files);
  const pick = (type: "packages" | "devPackages") => {
    const names = infos.flatMap((info) => info[type] ?? []);
    const result: Record<string, string> = {};
    for (const name of [...new Set(names)].sort()) {
      const range = manifest.packages[name];
      if (!range) throw new Error(`The new version has no range for ${name}`);
      result[name] = range;
    }
    return result;
  };
  return { normal: pick("packages"), dev: pick("devPackages") };
}

export interface PlanUpdateOptions
  extends UpdateOptions, Pick<FindFormattersOptions, "onFormat"> {}

async function makePlan({
  client,
  project: path,
  version,
  mine = [],
  new: newSide = [],
  isRetry,
  rest,
  getSide,
  signal,
  onFormat,
}: PlanUpdateOptions): Promise<Result<Plan>> {
  const projectResult = readProject(path, client);
  if (!projectResult.ok) {
    if (projectResult.code !== "PROJECT") return projectResult;
    const { packages } = projectResult.data;
    if (!packages) return projectResult;
    // The other packages have nothing to update.
    const updatable = packages.filter((name) =>
      existsSync(join(path, name, CONFIG_FILE)),
    );
    return { ...projectResult, data: { packages: updatable } };
  }
  const project = projectResult.value;
  const { config } = project;
  if (!config) {
    const message = `There is no ${CONFIG_FILE} in ${path}, so there is nothing to update.`;
    return { ok: false, code: "CONFIG", message };
  }

  const getAllFiles = (params: Pick<GetFilesParams, "version" | "from">) =>
    getFiles({ client, names: ["ui/*"], examples: false, signal, ...params });

  // The answer about the version of the project says which one is the newest.
  const current = await getAllFiles({ version: config.version });
  if (!current.ok) return current;
  const nextVersion = version ?? current.value.latest;
  const next =
    nextVersion === config.version
      ? current
      : await getAllFiles({ version: nextVersion, from: config.version });
  if (!next.ok) return next;
  const { notice } = next;
  const { manifest } = next.value;

  const wrongRange = checkRanges(manifest);
  if (wrongRange) return { ...wrongRange, notice };
  // An agent compares and installs the packages itself, as for `add`.
  const requirements =
    client === "cli"
      ? checkRequirements(project, manifest.requires)
      : ({ ok: true, value: {} } as const);
  if (!requirements.ok) return { ...requirements, notice };

  // The project usually brought this one, so nothing loads it again.
  const currentModel = await getModel({
    client,
    manifest: current.value.manifest,
    signal,
  });
  if (!currentModel.ok) return { ...currentModel, notice };
  const nextModel =
    next === current
      ? currentModel
      : await getModel({ client, manifest, signal });
  if (!nextModel.ok) return { ...nextModel, notice };

  const settings: ImportConfig = {
    folders: config.folders,
    imports: config.imports,
    endings: getEndings(path, config.folders.components),
    useClient: config.useClient,
  };
  const result = await updateComposed({
    client,
    project,
    config,
    settings,
    current: { ...current.value, model: currentModel.value },
    next: { ...next.value, model: nextModel.value },
    fileFormat: createFileFormat(path, { client, signal, onFormat }),
    sides: { mine, new: newSide, isRetry, rest },
    getSide,
  });
  if (!result.ok) return { ...result, notice };
  const updated = result.value;
  const { inWay: paths, conflicts } = updated;
  if (paths.length) {
    const files = paths.length > 1 ? "These files are" : "This file is";
    const message = `${files} in the way of a new file of ours: ${paths.join(", ")}.`;
    return { ok: false, code: "EXISTS", message, data: { paths }, notice };
  }

  const { normal, dev } = getPackages(updated.manifest);
  const problems =
    client === "cli"
      ? comparePackages(project, { ...normal, ...dev })
      : { missing: {}, tooOld: {} };
  const packages: PackageProblems = {
    missing: problems.missing,
    tooOld: { ...problems.tooOld, ...requirements.value },
  };
  const install = getInstallCommand({
    project,
    manifest: updated.manifest,
    packages: { ...packages.missing, ...packages.tooOld },
  });
  if (!install.ok) return { ...install, notice };
  const plan: Plan = {
    project: path,
    items: [],
    from: config.version,
    to: next.value.version,
    latest: next.value.latest,
    css: config.css,
    folders: config.folders,
    write: updated.write,
    remove: updated.remove,
    kept: updated.kept,
    conflicts,
    needs: { ...manifest.requires, ...normal, ...dev },
    packages,
    install: install.value,
    notes: updated.notes,
  };
  const tooOld = Object.entries(requirements.value);
  if (tooOld.length) {
    const names = tooOld.map(([name, range]) => `${name} ${range}`).join(", ");
    const message = `This project has a package that is too old. Our files need ${names}.`;
    return { ok: false, code: "PACKAGES", message, data: plan, notice };
  }
  const openConflicts = conflicts.filter(({ side }) => !side);
  if (openConflicts.length) {
    const count = openConflicts.length;
    const files = count > 1 ? `${count} files` : "1 file";
    const message = `The edits in ${files} do not fit the new version.`;
    const data = { ...plan, conflicts: openConflicts };
    return { ok: false, code: "CONFLICT", message, data, notice };
  }
  // Without it, `--dry-run` would show a plan that nobody can write.
  const failure = checkPlan(plan);
  if (failure) return { ...failure, notice };
  return { ok: true, value: plan, notice };
}

export const planUpdate: PlanUpdate = (options: PlanUpdateOptions) =>
  catchFileFailure(() => makePlan(options));
