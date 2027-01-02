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
  BreadcrumbLabel,
  BreadcrumbLink,
  BreadcrumbSlot,
  BreadcrumbText,
} from "@ariakit/ui/components/breadcrumb.ariakit.react";
import { Code } from "@ariakit/ui/components/code.ariakit.react";
import { IconHome } from "@tabler/icons-react";
import { useRef, useState } from "react";
import type { MouseEvent } from "react";
import { Switch } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { HeardParts } from "../heard-parts.react.tsx";
import type { HeardPart } from "../heard-parts.react.tsx";
import { readHeard } from "../heard.ts";
import { Tag } from "../marks.react.tsx";
import { getBox, useMeasure } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

/** What each step of the trail shows, in its order. */
const parts: HeardPart[] = [
  {
    longest: { name: "Workspace", role: "link", states: [] },
    note: (
      <>
        A step with only an icon gets its name from <Code>aria-label</Code>.
      </>
    ),
  },
  {
    longest: { name: "Teams", role: "text", states: [] },
    note: (
      <>
        <Code>BreadcrumbText</Code> is for a level without a page, such as a
        category.
      </>
    ),
  },
  {
    longest: { name: "Marketing and communication", role: "link", states: [] },
    note: "The trail cuts this name, but screen readers read all of it.",
  },
  {
    longest: { name: "Budget", role: "text", states: ["current page"] },
    note: (
      <>
        <Code>BreadcrumbCurrent</Code> is text, because a link to the same page
        goes nowhere. To keep the link, pass <Code>currentUrl</Code> to a{" "}
        <Code>BreadcrumbLink</Code>.
      </>
    ),
  },
];

const skipped = "Screen readers skip the slashes between the steps.";

const results = {
  named: skipped,
  unnamed:
    "Without a name, the first step is only a link, and people can’t tell where it goes.",
};

// The links show what a screen reader reads, but they have no page to open.
function onLinkClick(event: MouseEvent) {
  event.preventDefault();
}

export default function BreadcrumbHeardDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [hasLabel, setHasLabel] = useState(true);

  const steps = useMeasure(stageRef, (stage) => {
    const items = stage.querySelectorAll("li:not([aria-hidden])");
    return Array.from(items, (item) => {
      const step = item.firstElementChild ?? item;
      return { box: getBox(step, stage), heard: readHeard(step) };
    });
  });

  return (
    <Drawing label="What a screen reader reads for each step of a trail">
      <DrawingBox>
        <Stage
          ref={stageRef}
          overlay={steps?.map(({ box }, index) => (
            <Tag key={index} x={(box.left + box.right) / 2} y={box.bottom + 14}>
              {index + 1}
            </Tag>
          ))}
        >
          <div className="flex justify-center px-4 pt-8 pb-12">
            <Breadcrumb
              // The site has a trail of its own.
              render={<div />}
              className="w-full max-w-88"
            >
              <BreadcrumbLink
                href="#breadcrumb-drawing-workspace"
                aria-label={hasLabel ? "Workspace" : undefined}
                onClick={onLinkClick}
              >
                <BreadcrumbSlot>
                  <IconHome aria-hidden />
                </BreadcrumbSlot>
              </BreadcrumbLink>
              <BreadcrumbText separator>Teams</BreadcrumbText>
              <BreadcrumbLink
                separator
                href="#breadcrumb-drawing-marketing"
                onClick={onLinkClick}
              >
                <BreadcrumbLabel $truncate>
                  Marketing and communication
                </BreadcrumbLabel>
              </BreadcrumbLink>
              <BreadcrumbCurrent separator>Budget</BreadcrumbCurrent>
            </Breadcrumb>
          </div>
        </Stage>
        <HeardParts
          label="Steps"
          parts={parts.map((part, index) => ({
            ...part,
            heard: steps?.[index]?.heard,
          }))}
        />
      </DrawingBox>
      <DrawingControls className="items-start sm:grid-cols-[auto_minmax(0,1fr)]">
        <Switch label="aria-label" checked={hasLabel} onChange={setHasLabel} />
        <DrawingStatus texts={Object.values(results)}>
          {hasLabel ? results.named : results.unnamed}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}
