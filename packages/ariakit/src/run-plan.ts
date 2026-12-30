import { resolve } from "node:path";
import type { Command } from "commander";
import type { Failure } from "./api.ts";
import { changeProject } from "./change-project.ts";
import type { FindFormattersOptions } from "./format.ts";
import { installPackages } from "./install-packages.ts";
import { cwdOption, jsonOption, printNote, runCommand } from "./output.ts";
import type { CwdOptions, JsonOptions } from "./output.ts";
import { findProject } from "./project.ts";
import type { InstallCommand, Plan, Result } from "./protocol.ts";
import { hasPerson } from "./terminal.ts";

/** After this time, a person wants to know what the program waits for. */
const WAITING_TIME = 1_000;

export interface PlanOptions extends CwdOptions, JsonOptions {
  dryRun?: boolean;
  /** False with `--no-install`. */
  install?: boolean;
}

/** Adds the options of each command that changes a project. */
export function addPlanOptions(command: Command) {
  return command
    .option("--dry-run", "show what would change, and write nothing")
    .option("--no-install", "show the command that installs the packages")
    .option(...cwdOption)
    .option(...jsonOption);
}

/**
 * The texts are only in the JSON of `--dry-run`, because they are megabytes.
 */
function hideFileTexts(key: string, value: unknown) {
  return key === "text" || key === "before" ? undefined : value;
}

export interface PlanOutcome {
  plan: Plan;
  /** Nothing was written. */
  isDryRun: boolean;
  /** False with `--no-install`. */
  canInstall: boolean;
  /** The packages of the plan are there now. */
  isInstalled: boolean;
}

export interface MakePlanParams {
  /** Absolute. */
  project: string;
  signal: AbortSignal;
  onFormat?: FindFormattersOptions["onFormat"];
}

export interface RunPlanParams {
  options: PlanOptions;
  /** Makes the plan, and changes nothing. It runs once for each result. */
  makePlan: (params: MakePlanParams) => Promise<Result<Plan>>;
  /**
   * Asks the person about a plan that failed, and returns whether the command
   * must make it again. It runs without a lock, so nobody waits for the answer.
   * Never called with `--dry-run` or `--json`, or without a person.
   */
  ask?: (failure: Failure, signal: AbortSignal) => Promise<boolean>;
  /** What the command did, or what it would do. */
  getText: (outcome: PlanOutcome) => string;
}

/** Whether `ask` can run. */
export function canAsk({ dryRun, json }: PlanOptions) {
  return !dryRun && !json && hasPerson();
}

/**
 * Says which program of the project runs, when it needs more than a moment.
 * Between its runs, the program can wait for a request, and this time does not
 * count.
 */
function createFormatNote(): FindFormattersOptions["onFormat"] {
  let restTime = WAITING_TIME;
  let running = 0;
  let startTime = 0;
  let timer: NodeJS.Timeout | undefined;
  let isPrinted = false;
  return (message) => {
    if (!running++ && !isPrinted) {
      startTime = performance.now();
      timer = setTimeout(() => {
        printNote(message);
        isPrinted = true;
      }, restTime);
    }
    return () => {
      if (--running) return;
      clearTimeout(timer);
      restTime -= performance.now() - startTime;
    };
  };
}

/**
 * Runs a command that changes a project: finds the project, makes the plan,
 * installs the packages, writes the files, and prints the result.
 */
export function runPlan({
  options,
  makePlan: makePlanOnce,
  ask,
  getText,
}: RunPlanParams) {
  const { cwd = ".", dryRun: isDryRun = false, json } = options;
  const canInstall = options.install ?? true;
  let isInstalled = false;

  const makePlan = (params: MakePlanParams) => {
    const onFormat = json ? undefined : createFormatNote();
    return makePlanOnce({ ...params, onFormat });
  };

  const writePlan = ({ project, signal }: MakePlanParams) => {
    const install = async (command: InstallCommand) => {
      isInstalled = await installPackages({ command, cwd: project, signal });
      return isInstalled;
    };
    let planning: ReturnType<typeof makePlan> | undefined;
    const timer = setTimeout(() => {
      console.error("Another command changes this project. Waiting.");
    }, WAITING_TIME);
    return changeProject({
      project,
      signal,
      plan() {
        clearTimeout(timer);
        planning = makePlan({ project, signal });
        return planning;
      },
      install: canInstall ? install : undefined,
    }).finally(async () => {
      clearTimeout(timer);
      // After Ctrl+C, the plan can still check the code of a sign-in. A code
      // works only one time, so the program must not end before that.
      await planning?.catch(() => {});
    });
  };

  return runCommand({
    json,
    run: async (signal) => {
      const project = findProject(resolve(cwd));
      if (!project.ok) return project;
      const params = { project: project.value, signal };
      if (isDryRun) return makePlan(params);
      while (true) {
        const result = await writePlan(params);
        if (result.ok || !ask || !canAsk(options)) return result;
        if (!(await ask(result, signal))) return result;
      }
    },
    getText: (plan) => getText({ plan, isDryRun, canInstall, isInstalled }),
    replacer: isDryRun ? undefined : hideFileTexts,
    stopText: "Stopped, and nothing was written.",
    isReadOnly: isDryRun,
  });
}
