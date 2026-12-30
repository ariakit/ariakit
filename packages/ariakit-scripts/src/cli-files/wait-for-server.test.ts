import { afterEach, expect, test, vi } from "vitest";
import { waitForServer } from "./wait-for-server.ts";

const site = "https://site.example.com";
const options = { site, timeout: 5000, interval: 1 };
const version = { id: "2027-01-15", commit: "b" };
const readVersion = async () => ({ listed: version, latest: version });

/** The server goes through its answers, and stays at the last one. */
function stubServer(...answers: (() => Response)[]) {
  const fetchMock = vi.fn(async (_url: string) => {
    const [answer, ...rest] = answers;
    if (!answer) throw new Error("No answer left");
    if (rest.length) {
      answers = rest;
    }
    return answer();
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function names(version: string | null, commit: string | null) {
  return () => Response.json({ version, commit, names: {} });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

test("waits until the server has the version", async () => {
  const fetchMock = stubServer(
    names(null, null),
    names("2027-01-14", "a"),
    () => new Response(null, { status: 503 }),
    () => new Response("<html>"),
    names(version.id, version.commit),
  );
  expect(await waitForServer(readVersion, options)).toBe(version);
  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(
    Array.from({ length: 5 }, () => `${site}/api/cli/v1/names`),
  );
});

test.for([
  { event: "a later release", next: { id: "2027-01-16", commit: "c" } },
  { event: "a rollback", next: { id: "2027-01-14", commit: "a" } },
])("takes the version of $event", async ({ next }) => {
  let latest = version;
  const fetchMock = stubServer(
    () => {
      // The server still has the version of before.
      latest = next;
      return names("2027-01-13", "0")();
    },
    names(next.id, next.commit),
  );
  const readVersions = async () => ({ listed: version, latest });
  expect(await waitForServer(readVersions, options)).toBe(next);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test("takes its own version when the server does not have the next one yet", async () => {
  stubServer(names(version.id, version.commit));
  const latest = { id: "2027-01-16", commit: "c" };
  const readVersions = async () => ({ listed: version, latest });
  expect(await waitForServer(readVersions, options)).toBe(version);
});

test.for([
  { answer: names("2027-01-14", "b"), problem: "has version 2027-01-14" },
  { answer: names(version.id, "a"), problem: "of commit a, and not" },
  {
    answer: () => new Response(null, { status: 500 }),
    problem: `500 for ${site}/api/cli/v1/names`,
  },
])("says after the timeout: $problem", async ({ answer, problem }) => {
  stubServer(answer);
  await expect(
    waitForServer(readVersion, { ...options, timeout: 100 }),
  ).rejects.toThrow(problem);
});

test("names both versions when the site has none of them", async () => {
  stubServer(names("2027-01-14", "a"));
  const latest = { id: "2027-01-16", commit: "c" };
  const readVersions = async () => ({ listed: version, latest });
  await expect(
    waitForServer(readVersions, { ...options, timeout: 100 }),
  ).rejects.toThrow("and not 2027-01-15 of b or 2027-01-16 of c");
});

test("stops a request that gets no answer", async () => {
  const fetchMock = vi.fn(
    (_url: string, { signal }: { signal: AbortSignal }) =>
      new Promise((_resolve, reject) => {
        signal.addEventListener("abort", () => reject(signal.reason));
      }),
  );
  vi.stubGlobal("fetch", fetchMock);
  await expect(
    waitForServer(readVersion, { ...options, timeout: 100 }),
  ).rejects.toThrow("No answer");
});
