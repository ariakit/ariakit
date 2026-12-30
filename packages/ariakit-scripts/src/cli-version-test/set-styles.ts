// Compiles the stylesheets of sets of components with Tailwind CSS, and
// compares the rules for their classes with the ones that all of our
// stylesheets give.
import fs from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import type { Composition } from "ariakit/compose";
import { readCssNodes } from "ariakit/compose/parse-css";
import type { Project, TestVersion } from "./projects.ts";
import { getCodeFiles, getRecipeChain, getRecipes, getText } from "./sets.ts";
import type { ComponentSet } from "./sets.ts";
import { getClassNames, getWords } from "./utilities.ts";

type CssNode = ReturnType<typeof readCssNodes>[number];

interface Tailwind {
  compile: (
    css: string,
    options: { base: string; onDependency: () => void },
  ) => Promise<{ build: (classes: string[]) => string }>;
}

/** The version of Tailwind CSS that the project has. */
function loadTailwind(dir: string): Tailwind {
  const plugin = join(dir, "node_modules/@tailwindcss/vite/package.json");
  // pnpm puts what a package needs next to its real folder.
  return createRequire(fs.realpathSync(plugin))("@tailwindcss/node");
}

interface Stylesheets {
  dir: string;
  /** The texts, by their paths from the folder. */
  texts: Record<string, string>;
  /** The paths, in the order of the imports. */
  order: string[];
  globals?: string;
}

/** Returns a function that gives the rules for a list of classes. */
function createBuilder(
  tailwind: Tailwind,
  { dir, texts, order, globals = "" }: Stylesheets,
) {
  for (const [path, text] of Object.entries(texts)) {
    const file = join(dir, path);
    fs.mkdirSync(dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }
  const css = [
    '@import "tailwindcss" source(none);',
    ...order.map((path) => `@import "./${path}";`),
    globals,
  ].join("\n");
  const options = { base: dir, onDependency: () => {} };
  return async (classes: string[]) => {
    const compiler = await tailwind.compile(css, options);
    return compiler.build(classes);
  };
}

/** All rules of a stylesheet, each with the ones around it, in their order. */
function readRules(css: string) {
  const rules: string[] = [];
  const visit = (nodes: CssNode[], parents: string) => {
    for (const node of nodes) {
      if (node.type === "comment") continue;
      const isRoot = node.type === "rule" && node.selector.startsWith(":root");
      const isParent =
        node.type === "atrule" &&
        node.nodes &&
        !/^(?:property|keyframes)$/.test(node.name);
      if (isRoot) {
        visit(node.nodes, `${parents}${node.selector} `);
      } else if (isParent) {
        // It repeats the properties for older browsers.
        if (node.params === "properties") continue;
        visit(node.nodes ?? [], `${parents}@${node.name} ${node.params} `);
      } else {
        rules.push(`${parents}${node.toString()}`.replace(/\s+/g, " "));
      }
    }
  };
  visit(readCssNodes(css), "");
  return rules;
}

/**
 * Tailwind CSS writes each property, animation, and variable of the theme that
 * it reads, also when nothing uses it, and our source has more of them.
 */
function isUnused(rule: string, css: string) {
  const [, name] =
    /^@(?:property|keyframes) ([\w-]+)/.exec(rule) ??
    /:root\S*(?:, :host)? (--[\w-]+):/.exec(rule) ??
    [];
  return !!name && !new RegExp(`${name}(?![\\w-])`).test(css);
}

/** The rule without its code, which can be private. The log is public. */
function getRuleName(rule: string) {
  const [name = "", block] = rule.split("{", 2);
  // A variable of the theme has no block.
  return block == null ? name.replace(/(--[\w-]+):.*$/, "$1") : name.trim();
}

/**
 * The class that a rule is for. Its selector can also have the one of another
 * element.
 */
function getRuleClass(rule: string, classes: Set<string>) {
  return [...getClassNames(getRuleName(rule))]
    .filter((name) => classes.has(name))
    .sort((a, b) => b.length - a.length)
    .at(0);
}

/**
 * The classes that one element can have. These are the ones of a file, and the
 * ones of a style recipe with all that it extends, also in other files.
 */
function getClassGroups(composition: Composition) {
  const recipes = getRecipes(composition);
  const texts = [
    ...getCodeFiles(composition).map(getText),
    ...Array.from(recipes.values(), (recipe) =>
      getRecipeChain(recipe, recipes)
        .map(({ text }) => text)
        .join("\n"),
    ),
  ];
  return texts.map((text) => new Set(getWords("code.tsx", text)));
}

export async function checkSetStyles(
  { dir }: Project,
  { whole }: TestVersion,
  sets: ComponentSet[],
) {
  const tailwind = loadTailwind(dir);
  const root = join(dir, "sets/styles");
  const isStyles = (path: string) => path.endsWith(".css");
  const buildSource = createBuilder(tailwind, {
    dir: join(root, "source"),
    texts: Object.fromEntries(
      Object.entries(whole.texts).filter(([path]) => isStyles(path)),
    ),
    order: whole.styleOrder,
  });
  const problems: string[] = [];
  for (const [index, { name, composition }] of sets.entries()) {
    const { files, styleOrder, globals } = composition;
    const build = createBuilder(tailwind, {
      dir: join(root, `set-${index}`),
      texts: Object.fromEntries(
        files
          .filter(({ path }) => isStyles(path))
          .map((file) => [file.path, getText(file)]),
      ),
      order: styleOrder,
      globals,
    });
    const groups = getClassGroups(composition);
    const classes = new Set(groups.flatMap((group) => [...group]));
    const list = [...classes].sort();
    const [expected, actual] = await Promise.all([
      buildSource(list),
      build(list),
    ]);
    const [first, second] = [readRules(expected), readRules(actual)];
    const getOthers = (rules: string[], others: string[]) => {
      const known = new Set(others);
      return rules.filter(
        (rule) => !known.has(rule) && !isUnused(rule, actual),
      );
    };
    const add = (text: string, rule: string) => {
      problems.push(`${name}: ${text} ${getRuleName(rule).slice(0, 200)}`);
    };
    const missing = getOthers(first, second);
    const extra = getOthers(second, first);
    for (const rule of missing) {
      add("our source has another rule for", rule);
    }
    for (const rule of extra) {
      add("the project has another rule for", rule);
    }
    if (missing.length || extra.length) continue;
    // The place of a property or of an animation has no effect.
    const [firstRules, secondRules] = [first, second].map((rules) =>
      rules
        .filter((rule) => rule.startsWith("@layer utilities"))
        .map((rule) => ({ rule, name: getRuleClass(rule, classes) ?? "" })),
    );
    for (const group of groups) {
      const [firstOrder = [], secondOrder = []] = [firstRules, secondRules].map(
        (rules) => rules?.filter(({ name }) => group.has(name)),
      );
      const moved = secondOrder.find(
        ({ rule }, index) => rule !== firstOrder[index]?.rule,
      );
      if (!moved) continue;
      add("another order of the rules at", moved.rule);
      break;
    }
  }
  return problems;
}
