/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Role } from "@ariakit/react";
import type { RoleProps } from "@ariakit/react";
import { Code } from "@ariakit/ui/components/code.ariakit.react";
import { badge } from "@ariakit/ui/styles/badge";
import { HeardRow, HeardRows } from "../heard-rows.react.tsx";

function Tag(props: RoleProps<"span">) {
  return <Role.span {...badge.jsx({ $size: "lg" })} {...props} />;
}

export default function RoleHeardDetail() {
  return (
    <HeardRows label="What a screen reader gets from three tags">
      <HeardRow selector="span" element={<Tag>Free</Tag>}>
        A <Code>span</Code> has no role, so a screen reader reads only its text.
      </HeardRow>
      <HeardRow
        selector="a"
        element={
          <Tag
            render={
              <a
                href="#accessibility"
                className="ak-outline ak-outline-brand underline focus-visible:outline-2"
              />
            }
          >
            Updates
          </Tag>
        }
      >
        <Code>{'render={<a href="…" />}'}</Code> makes it a link. The Tab key
        goes to it, and Enter opens it.
      </HeardRow>
      <HeardRow
        selector="span"
        element={
          <Tag role="img" aria-label="4 of 5 stars">
            ★★★★☆
          </Tag>
        }
      >
        No HTML element is a picture made of text, so this one has{" "}
        <Code>role="img"</Code>, and an <Code>aria-label</Code> for its name.
      </HeardRow>
    </HeardRows>
  );
}
