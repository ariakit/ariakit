/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Model } from "ariakit/compose/model";

/**
 * Cuts a model into the part that everybody gets, and the one that needs
 * Ariakit Plus. `joinModels` of the program puts them together.
 */
export function splitModel(model: Model): { free: Model; plus: Model } {
  const plusModules = new Set(
    model.units.filter(({ plus }) => plus).map(({ module }) => module),
  );
  const plusStyles = new Set(
    model.css.filter(({ plus }) => plus).map(({ key }) => key),
  );
  const plusUnits = new Set(
    model.units.filter(({ plus }) => plus).map(({ key }) => key),
  );
  const pick = (isPlus: boolean): Model => {
    const units = model.units.filter(({ plus }) => !!plus === isPlus);
    const targets = new Set(
      units.flatMap(({ code }) => code.names.map(({ target }) => target)),
    );
    const isPart = (module: string) => plusModules.has(module) === isPlus;
    return {
      ...model,
      modules: model.modules.filter(isPart),
      units,
      externals: Object.fromEntries(
        Object.entries(model.externals).filter(([key]) => targets.has(key)),
      ),
      css: model.css.filter(({ plus }) => !!plus === isPlus),
      components: model.components.filter((name) =>
        isPart(`components/${name}.ariakit.react.tsx`),
      ),
      // An example with Ariakit Plus can need such a name next to a free
      // component.
      publicNames: model.publicNames.filter(({ key, component }) => {
        const module = `components/${component}.ariakit.react.tsx`;
        return (plusUnits.has(key) || plusModules.has(module)) === isPlus;
      }),
      publicCss: model.publicCss.filter(
        (key) => plusStyles.has(key) === isPlus,
      ),
    };
  };
  const free = pick(false);
  const names = new Set([
    ...free.units.map(({ key }) => key),
    ...Object.keys(free.externals),
  ]);
  for (const { key, code } of free.units) {
    const missing = code.names.find(({ target }) => !names.has(target));
    if (!missing) continue;
    throw new Error(`${key} is free, but it needs ${missing.target}`);
  }
  return { free, plus: pick(true) };
}
