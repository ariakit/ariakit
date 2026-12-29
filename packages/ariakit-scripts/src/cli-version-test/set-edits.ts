// Edits the files of a component as a person does, and then adds another one
// that needs a part of the same code.
import { changeFiles } from "ariakit/change-files";
import type { EditedAnswer, PlacedFiles } from "ariakit/change-files";
import { createImportGraph, findImportLoop } from "ariakit/import-graph";
import { createProjectComposer } from "ariakit/place-composed";
import type { TestVersion } from "./projects.ts";
import type { ComponentSets } from "./sets.ts";

const MARK = " /* mine */";

const answers: (EditedAnswer | undefined)[] = [undefined, "keep", "split"];

/** Changes one line in each merged style recipe. */
function edit({ texts, pieces }: PlacedFiles, seed: number) {
  return new Map(
    Object.entries(texts).map(([path, text]) => {
      const recipes = pieces[path]?.filter(({ merged }) => merged) ?? [];
      const edited = recipes.reduce((text, piece) => {
        const lines = piece.text.split("\n");
        const places = lines.flatMap((line, index) =>
          // A class, or a variant with its value on the same line.
          /^\s+"[^"]*",$|^ {4}\$\w+: .*,$/.test(line) ? [index] : [],
        );
        const place = places[seed % places.length];
        if (place == null) return text;
        const newText = lines.with(place, `${lines[place]}${MARK}`).join("\n");
        return text.replace(piece.text, () => newText);
      }, text);
      return [path, edited];
    }),
  );
}

function countMarks(texts: Map<string, string>) {
  return [...texts.values()].join().split(MARK).length - 1;
}

/**
 * Adds one other component to each one, because all of them would take many
 * minutes. `findLostEdits` looks at all of them, but not at an edited text.
 */
export async function checkSetEdits(
  { model, manifest }: TestVersion,
  { edited }: ComponentSets,
) {
  const folder = "src/components/ui";
  const composer = createProjectComposer({
    model,
    manifest,
    settings: {
      folders: { examples: folder, components: folder, styles: folder },
      endings: "keep",
      useClient: false,
    },
    packages: [],
  });
  // Without a format of the project, each line can look like an edit.
  const format = async (_path: string, text: string) => text;
  const forms = [{ name: "ours", format }];
  const empty = createImportGraph([]);
  const problems: string[] = [];
  for (const [index, component] of model.components.entries()) {
    const sets = edited.filter(({ before }) => before.name === component);
    // The next component gets another one.
    const set = sets[(index * 7) % sets.length];
    if (!set) continue;
    const { components, before } = set;
    const base = await composer.compose({ components: before.components });
    const mine = edit(base, index);
    const count = countMarks(mine);
    if (!count) continue;
    for (const answer of answers) {
      const name = `${set.name}, and ${answer ?? "no"} as the answer`;
      const result = await changeFiles({
        base,
        getNext: (whole) => composer.compose({ components, whole }),
        whole: {},
        mine,
        forms,
        answer,
      });
      if (!result.ok) {
        const isQuestion = "edited" in result;
        // It can ask, but not after an answer.
        if (isQuestion && !answer) continue;
        const reason = isQuestion ? "a question" : result.failure.message;
        problems.push(`${name}: stops with ${reason}`);
        continue;
      }
      const after = new Map(mine);
      for (const { path, text } of result.value.files) {
        if (text == null) {
          after.delete(path);
        } else {
          after.set(path, text);
        }
      }
      if (countMarks(after) !== count) {
        problems.push(`${name}: loses an edit`);
      }
      const graph = createImportGraph(after);
      const loop = findImportLoop({ before: empty, after: graph, ours: empty });
      if (loop) {
        problems.push(
          `${name}: ${loop.importer} and ${loop.imported} import each other in a circle`,
        );
      }
    }
  }
  return problems;
}
