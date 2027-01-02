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
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { IconLayoutColumns } from "@tabler/icons-react";
import { cx } from "clava";
import { useRef, useState } from "react";
import { Drawing, DrawingBox, DrawingControls } from "../drawing.react.tsx";
import { Guide, Lines, Span, Tag } from "../marks.react.tsx";
import type { PageTracks } from "../page-tracks.react.ts";
import { getBand, usePageTracks } from "../page-tracks.react.ts";
import { Stage } from "../stage.react.tsx";

type Band = "content" | "popout" | "feature" | "wide" | "full";

const rows: { band: Band; part: string; use: string }[] = [
  { band: "content", part: "ShellContent", use: "This text" },
  { band: "popout", part: "ShellPopout", use: "Code blocks" },
  { band: "feature", part: "ShellFeature", use: "The drawing above" },
  { band: "wide", part: "ShellWide", use: "The most that stays centered" },
  { band: "full", part: "ShellFull", use: "The gallery, and this drawing" },
];

const ROW = 52;
const TOP = 44;

export default function PageLinesSpread() {
  const stageRef = useRef<HTMLDivElement>(null);
  const tracks = usePageTracks(stageRef);
  const [shown, setShown] = useState(false);
  const [active, setActive] = useState<Band>("content");
  const getRange = (band: Band) => getBand(tracks, band);
  const steps = [
    [getRange("popout").from, getRange("content").from],
    [getRange("feature").from, getRange("popout").from],
    [getRange("wide").from, getRange("feature").from],
  ];
  const overlay = tracks && (
    <>
      <Lines>
        {rows.map(({ band }, index) => {
          const { from, to } = getRange(band);
          const guide = band === active ? "guide" : "quiet";
          const line = { tone: guide, from: 0 } as const;
          // The lines of the shell's edges are the ones of the page.
          if (index > 3) return null;
          return (
            <g key={band}>
              <Guide x={from} {...line} to={TOP + index * ROW} />
              <Guide x={to} {...line} to={TOP + index * ROW} />
            </g>
          );
        })}
        {steps.map(([from = 0, to = 0], index) => (
          <Span key={index} from={from} to={to} at={30} />
        ))}
      </Lines>
      {steps.map(([from = 0, to = 0], index) => {
        // The part in the box, which can start a little after the widest bands.
        const start = Math.max(from, 0);
        // On a narrow page, some bands are almost as wide as the next one, and
        // their values would cover each other.
        if (to - start < 14) return null;
        return (
          <Tag key={index} x={(start + to) / 2} y={14}>
            {Math.round(to - from)}
          </Tag>
        );
      })}
    </>
  );
  return (
    <Drawing full bleed label="The widths of this page">
      <DrawingBox>
        <Stage ref={stageRef} overlay={overlay}>
          <div
            className="relative"
            style={{ height: TOP + rows.length * ROW + 12 }}
          >
            {rows.map(({ band, part, use }, index) => {
              const { from, to, width } = getRange(band);
              // The widest bands end past the box, so their rows end at its
              // edges, where the lines of the box take the place of theirs.
              const start = Math.max(from, -1);
              const end = Math.min(to, (tracks?.width ?? 0) + 1);
              return (
                <button
                  key={band}
                  type="button"
                  aria-pressed={band === active}
                  onClick={() => setActive(band)}
                  className={cx(
                    "absolute flex cursor-pointer items-center gap-4 overflow-hidden border px-4 text-start text-sm -outline-offset-2 outline-brand focus-visible:outline-2",
                    band === active
                      ? "border-brand bg-brand/10"
                      : "border-(--ak-edge) hover:bg-brand/5",
                    !tracks && "invisible",
                  )}
                  style={{
                    left: start,
                    width: end - start,
                    top: TOP + index * ROW,
                    height: ROW - 8,
                  }}
                >
                  <code className="font-mono text-xs font-medium">{part}</code>
                  <span className="ak-ink-70 min-w-0 flex-1 truncate">
                    {use}
                  </span>
                  <span className="ak-ink-80 font-mono text-xs tabular-nums">
                    {Math.round(width)}px
                  </span>
                </button>
              );
            })}
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls className="items-start sm:grid-cols-[minmax(0,1fr)_auto]">
        <p className="ak-ink-80 text-sm">
          Now make the window wider or narrower. The text keeps its size as long
          as it fits, and the full width always takes all the room.
        </p>
        <Button
          $layer
          $border
          $selectedInvert
          aria-pressed={shown}
          onClick={() => setShown(!shown)}
        >
          <ButtonSlot>
            <IconLayoutColumns aria-hidden />
          </ButtonSlot>
          <ButtonLabel>Draw them over the page</ButtonLabel>
        </Button>
      </DrawingControls>
      {shown && tracks && <PageLines tracks={tracks} active={active} />}
    </Drawing>
  );
}

/**
 * The lines of the page, over all of the main body, which is the closest
 * positioned element around a drawing.
 */
function PageLines({ tracks, active }: { tracks: PageTracks; active: Band }) {
  const from = tracks.lines.get(`${active}-start`) ?? 0;
  const to = tracks.lines.get(`${active}-end`) ?? 0;
  return (
    <div
      aria-hidden
      data-page-lines
      className="pointer-events-none absolute inset-y-0 inset-s-0 z-1"
      style={{ width: tracks.lines.get("full-end") }}
    >
      <Lines>
        <rect
          x={from}
          width={to - from}
          height="100%"
          className="fill-brand/8"
        />
        {rows.map(({ band }) =>
          (["start", "end"] as const).map((side) => (
            <Guide
              key={`${band}-${side}`}
              x={tracks.lines.get(`${band}-${side}`)}
              dashed={band !== active}
            />
          )),
        )}
      </Lines>
    </div>
  );
}
