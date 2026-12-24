/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { expect, test } from "vitest";
import { getUnknownUtilities } from "./utilities.ts";

test("finds the utilities that the stylesheet does not have", () => {
  const css = `.ak-layer{color:red}.hover\\:ak-layer-10:hover,.ak-text\\/50{color:red}
@media (width>1px){.\\32 xl\\:ak-frame-\\[2px\\]{color:red}}`;
  const code = `
    // A comment can name ak-old.
    const className = "ak-layer hover:ak-layer-10 2xl:ak-frame-[2px] ui-card";
    const value = "bg-(--ak-layer) my-ak-word";
    const more = \`ak-text/50 \${className} hover:ak-one\`;
    export const card = <div className="ak-layer !ak-two" />;
  `;
  const files = { "card.tsx": code, "card.css": "@apply ak-three;" };
  expect(getUnknownUtilities(files, css)).toEqual([
    "card.tsx has the unknown utility hover:ak-one",
    "card.tsx has the unknown utility !ak-two",
  ]);
});
