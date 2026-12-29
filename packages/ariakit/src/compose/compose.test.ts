import { join } from "node:path";
import { expect, test } from "vitest";
import { createProjectComposer } from "../place-composed.ts";
import type { FileId, Manifest } from "../protocol.ts";
import { fixturesPath, getModel, getVersion } from "../test-utils/fixtures.ts";
import { ComposeError, createComposer } from "./compose.ts";

const folder = "src/ui";
const version = getVersion("2026-12-01");
const model = getModel(version);

function getProjectComposer(manifest: Manifest = version.manifest) {
  const folders = { examples: "src", components: folder, styles: folder };
  return createProjectComposer({
    model,
    manifest,
    settings: { folders, endings: "keep", useClient: false },
    packages: [],
  });
}

// `update` and `add` make the files of a project again to find the edits in
// them. So the files of a version that people have must never change, also not
// with another version of the formatter.
test("the files of a saved version never change", async () => {
  const composer = getProjectComposer();
  const sets = [
    { names: ["button"] },
    { names: ["button", "input"] },
    { names: ["button", "card"] },
    {
      names: ["button", "input"],
      whole: {
        "styles/button.ts#button": [
          "styles/control.ts#control",
          "styles/frame.ts#frame",
        ],
      },
    },
  ];
  const texts: string[] = [];
  for (const { names, whole } of sets) {
    const components = composer.add({ components: [], names, whole });
    const { texts: files } = await composer.compose({ components, whole });
    texts.push(`# ${names.join(" ")}${whole ? ", with a whole button" : ""}`);
    for (const [path, text] of Object.entries(files)) {
      texts.push(`## ${path}\n\n${text}`);
    }
  }
  await expect(texts.join("\n")).toMatchFileSnapshot(
    join(fixturesPath, "composed.txt"),
  );
});

test("an example gets the composed file of a style recipe", async () => {
  const id = "examples/dialog.tsx";
  const text = "../components/frame.styles.ts";
  const styles: FileId = "components/frame.styles.ts";
  const { manifest } = version;
  const info = manifest.files[id];
  if (!info) throw new Error(`There is no ${id}`);
  const files = {
    ...manifest.files,
    [id]: { ...info, imports: { [text]: styles } },
  };
  const composer = getProjectComposer({ ...manifest, files });
  const composed = await composer.compose({ components: ["frame"] });
  const examples = await composer.getExamples(
    { [id]: `import { frame } from "${text}";\n` },
    composed.version.manifest,
  );
  expect(examples.manifest.files[id]?.imports).toEqual({
    [text]: "components/frame.tsx",
  });
});

test("the order of the components changes nothing", () => {
  const { add, compose } = createComposer(model);
  const { components } = model;
  const reversed = [...components].reverse();
  expect(compose({ components: reversed })).toEqual(compose({ components }));
  // One `add` for each component also gives the same.
  let current: string[] = [];
  for (const name of reversed) {
    current = add({ components: current, names: [name] });
  }
  expect(current).toEqual(add({ components: [], names: components }));
});

test("names the components that the model does not have", () => {
  const { compose } = createComposer(model);
  const components = ["button", "tabs"];
  expect(() => compose({ components })).toThrow(ComposeError);
  try {
    compose({ components });
  } catch (error) {
    expect(error).toMatchObject({ components: ["tabs"] });
  }
});
