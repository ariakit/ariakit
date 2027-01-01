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
  RadioCard,
  RadioCardCheck,
  RadioCardLabel,
  RadioField,
  RadioGroup,
  RadioList,
} from "@ariakit/ui/components/radio.ariakit.react";
import { Fragment, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Range } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { Hatch, Ink, Lines, Tag } from "../marks.react.tsx";
import { getBox, round, useMeasure, useWidth } from "../measure.ts";
import type { Box } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

const gaps = ["xs", "sm", "md", "lg", "xl"] as const;

const options = ["Standard", "Express"];

/** The space between the bottom of a box and the top of the next one. */
function getSpace(above: Box, below: Box) {
  return {
    left: below.left,
    top: above.bottom,
    width: below.width,
    height: below.top - above.bottom,
  };
}

export default function SpacingDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(2);
  const width = useWidth(stageRef, 702);
  const scale = width < 560 ? 1.25 : 1.5;

  const drawing = useMeasure(stageRef, (stage) => {
    const [fields, cards] = Array.from(
      stage.querySelectorAll("[role=radiogroup]"),
      (group) => {
        const label = group.querySelector(".ui-choice-group-label");
        const [first, second] = group.querySelectorAll(".ui-control");
        if (!label || !first || !second) return null;
        const { paddingBottom } = getComputedStyle(label);
        const box = getBox(label, stage);
        // The label covers the space below it with its padding.
        const bottom = box.bottom - scale * Number.parseFloat(paddingBottom);
        const firstBox = getBox(first, stage);
        return {
          label: getSpace({ ...box, bottom }, firstBox),
          items: getSpace(firstBox, getBox(second, stage)),
        };
      },
    );
    if (!fields || !cards) return null;
    return { fields, cards };
  });

  const spaces = drawing && Object.values(drawing);
  const overlay = spaces && (
    <>
      <Lines>
        {spaces.map(({ label, items }, index) => (
          <Fragment key={index}>
            <Hatch box={label} tone="guide" />
            <Hatch box={items} />
          </Fragment>
        ))}
      </Lines>
      {spaces.map(({ label, items }, index) => (
        <Fragment key={index}>
          <Tag
            x={label.left + label.width + 6}
            y={label.top + label.height / 2}
            tone="guide"
            anchor="start"
          >
            {round(label.height / scale)}
          </Tag>
          <Tag
            x={items.left + items.width + 6}
            y={items.top + items.height / 2}
            anchor="start"
          >
            {round(items.height / scale)}
          </Tag>
        </Fragment>
      ))}
    </>
  );
  const getValue = ({ height }: { height: number }) =>
    `${round(height / scale)}px`;

  return (
    <Drawing label="The space in a group of radios and in one of cards, enlarged">
      <DrawingBox>
        <Stage ref={stageRef} overlay={overlay}>
          {/* A phone or a larger font has no room for both groups in a row. */}
          <div className="flex flex-wrap gap-x-6 py-8 pe-6">
            <Specimen scale={scale} height={7}>
              <RadioGroup
                label="Delivery"
                defaultValue="Express"
                $gap={gaps[step]}
              >
                <RadioList>
                  {options.map((option) => (
                    <RadioField key={option} value={option}>
                      {option}
                    </RadioField>
                  ))}
                </RadioList>
              </RadioGroup>
            </Specimen>
            <Specimen scale={scale} height={10.5}>
              <RadioGroup
                label="Delivery"
                defaultValue="Express"
                $gap={gaps[step]}
              >
                <RadioList>
                  {options.map((option) => (
                    <RadioCard key={option} value={option}>
                      <RadioCardCheck />
                      <RadioCardLabel>{option}</RadioCardLabel>
                    </RadioCard>
                  ))}
                </RadioList>
              </RadioGroup>
            </Specimen>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls>
        <Range
          label="Gap of the groups"
          min={0}
          max={gaps.length - 1}
          value={step}
          format={(value) => gaps[value] ?? ""}
          onChange={setStep}
        />
        <DrawingStatus>
          {drawing && (
            <>
              The radios are{" "}
              <Ink tone="space">{getValue(drawing.fields.items)}</Ink> apart,
              and <Ink tone="guide">{getValue(drawing.fields.label)}</Ink> from
              their label. The cards are{" "}
              <Ink tone="space">{getValue(drawing.cards.items)}</Ink> apart, and{" "}
              <Ink tone="guide">{getValue(drawing.cards.label)}</Ink> from
              theirs.
            </>
          )}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

interface SpecimenProps {
  scale: number;
  /** The height with the largest gap in rem, so that the stage keeps it. */
  height: number;
  children: ReactNode;
}

function Specimen({ scale, height, children }: SpecimenProps) {
  return (
    <div className="grid grow justify-items-center">
      <div
        style={{ width: `${10 * scale}rem`, height: `${height * scale}rem` }}
      >
        <div
          className="w-40 origin-top-left"
          style={{ transform: `scale(${scale})` }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
