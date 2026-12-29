/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
// Cuts our CSS files into units, for the model of a version.
import { createCssFinder } from "ariakit/compose/find-css";
import type { CssUnit } from "ariakit/compose/model";
import { parseCss } from "ariakit/compose/parse-css";
import type { CssStatement } from "ariakit/compose/parse-css";

function stripCssComments(css: string) {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

function getCustomProperties(node: CssStatement["node"]) {
  const names = new Set<string>();
  if (node.type === "atrule" || node.type === "rule") {
    node.walkDecls(/^--/, ({ prop }) => {
      names.add(prop);
    });
  }
  return [...names];
}

function getCssUnit(
  file: string,
  statement: CssStatement,
): Omit<CssUnit, "uses"> | undefined {
  const { node, text } = statement;
  const css = stripCssComments(text);
  const comment = statement.comment.trim().replace(/\*\/\s+\/\*/g, "*/\n/*");
  const base = { file, comment, text };
  const [rule, params] = node.type === "atrule" ? [node.name, node.params] : [];
  const [name = ""] = /^[^\s(]+/.exec(params ?? "") ?? [];
  const isBase = file === "ui.css";
  if (rule === "import") return;
  if (rule === "utility") {
    return {
      ...base,
      key: `utility:${name}`,
      kind: "utility",
      declares: [name],
    };
  }
  if (rule === "custom-variant") {
    return {
      ...base,
      key: `variant:${name}`,
      kind: "variant",
      declares: [name],
    };
  }
  if (rule === "property") {
    // The one of --radius belongs to the theme.
    const kind = name === "--radius" ? "global" : "property";
    return { ...base, key: `property:${name}`, kind, declares: [name] };
  }
  if (rule === "keyframes") {
    return {
      ...base,
      key: `keyframes:${name}`,
      kind: "keyframes",
      declares: [name],
    };
  }
  const names = getCustomProperties(node);
  const key = `${file}:${css.split("{")[0]?.trim()}:${names[0] ?? css.length}`;
  if (rule === "theme") {
    return { ...base, key, kind: isBase ? "global" : "theme", declares: names };
  }
  if (css.startsWith(":root") && !isBase) {
    return { ...base, key, kind: "root", declares: names };
  }
  if (isBase) return { ...base, key, kind: "global", declares: names };
  throw new Error(`${file} has an unknown statement: ${css.slice(0, 80)}`);
}

/** A CSS file of our source. */
export interface CssSource {
  /** Such as `control.css`. */
  file: string;
  text: string;
  /** Whether it needs Ariakit Plus. */
  isPlus: boolean;
}

/** Returns the units of all files, which come in the order of their imports. */
export function getCssUnits(sources: CssSource[]): CssUnit[] {
  const all: Array<Omit<CssUnit, "uses">> = [];
  for (const { file, text, isPlus } of sources) {
    const css = text.replaceAll("\r\n", "\n");
    // The comment at the top says which files to import, which is not true for
    // a merged file.
    const header = css.match(/^\/\*[\s\S]*?\*\//)?.[0] ?? "";
    const body = header.includes("@import") ? css.slice(header.length) : css;
    let previous: Omit<CssUnit, "uses"> | undefined;
    for (const statement of parseCss(body).statements) {
      const unit = getCssUnit(file, statement);
      if (!unit) continue;
      if (isPlus) {
        unit.plus = true;
      }
      // Registrations in a row share the comment above the first one.
      const inGroup =
        !unit.comment &&
        unit.kind === "property" &&
        previous?.kind === "property";
      if (inGroup && previous) {
        const group =
          previous.group ?? (previous.comment ? previous.key : undefined);
        if (group) {
          unit.group = group;
        }
      }
      all.push(unit);
      previous = unit;
    }
  }
  const keys = new Set<string>();
  for (const { key } of all) {
    if (keys.has(key)) throw new Error(`Two CSS units are ${key}`);
    keys.add(key);
  }
  const findCssUnits = createCssFinder(all);
  return all.map((unit) => {
    const uses = findCssUnits(stripCssComments(unit.text));
    return { ...unit, uses: uses.filter((key) => key !== unit.key) };
  });
}
