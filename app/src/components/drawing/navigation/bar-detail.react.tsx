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
  Nav,
  NavLink,
  NavLinkLabel,
  NavSlot,
} from "@ariakit/ui/components/nav.ariakit.react";
import {
  IconFolder,
  IconFolderFilled,
  IconListCheck,
  IconListCheckFilled,
  IconUserSquareRounded,
  IconUserSquareRoundedFilled,
} from "@tabler/icons-react";
import { useRef, useState } from "react";
import { Choice } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { Guide, Hatch, Ink, Lines, Span, Tag } from "../marks.react.tsx";
import type { Box } from "../measure.ts";
import { getBox, round, useMeasure, useWidth } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

const MARGIN = 24;
/** The height of three links, with the space between and around them. */
const HEIGHT = "7.3125rem";

// Short names, so the enlarged links also fit on a phone with a larger font.
const links = [
  { title: "Files", Icon: IconFolder, CurrentIcon: IconFolderFilled },
  {
    title: "Team",
    Icon: IconUserSquareRounded,
    CurrentIcon: IconUserSquareRoundedFilled,
  },
  { title: "Tasks", Icon: IconListCheck, CurrentIcon: IconListCheckFilled },
];

type Offset = "edge" | "halfway" | "inset";

export default function NavBarDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState<Offset>("edge");
  const [current, setCurrent] = useState("Team");
  const width = useWidth(stageRef, 702);
  const scale = width < 480 ? 2 : 3;

  const drawing = useMeasure(stageRef, (stage) => {
    const nav = stage.querySelector(".ui-nav");
    const link = nav?.querySelector("[aria-current]");
    const other = nav?.querySelector(".ui-nav-link:not([aria-current])");
    const bar = link?.querySelector(".ui-bar");
    const icon = link?.querySelector("svg");
    const otherIcon = other?.querySelector("svg");
    if (!nav || !link || !bar || !icon || !otherIcon) return null;
    return {
      nav: getBox(nav, stage),
      // The line of the navigation is a border, which is not a part of the
      // space between the line and the link.
      line: Number.parseFloat(getComputedStyle(nav).borderLeftWidth) || 0,
      link: getBox(link, stage),
      bar: getBox(bar, stage),
      icon: getBox(icon, stage),
      otherIcon: getBox(otherIcon, stage),
    };
  });

  return (
    <Drawing label="The bar of the current link, enlarged">
      <DrawingBox>
        <Stage
          ref={stageRef}
          overlay={
            drawing && <Overlay {...drawing} offset={offset} scale={scale} />
          }
        >
          <div style={{ padding: MARGIN }}>
            {/* A transform doesn't change the room that the page keeps, so the
                box has the size of the enlarged navigation. */}
            <div style={{ height: `calc(${HEIGHT} * ${scale})` }}>
              <div
                className="origin-top-left"
                style={{
                  width: `${100 / scale}%`,
                  transform: `scale(${scale})`,
                }}
              >
                <Nav
                  landmark={false}
                  $divider="start"
                  bar={{ $offset: offset }}
                  className="text-sm"
                >
                  {links.map(({ title, Icon, CurrentIcon }) => (
                    <NavLink
                      key={title}
                      render={<button type="button" />}
                      aria-current={title === current ? "page" : undefined}
                      onClick={() => setCurrent(title)}
                    >
                      <NavSlot>
                        {title === current ? (
                          <CurrentIcon aria-hidden />
                        ) : (
                          <Icon aria-hidden />
                        )}
                      </NavSlot>
                      <NavLinkLabel>{title}</NavLinkLabel>
                    </NavLink>
                  ))}
                </Nav>
              </div>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls className="items-start sm:grid-cols-[auto_minmax(0,1fr)]">
        <Choice
          label="Place of the bar"
          value={offset}
          options={[
            { value: "edge", label: "Edge" },
            { value: "halfway", label: "Halfway" },
            { value: "inset", label: "Inset" },
          ]}
          onChange={setOffset}
        />
        <DrawingStatus>
          {drawing && <Result {...drawing} offset={offset} scale={scale} />}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

interface PlaceProps {
  nav: Box;
  line: number;
  link: Box;
  bar: Box;
  icon: Box;
  otherIcon: Box;
  scale: number;
  offset: Offset;
}

/** Returns the spaces around the bar, before the scale. */
function getSpaces({ nav, line, link, bar, icon, ...props }: PlaceProps) {
  const { otherIcon, scale } = props;
  return {
    before: round((bar.left - nav.left) / scale - line),
    after: round((link.left - bar.right) / scale),
    inside: round((bar.left - link.left) / scale),
    above: round((bar.top - link.top) / scale),
    below: round((link.bottom - bar.bottom) / scale),
    moved: round((icon.left - otherIcon.left) / scale),
  };
}

function Result(props: PlaceProps) {
  const { before, after, inside, moved } = getSpaces(props);
  if (props.offset === "inset") {
    return (
      <>
        The bar is <Ink tone="space">{inside}px</Ink> from three sides of the
        link. The icon and the label move <Ink tone="guide">{moved}px</Ink> to
        make room for it.
      </>
    );
  }
  if (props.offset === "halfway") {
    return (
      <>
        The bar is in the middle between the <Ink tone="guide">line</Ink> and
        the link, with <Ink tone="space">{before}px</Ink> on each side.
      </>
    );
  }
  return (
    <>
      The bar covers the <Ink tone="guide">line</Ink> of the navigation, and it
      stops <Ink tone="space">{after}px</Ink> before the link.
    </>
  );
}

function Overlay(props: PlaceProps) {
  const { nav, line, link, bar, icon, otherIcon, scale, offset } = props;
  const { before, after, inside, above, below, moved } = getSpaces(props);
  const middle = (bar.top + bar.bottom) / 2;
  if (offset === "inset") {
    const place = link.bottom + 2 * scale;
    return (
      <>
        <Lines>
          <Hatch
            box={{
              left: link.left,
              top: bar.top,
              width: bar.left - link.left,
              height: bar.height,
            }}
          />
          <Hatch
            box={{
              left: bar.left,
              top: link.top,
              width: bar.width,
              height: bar.top - link.top,
            }}
          />
          <Hatch
            box={{
              left: bar.left,
              top: bar.bottom,
              width: bar.width,
              height: link.bottom - bar.bottom,
            }}
          />
          <Guide x={otherIcon.left} dashed />
          <Guide x={icon.left} dashed />
          <Span from={otherIcon.left} to={icon.left} at={place} tone="guide" />
        </Lines>
        <Tag x={(link.left + bar.left) / 2} y={middle}>
          {inside}
        </Tag>
        <Tag x={(bar.left + bar.right) / 2} y={(link.top + bar.top) / 2}>
          {above}
        </Tag>
        <Tag x={(bar.left + bar.right) / 2} y={(bar.bottom + link.bottom) / 2}>
          {below}
        </Tag>
        <Tag x={icon.left + 6} y={place} tone="guide" anchor="start">
          {moved}
        </Tag>
      </>
    );
  }
  const start = nav.left + line * scale;
  // The spaces are narrower than their values, which are above and below them.
  return (
    <>
      <Lines>
        <Guide x={nav.left + (line * scale) / 2} />
        <Hatch
          box={{
            left: start,
            top: bar.top,
            width: bar.left - start,
            height: bar.height,
          }}
        />
        <Hatch
          box={{
            left: bar.right,
            top: bar.top,
            width: link.left - bar.right,
            height: bar.height,
          }}
        />
      </Lines>
      {offset === "halfway" && (
        <Tag x={(start + bar.left) / 2} y={bar.top - 12}>
          {before}
        </Tag>
      )}
      <Tag x={(bar.right + link.left) / 2} y={bar.bottom + 12}>
        {after}
      </Tag>
    </>
  );
}
