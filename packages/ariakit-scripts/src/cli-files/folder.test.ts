import fs from "node:fs";
import os from "node:os";
import { join } from "node:path";
import { getVersion, lockComponents } from "ariakit/test-utils/fixtures";
import { expect, test } from "vitest";
import type { VersionFolder } from "./folder.ts";
import { getVersionHash, readVersionFolder } from "./folder.ts";

const versionDir = join(
  import.meta.dirname,
  "../../../ariakit/fixtures/versions/2026-12-15",
);
const version = readVersionFolder(versionDir);
const { manifest } = getVersion("2026-12-15");

function withFile(name: string, text: string): VersionFolder {
  return { ...version, files: new Map(version.files).set(name, text) };
}

function withManifest(change: object) {
  const text = JSON.stringify({ ...manifest, ...change });
  return withFile("manifest.json", text);
}

test("has the same hash when only the saved versions changed", () => {
  expect(manifest.gone).not.toEqual([]);
  const hash = getVersionHash(version);
  expect(getVersionHash(withManifest({ version: "2027-01-01-2" }))).toBe(hash);
  const gone = manifest.gone.slice(1);
  expect(getVersionHash(withManifest({ gone }))).toBe(hash);
});

test("has another hash when a file changed", () => {
  const hashes = new Set([getVersionHash(version)]);
  hashes.add(getVersionHash(withManifest({ commit: "b".repeat(40) })));
  for (const [name, text] of version.files) {
    if (name === "manifest.json") continue;
    hashes.add(getVersionHash(withFile(name, `${text}\n`)));
  }
  expect(hashes.size).toBe(version.files.size + 1);
});

test("has the manifest as the last file", () => {
  expect([...version.files.keys()]).toEqual([
    "files.json",
    "plus/dialog/wizard.json",
    "plus/navigation/steps.json",
    "docs.json",
    "guides.json",
    "model.json",
    "manifest.json",
  ]);
});

test("needs the model of the components with Ariakit Plus", () => {
  using tempDir = fs.mkdtempDisposableSync(join(os.tmpdir(), "folder-test-"));
  const dir = tempDir.path;
  fs.cpSync(versionDir, dir, { recursive: true });
  const locked = lockComponents(getVersion("2026-12-15"), ["separator"]);
  const write = (name: string, text = "") =>
    fs.writeFileSync(join(dir, name), text);
  write("manifest.json", JSON.stringify(locked.manifest));
  // The free part has fewer components now.
  expect(() => readVersionFolder(dir)).toThrow(
    "The manifest has the hash of another model.json",
  );
  write("model.json", locked.modelTexts.free);
  expect(() => readVersionFolder(dir)).toThrow("plus-model.json");
  write("plus-model.json", locked.modelTexts.plus);
  expect([...readVersionFolder(dir).files.keys()]).toContain("plus-model.json");
});

test.each([
  ["files.json", "examples/dialog.tsx", "examples/other.tsx"],
  ["plus/dialog/wizard.json", "examples/dialog/wizard.tsx", "examples/x.tsx"],
  ["docs.json", "dialog", "other"],
])(
  "refuses a folder when %s does not fit the manifest",
  (file, name, other) => {
    using tempDir = fs.mkdtempDisposableSync(join(os.tmpdir(), "folder-test-"));
    const dir = tempDir.path;
    fs.cpSync(versionDir, dir, { recursive: true });
    expect(readVersionFolder(dir)).toEqual(version);
    const path = join(dir, file);
    const content = JSON.parse(fs.readFileSync(path, "utf8"));

    const { [name]: removed, ...rest } = content;
    expect(removed).toBeTypeOf("string");
    fs.writeFileSync(path, JSON.stringify(rest));
    expect(() => readVersionFolder(dir)).toThrow(
      `${file} does not have ${name}`,
    );

    fs.writeFileSync(path, JSON.stringify({ ...content, [other]: "" }));
    expect(() => readVersionFolder(dir)).toThrow(
      `${file} has ${other}, which the manifest does not have there`,
    );

    fs.rmSync(path);
    expect(() => readVersionFolder(dir)).toThrow("ENOENT");
  },
);

test.each([
  ["guides.json", { design: null }, "design"],
  ["model.json", { format: 1 }, "Expected the model"],
])("refuses a folder with a broken or missing %s", (file, content, error) => {
  using tempDir = fs.mkdtempDisposableSync(join(os.tmpdir(), "folder-test-"));
  const dir = tempDir.path;
  fs.cpSync(versionDir, dir, { recursive: true });
  const path = join(dir, file);
  fs.writeFileSync(path, JSON.stringify(content));
  expect(() => readVersionFolder(dir)).toThrow(error);
  fs.rmSync(path);
  expect(() => readVersionFolder(dir)).toThrow("ENOENT");
});

test("refuses a file of a Plus example among the free files", () => {
  using tempDir = fs.mkdtempDisposableSync(join(os.tmpdir(), "folder-test-"));
  const dir = tempDir.path;
  fs.cpSync(versionDir, dir, { recursive: true });
  const path = join(dir, "files.json");
  const content = JSON.parse(fs.readFileSync(path, "utf8"));
  const id = "examples/dialog/wizard.tsx";
  fs.writeFileSync(path, JSON.stringify({ ...content, [id]: "" }));
  expect(() => readVersionFolder(dir)).toThrow(`files.json has ${id}`);
});

test("accepts a Plus example that shares a file with a free one", () => {
  using tempDir = fs.mkdtempDisposableSync(join(os.tmpdir(), "folder-test-"));
  const dir = tempDir.path;
  fs.cpSync(versionDir, dir, { recursive: true });
  const { "dialog/wizard": item } = manifest.items;
  const own = [...(item?.own ?? []), "examples/dialog.tsx"];
  const items = { ...manifest.items, "dialog/wizard": { ...item, own } };
  const text = JSON.stringify({ ...manifest, items });
  fs.writeFileSync(join(dir, "manifest.json"), text);
  expect(readVersionFolder(dir).files.get("manifest.json")).toBe(text);
});
