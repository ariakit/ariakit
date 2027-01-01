/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { getLightness, paint } from "#app/components/drawing/color.ts";
import { Choice } from "#app/components/drawing/controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "#app/components/drawing/drawing.react.tsx";
import {
  Guide,
  Lines,
  SectionCut,
  Tag,
} from "#app/components/drawing/marks.react.tsx";
import { getBox, useMeasure } from "#app/components/drawing/measure.ts";
import { Stage } from "#app/components/drawing/stage.react.tsx";

type Scheme = "light" | "dark";
type Scene = "materials" | "wrappers";

// A page a little darker than white, and one a little lighter than black, so a
// surface can go both ways.
const pages: Record<Scheme, string> = {
  light: "oklch(0.94 0 0)",
  dark: "oklch(0.24 0 0)",
};

const texts: Record<Scene, string> = {
  materials:
    "The card and the selected tab stand out, and the track goes in. That’s the same on a light page and on a dark one.",
  wrappers:
    "Each wrapper has a layer, so the color changes at each level, and the steps only show how deep the HTML is.",
};

const SCENE_HEIGHT = 176;
const CUT_HEIGHT = 128;
/** Where the cut goes through the scene, below its text. */
const CUT_AT = SCENE_HEIGHT / 2 + 12;
/** The height of one step of lightness in the cut. */
const STEP = 4;

interface PageStyle extends CSSProperties {
  "--figure-page": string;
}

const scenes = {
  materials: (
    <div
      data-surface="card"
      className="ak-layer ak-layer-lighten-6 ak-frame ak-frame-2xl/4 flex w-full max-w-md items-center justify-between gap-4 sm:ak-frame-p-6"
    >
      <span className="text-sm font-medium">Weekly report</span>
      <div
        data-surface="track"
        className="ak-layer ak-layer-darken-6 ak-frame ak-frame-lg/1 flex text-sm"
      >
        <span
          data-surface="tab"
          className="ak-layer ak-layer-lighten-6 ak-frame ak-frame-lg/1.5 px-4 font-medium"
        >
          Chart
        </span>
        <span className="p-1.5 px-4">Table</span>
      </div>
    </div>
  ),
  wrappers: (
    <div
      data-surface="main"
      className="ak-layer ak-layer-3 ak-frame ak-frame-2xl/4 w-full max-w-md"
    >
      <div
        data-surface="article"
        className="ak-layer ak-layer-3 ak-frame ak-frame-2xl/4"
      >
        <div
          data-surface="header"
          className="ak-layer ak-layer-3 ak-frame ak-frame-2xl/4"
        >
          <div
            data-surface="h2"
            className="ak-layer ak-layer-3 ak-frame ak-frame-2xl/2 text-center text-sm font-medium"
          >
            Report
          </div>
        </div>
      </div>
    </div>
  ),
};

export default function SurfaceSection() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [scheme, setScheme] = useState<Scheme>("light");
  const [scene, setScene] = useState<Scene>("materials");
  const drawing = useMeasure(stageRef, (stage) => {
    return Array.from(
      stage.querySelectorAll<HTMLElement>("[data-surface]"),
      (element) => {
        const { left, right } = getBox(element, stage);
        const color = getComputedStyle(element).backgroundColor;
        return { name: element.dataset.surface ?? "", left, right, color };
      },
    );
  });
  const surfaces = useMemo(
    () =>
      drawing?.map(({ color, ...surface }) => {
        return { ...surface, lightness: getLightness(paint(color)) };
      }) ?? [],
    [drawing],
  );
  const lightness = surfaces.map((surface) => surface.lightness);
  // The middle of the cut is halfway between its lightest and darkest surface.
  const middle = (Math.max(...lightness) + Math.min(...lightness)) / 2;
  const getHeight = (lightness: number) => {
    return SCENE_HEIGHT + CUT_HEIGHT * 0.42 - (lightness - middle) * STEP;
  };
  // A surface covers the ones before it, so the last one at each place counts.
  const edges = surfaces
    .flatMap(({ left, right }) => [left, right])
    .toSorted((a, b) => a - b);
  const parts = edges.slice(0, -1).flatMap((from, index) => {
    const to = edges[index + 1] ?? from;
    if (to - from < 0.5) return [];
    const center = (from + to) / 2;
    const surface = surfaces.findLast(({ left, right }) => {
      return left <= center && right >= center;
    });
    if (!surface) return [];
    return { from, to, y: getHeight(surface.lightness), name: surface.name };
  });
  const names = surfaces.flatMap(({ name }) => {
    const [part] = parts
      .filter((part) => part.name === name)
      .toSorted((a, b) => b.to - b.from - (a.to - a.from));
    // On a narrow screen, a part can be too small for its name.
    if (!part || part.to - part.from < name.length * 7 + 8) return [];
    return part;
  });
  const overlay = surfaces.length > 0 && (
    <>
      <Lines>
        <Guide y={CUT_AT} dashed />
        <SectionCut
          points={parts.flatMap(({ from, to, y }) => [
            { x: from, y },
            { x: to, y },
          ])}
          base={SCENE_HEIGHT + CUT_HEIGHT}
        />
      </Lines>
      {names.map(({ name, from, to, y }) => (
        <Tag key={name} x={(from + to) / 2} y={y + 14} tone="quiet">
          {name}
        </Tag>
      ))}
    </>
  );
  const style: PageStyle = {
    "--figure-page": pages[scheme],
    height: SCENE_HEIGHT,
  };
  return (
    <Drawing label="A cut through the surfaces of a page">
      <DrawingBox className="forced-color-adjust-none">
        <Stage ref={stageRef} overlay={overlay}>
          <div
            data-surface="page"
            // The surfaces are what this drawing explains, so they keep their
            // colors for a person who asks for more contrast.
            className="ak-layer ak-layer-color-(--figure-page) [--contrast:0] grid place-items-center px-12 max-sm:px-4"
            style={style}
          >
            {scenes[scene]}
          </div>
          <div
            className="border-t border-(--ak-edge)"
            style={{ height: CUT_HEIGHT }}
          />
        </Stage>
      </DrawingBox>
      <DrawingControls className="items-start xl:grid-cols-[auto_minmax(0,1fr)]">
        <div className="flex flex-wrap gap-3">
          <Choice
            label="What has a layer"
            value={scene}
            options={[
              { value: "materials", label: "Surfaces" },
              { value: "wrappers", label: "Every wrapper" },
            ]}
            onChange={setScene}
          />
          <Choice
            label="Page"
            value={scheme}
            options={[
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
            ]}
            onChange={setScheme}
          />
        </div>
        <DrawingStatus texts={Object.values(texts)}>
          {texts[scene]}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}
