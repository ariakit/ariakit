/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
// Apart from the questions, because only the server needs the quotes.
import bedesqui from "./photos/bedesqui.jpg";
import imathis from "./photos/imathis.jpg";
import jonNeal from "./photos/jon-neal.jpg";
import rauchg from "./photos/rauchg.jpg";

export interface Quote {
  name: string;
  handle: string;
  /** The post on X. */
  href: string;
  photo: ImageMetadata;
  text: string;
}

export const quotes: Quote[] = [
  {
    name: "Guillermo Rauch",
    handle: "rauchg",
    href: "https://x.com/rauchg/status/1735702297328640012",
    photo: rauchg,
    text: "World class",
  },
  {
    name: "Jonathan Neal",
    handle: "jon_neal",
    href: "https://x.com/jon_neal/status/1757887018690830489",
    photo: jonNeal,
    text: "I’m fast becoming a big fan of Ariakit. Outside the ease of customization, the chefs kiss for me is the abundance of examples with clean, fullscreen previews.",
  },
  {
    name: "Brandon Mathis",
    handle: "imathis",
    href: "https://x.com/imathis/status/1860412954761470085",
    photo: imathis,
    text: "I love the atomic nature of these components, the ease of customization, and the dogged dedication to good accessibility.",
  },
  {
    name: "Igor Bedesqui",
    handle: "bedesqui",
    href: "https://x.com/bedesqui/status/1768066069309124697",
    photo: bedesqui,
    text: "ariakit is WAY TOO GOOD, and ariakit plus is not even just about ariakit, it’s about good UI/accessibility",
  },
];
