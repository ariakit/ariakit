import { expect, test } from "vitest";
import { getModelHash } from "../model-cache.ts";
import type { FileId, Manifest } from "../protocol.ts";
import { getModel, getVersion, versionList, versions } from "./fixtures.ts";

test("the list has both versions, and the second one is the newest", () => {
  expect(versionList.versions.map((version) => version.id)).toEqual(versions);
  expect(versionList.latest).toBe(versions[1]);
});

test.each(versions)("version %s is complete", (version) => {
  const data = getVersion(version);
  const { manifest, files, docs, plus, modelTexts } = data;
  const { items, packages } = manifest;
  // The keys of a record are strings for TypeScript.
  const infos = Object.entries(manifest.files) as [
    FileId,
    Manifest["files"][FileId],
  ][];

  expect(manifest.version).toBe(version);
  expect(manifest.models).toEqual({ free: getModelHash(modelTexts.free) });
  expect(getModel(data).components.map((name) => `ui/${name}`)).toEqual(
    Object.keys(items).filter((name) => name.startsWith("ui/")),
  );
  expect(Object.keys(docs).sort()).toEqual(Object.keys(items).sort());

  const own = new Set(Object.values(items).flatMap((item) => item.own));
  const examples = [...own].filter((id) => id.startsWith("examples/")).sort();
  expect(Object.keys({ ...files, ...plus }).sort()).toEqual(examples);
  const needed = [...own].flatMap((id) => [
    id,
    ...Object.values(manifest.files[id]?.imports ?? {}),
  ]);
  expect(infos.map(([id]) => id).sort()).toEqual([...new Set(needed)].sort());

  for (const [id, info] of infos) {
    const text = files[id] ?? plus[id];
    expect(id in plus, id).toBe(info.license === "Ariakit Plus");
    for (const importText of Object.keys(info.imports)) {
      if (text != null) expect(text, id).toContain(`"${importText}"`);
    }
    for (const name of [
      ...(info.packages ?? []),
      ...(info.devPackages ?? []),
    ]) {
      expect(packages, id).toHaveProperty([name]);
    }
  }
  for (const [name, item] of Object.entries(items)) {
    expect(manifest.groups, name).toHaveProperty([item.group]);
    expect(item.own[0], name).toBe(item.entry);
  }
});
