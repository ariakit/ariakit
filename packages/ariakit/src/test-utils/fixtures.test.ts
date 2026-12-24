import { createHash } from "node:crypto";
import { expect, test } from "vitest";
import type { FileId, Manifest } from "../protocol.ts";
import { getFiles, getVersion, versionList, versions } from "./fixtures.ts";

function getHash(text: string) {
  return createHash("sha256").update(text).digest("hex");
}

/** The files and all files that they import, without the CSS files. */
function followImports(manifest: Manifest, ids: FileId[]) {
  const found = new Set<FileId>();
  const add = (id: FileId) => {
    if (found.has(id)) return;
    found.add(id);
    for (const target of Object.values(manifest.files[id]?.imports ?? {})) {
      add(target);
    }
  };
  ids.forEach(add);
  return [...found].sort();
}

test("the list has both versions, and the second one is the newest", () => {
  expect(versionList.versions.map((version) => version.id)).toEqual(versions);
  expect(versionList.latest).toBe(versions[1]);
});

test.each(versions)("version %s is complete", (version) => {
  const { manifest, files, docs, plus } = getVersion(version);
  const { items, styleOrder, packages } = manifest;
  // The keys of a record are strings for TypeScript.
  const infos = Object.entries(manifest.files) as [
    FileId,
    Manifest["files"][FileId],
  ][];

  expect(manifest.version).toBe(version);
  expect({ ...files, ...plus }).toEqual(
    getFiles(
      version,
      infos.map(([id]) => id),
    ),
  );
  expect(Object.keys(docs).sort()).toEqual(Object.keys(items).sort());

  for (const [id, info] of infos) {
    const text = files[id] ?? plus[id] ?? "";
    expect(info.hash, `The hash of ${id}`).toBe(getHash(text));
    expect(id in plus, id).toBe(info.license === "Ariakit Plus");
    for (const [importText, target] of Object.entries(info.imports)) {
      expect(text, id).toContain(`"${importText}"`);
      expect(manifest.files, id).toHaveProperty([target]);
    }
    for (const name of [
      ...(info.packages ?? []),
      ...(info.devPackages ?? []),
    ]) {
      expect(packages, id).toHaveProperty([name]);
    }
    for (const style of info.styles ?? []) {
      expect(styleOrder, id).toContain(style);
    }
  }
  const styles = infos.map(([id]) => id).filter((id) => id.endsWith(".css"));
  expect([...styleOrder].sort()).toEqual(styles);

  for (const [name, item] of Object.entries(items)) {
    expect(manifest.groups, name).toHaveProperty([item.group]);
    expect(item.own[0], name).toBe(item.entry);
    expect(item.files, name).toEqual(followImports(manifest, item.own));
  }
});
