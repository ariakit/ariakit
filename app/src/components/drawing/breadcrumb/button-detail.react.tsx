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
  Breadcrumb,
  BreadcrumbCurrent,
  BreadcrumbText,
} from "@ariakit/ui/components/breadcrumb.ariakit.react";
import { CopyButton } from "@ariakit/ui/components/copy-button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { TextFrame } from "@ariakit/ui/components/text-frame.ariakit.react";
import { DoDontDrawing } from "../do-dont.react.tsx";

const folders = ["Baking", "Bread"];
const page = "Rye";

interface RecipeProps {
  /** Lets the element around the trail get smaller than the whole trail. */
  canShrink?: boolean;
}

function Recipe({ canShrink }: RecipeProps) {
  return (
    // The size and the margin leave room in the scene for a button that hangs
    // over the edge of the card, also on a phone with larger text.
    <Frame
      $lighten
      $border
      $rounded="xl"
      $p={1}
      className="me-2 w-48 text-sm shadow-sm"
    >
      <div className="flex items-start justify-between gap-1">
        <div className={canShrink ? "min-w-0" : undefined}>
          <Breadcrumb
            $scroll
            $gap={0.5}
            // The site has a trail of its own.
            render={<div />}
          >
            {folders.map((folder, index) => (
              <BreadcrumbText key={folder} separator={!!index}>
                {folder}
              </BreadcrumbText>
            ))}
            {/* This drawing isn't about the page that shows it. */}
            <BreadcrumbCurrent separator aria-current={undefined}>
              {page}
            </BreadcrumbCurrent>
          </Breadcrumb>
        </div>
        <CopyButton
          value={[...folders, page].join("/")}
          label="Copy path"
          failedLabel="Couldn't copy the path"
          $size="sm"
          $p={1}
          // The trail has the same space above it. It can get a scrollbar, so
          // the button doesn't follow its middle.
          className="mt-1"
        />
      </div>
      <TextFrame $p={2} render={<p />} $ink={80}>
        Feed the starter at night, and bake in the morning.
      </TextFrame>
    </Frame>
  );
}

const minWidth = (
  <code className="font-mono text-[0.9em] whitespace-nowrap">min-w-0</code>
);

export default function BreadcrumbButtonDetail() {
  return (
    <DoDontDrawing
      label="A trail that scrolls beside a button, and one that pushes it away"
      do={{
        text: (
          <>
            Set {minWidth} around the trail. It scrolls, and the button stays in
            its place.
          </>
        ),
        children: <Recipe canShrink />,
      }}
      dont={{
        text: (
          <>
            Leave out {minWidth}. The trail can’t scroll, and it pushes the
            button away.
          </>
        ),
        children: <Recipe />,
      }}
    />
  );
}
