/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@ariakit/ui/components/avatar.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { IconArrowUpRight } from "@tabler/icons-react";
import { cx } from "clava";
import { Crosshair } from "#app/components/crosshair.react.tsx";
import { contentClass } from "./layout.react.tsx";
import { quotes } from "./quotes.ts";

/** What people say, in boxes that share their lines. */
export function Quotes() {
  return (
    <section className="min-w-0 px-(--app-gutter)">
      <h2 className="sr-only">What people say</h2>
      <div
        className={cx(
          "grid gap-px sm:grid-cols-2 xl:grid-cols-4",
          contentClass,
        )}
      >
        {quotes.map(({ name, handle, href, photo, text }) => (
          <figure
            key={handle}
            // The next box would cover the blue line between the two.
            className="group relative isolate flex min-w-0 flex-col justify-between gap-10 p-6 focus-within:z-1 hover:z-1 max-sm:gap-6 max-sm:p-5"
          >
            <blockquote
              className={cx(
                "text-pretty",
                text.length < 20
                  ? "text-4xl font-medium tracking-[-0.035em]"
                  : "text-lg/relaxed",
              )}
            >
              {text}
            </blockquote>
            <figcaption className="flex items-center gap-3 text-sm">
              <Avatar $size={10}>
                <AvatarImage src={photo.src} alt="" />
                <AvatarFallback>
                  {name.replace(/(\w)\w*\s*/g, "$1")}
                </AvatarFallback>
              </Avatar>
              {/* The link covers the box, and its name is only the author, so
                  the quote stays text for screen readers. */}
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="grid outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-4 focus-visible:after:outline-brand"
              >
                <span className="font-medium">{name}</span>
                <Text $ink={70}>@{handle}</Text>
              </a>
              <IconArrowUpRight
                aria-hidden
                className="ms-auto size-5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
              />
            </figcaption>
            <Crosshair />
            {/* The color of the Plus link, while the box is in use. */}
            <Crosshair
              active
              className="opacity-0 transition-opacity duration-150 ease-out group-hover:opacity-100"
            />
          </figure>
        ))}
      </div>
    </section>
  );
}
