/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Section } from "./layout.react.tsx";
import { ArrowLink } from "./parts.react.tsx";

/** The title of the examples, whose cards come from Astro. */
export function ExamplesIntro() {
  return (
    <Section
      title="See what is in Plus"
      lead="Try them here, or copy a prompt for your agent."
      end={<ArrowLink href="/react/recipes/app-shell/">All examples</ArrowLink>}
    />
  );
}
