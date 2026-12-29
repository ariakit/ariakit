import { expect, test } from "vitest";
import { composeDocs } from "./compose-docs.ts";
import type { DocsAnswer, FileId } from "./protocol.ts";
import { getModel, getVersion } from "./test-utils/fixtures.ts";

const version = getVersion("2026-12-15");

test("an example can import only the styles of a component", async () => {
  const { manifest } = version;
  const name = "input/labeled";
  const id = "examples/input/labeled.tsx";
  const styles: FileId = "components/frame.styles.ts";
  const importText = "../../components/frame.styles.ts";
  const [info, frame] = [manifest.files[id], manifest.items["ui/frame"]];
  if (!info || !frame) throw new Error(`The fixtures have no ${name}`);
  const answer: DocsAnswer = {
    version: manifest.version,
    latest: manifest.version,
    name,
    docs: "",
    source: { [id]: `import { frame } from "${importText}";\n` },
    manifest: {
      ...manifest,
      items: {
        ...manifest.items,
        "ui/frame": { ...frame, own: [...frame.own, styles] },
      },
      files: {
        ...manifest.files,
        [id]: { ...info, imports: { [importText]: styles } },
        [styles]: { imports: {}, exports: ["frame"], license: "MIT" },
      },
    },
    // The server finds it by all files of the component.
    components: ["ui/frame"],
  };
  const composed = await composeDocs({ answer, model: getModel(version) });
  expect(composed.manifest.files[id]?.imports).toEqual({
    [importText]: "components/frame.tsx",
  });
  expect(composed.source).toEqual(answer.source);
});
