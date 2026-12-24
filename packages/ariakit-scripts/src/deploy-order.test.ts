import { afterEach, expect, test, vi } from "vitest";
import { assertDeployOrder } from "./deploy-order.ts";

interface Deployment {
  sha: string;
  /** The newest first. */
  states: string[];
  login?: string;
  /** Vercel adds its status to a deployment of ours for the same commit. */
  vercelStatus?: boolean;
}

/** The newest deployment comes first, and the newest commit comes last. */
function stubGitHub(deployments: Deployment[], commits: string[]) {
  const fetchMock = vi.fn(async (url: string) => {
    const { pathname, searchParams } = new URL(url);
    const path = pathname.replace("/repos/ariakit/ariakit/", "");
    if (path === "deployments") {
      expect(searchParams.get("environment")).toBe("Production");
      const size = Number(searchParams.get("per_page"));
      const start = (Number(searchParams.get("page")) - 1) * size;
      return Response.json(
        deployments
          .map(({ sha, login = "maintainer" }, id) => {
            return { id, sha, creator: { login } };
          })
          .slice(start, start + size),
      );
    }
    const [, id] = path.match(/^deployments\/(\d+)\/statuses$/) ?? [];
    if (id) {
      const deployment = deployments[Number(id)];
      const statuses = deployment?.states.map((state) => {
        return { state, creator: { login: "maintainer" } };
      });
      if (deployment?.vercelStatus) {
        statuses?.unshift({
          state: "success",
          creator: { login: "vercel[bot]" },
        });
      }
      return Response.json(statuses ?? []);
    }
    const [, base = "", head = ""] =
      path.match(/^compare\/(\w+)\.\.\.(\w+)$/) ?? [];
    const distance = commits.indexOf(head) - commits.indexOf(base);
    if (distance > 0) return Response.json({ status: "ahead" });
    if (distance < 0) return Response.json({ status: "behind" });
    return Response.json({ status: "identical" });
  });
  vi.stubGlobal("fetch", fetchMock);
}

function deploy(commit: string) {
  return assertDeployOrder({
    commit,
    repository: "ariakit/ariakit",
    token: "token",
  });
}

const commits = ["old", "current", "next"];
const success = ["success", "in_progress", "waiting"];

afterEach(() => {
  vi.unstubAllGlobals();
});

test("deploys the same commit and a newer one", async () => {
  stubGitHub([{ sha: "current", states: success }], commits);
  await expect(deploy("current")).resolves.toBeUndefined();
  await expect(deploy("next")).resolves.toBeUndefined();
});

test("stops when production has a newer commit", async () => {
  stubGitHub(
    [
      { sha: "current", states: success },
      { sha: "old", states: success },
    ],
    commits,
  );
  await expect(deploy("old")).rejects.toThrow(
    "Production has current, and old is not newer",
  );
});

test("ignores deployments that did not reach production", async () => {
  stubGitHub(
    [
      // The run that asks.
      { sha: "current", states: ["in_progress", "waiting"] },
      { sha: "next", states: ["failure", "in_progress", "waiting"] },
      { sha: "next", states: [] },
      { sha: "old", states: success },
    ],
    commits,
  );
  await expect(deploy("current")).resolves.toBeUndefined();
});

test("ignores the status that Vercel adds to a deployment that waits", async () => {
  const waiting = { states: ["waiting"], vercelStatus: true };
  const current = { sha: "current", states: success };

  // The run that asks has an older commit than production.
  stubGitHub([{ sha: "old", ...waiting }, current], commits);
  await expect(deploy("old")).rejects.toThrow("Production has current");

  // A newer release did not reach production yet.
  stubGitHub([{ sha: "next", ...waiting }, current], commits);
  await expect(deploy("current")).resolves.toBeUndefined();
});

test("ignores the legacy website, also on more than one page", async () => {
  const legacy = Array.from({ length: 150 }, () => {
    return { sha: "next", states: ["success"], login: "vercel[bot]" };
  });
  stubGitHub([...legacy, { sha: "current", states: success }], commits);
  await expect(deploy("current")).resolves.toBeUndefined();
  await expect(deploy("old")).rejects.toThrow("Production has current");
});

test("deploys when production has no deployment yet", async () => {
  stubGitHub([], commits);
  await expect(deploy("old")).resolves.toBeUndefined();
});
