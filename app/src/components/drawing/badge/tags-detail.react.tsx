/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Badge } from "@ariakit/ui/components/badge.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import type { ReactNode } from "react";
import { DoDontDrawing } from "../do-dont.react.tsx";

/**
 * The radius of `md` in the default theme. The captions call the tags square,
 * so a rounder theme must not change them.
 */
const TAG_RADIUS = "0.375em";

/** The colors of the tags in the scene where they look like a status. */
const tagLayers = {
  Kitchen: "warning",
  Water: "brand",
  Doors: "success",
  Repair: "danger",
} as const;

interface Article {
  title: string;
  /** Only an article that needs attention has one. */
  status?: ReactNode;
  tags: (keyof typeof tagLayers)[];
}

const articles: Article[] = [
  {
    title: "Clean the filter",
    tags: ["Kitchen", "Water"],
  },
  {
    title: "Descale the kettle",
    status: <Badge $layer="warning">In review</Badge>,
    tags: ["Kitchen", "Repair"],
  },
  {
    title: "Oil the hinges",
    status: <Badge $layer="danger">Outdated</Badge>,
    tags: ["Doors", "Repair"],
  },
];

interface ArticlesProps {
  /** Whether the tags have the shape and the colors of a status. */
  statusLook?: boolean;
}

function Articles({ statusLook }: ArticlesProps) {
  return (
    <Frame
      render={<ul />}
      $lighten
      $border
      $rounded="xl"
      $p={4}
      className="grid w-full max-w-72 gap-4 text-sm shadow-sm"
    >
      {articles.map(({ title, status, tags }) => (
        <li key={title} className="grid gap-1.5">
          <span className="text-base font-medium">{title}</span>
          <span className="flex flex-wrap gap-1.5">
            {status}
            {tags.map((name) => (
              <Badge
                key={name}
                {...(statusLook
                  ? { $layer: tagLayers[name] }
                  : { $rounded: TAG_RADIUS })}
              >
                {name}
              </Badge>
            ))}
          </span>
        </li>
      ))}
    </Frame>
  );
}

export default function BadgeTagsDetail() {
  return (
    <DoDontDrawing
      label="Articles with square, gray tags, and with tags that look like the status"
      do={{
        text: "Keep the tags square and gray. The status stands out beside them.",
        children: <Articles />,
      }}
      dont={{
        text: "Give tags the look of a status. People have to read each one to find it.",
        children: <Articles statusLook />,
      }}
    />
  );
}
