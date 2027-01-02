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
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import {
  Nav,
  NavLink,
  NavLinkLabel,
  NavSlot,
} from "@ariakit/ui/components/nav.ariakit.react";
import {
  Shell,
  ShellHeader,
  ShellMain,
  ShellSidebar,
  ShellSidebarBody,
  ShellStart,
} from "@ariakit/ui/components/shell.ariakit.react";
import {
  IconBook,
  IconBookFilled,
  IconFolder,
  IconFolderFilled,
  IconHexagon,
  IconLayoutSidebar,
  IconMapRoute,
  IconMapRouteFilled,
} from "@tabler/icons-react";
import { useRef, useState } from "react";
import { Range } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { Guide, Hatch, Lines, Span, Tag } from "../marks.react.tsx";
import { getBox, useMeasure, useWidth } from "../measure.ts";
import { Scaled, getPart } from "../shell-specimen.react.tsx";
import { Stage } from "../stage.react.tsx";

const SPACES = [0, 1, 2, 3, 4, 5, 6] as const;
const SCALE = 2;
const HEIGHT = 178;
// The drawing shows the corner of a window, so the space is before it only.
const MARGIN = 24;

const links = [
  { title: "Installation", Icon: IconBook, CurrentIcon: IconBookFilled },
  { title: "Structure", Icon: IconFolder, CurrentIcon: IconFolderFilled },
  { title: "Routing", Icon: IconMapRoute, CurrentIcon: IconMapRouteFilled },
];

const texts = {
  aligned:
    "At the default, the bar and the rows of the sidebar start on the same edge.",
  moved:
    "The bar left the edge of the sidebar’s rows. Set the same $p on the sidebar body to line them up again.",
};

export default function BarSpaceDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [space, setSpace] = useState<(typeof SPACES)[number]>(3);
  const [current, setCurrent] = useState("Installation");
  const [open, setOpen] = useState(true);
  const width = useWidth(stageRef, 702);
  const drawing = useMeasure(stageRef, (stage) => {
    const header = getPart(stage, "header");
    const toggle = getPart(stage, "toggle");
    if (!header || !toggle) return null;
    return {
      header: getBox(header, stage),
      toggle: getBox(toggle, stage),
    };
  });
  const value = (length: number) => Math.round((length / SCALE) * 10) / 10;
  // On a phone, the header goes on past the edge of the stage.
  const heightLine = Math.min((drawing?.header.right ?? 0) - 72, width - 12);
  const overlay = drawing && (
    <>
      <Lines>
        <Hatch
          box={{
            left: drawing.header.left,
            top: drawing.toggle.top,
            width: drawing.toggle.left - drawing.header.left,
            height: drawing.toggle.height,
          }}
        />
        <Hatch
          box={{
            left: drawing.toggle.left,
            top: drawing.header.top,
            width: drawing.toggle.width,
            height: drawing.toggle.top - drawing.header.top,
          }}
        />
        <Hatch
          box={{
            left: drawing.toggle.left,
            top: drawing.toggle.bottom,
            width: drawing.toggle.width,
            height: drawing.header.bottom - SCALE - drawing.toggle.bottom,
          }}
        />
        <Guide x={drawing.toggle.left} />
        <Guide y={drawing.header.bottom - 1} />
        <Span
          vertical
          from={drawing.header.top}
          to={drawing.header.bottom}
          at={heightLine}
          tone="guide"
        />
      </Lines>
      <Tag x={heightLine} y={drawing.header.bottom + 14} tone="guide">
        {value(drawing.header.height)}
      </Tag>
      {space > 1 && (
        <>
          <Tag
            x={(drawing.header.left + drawing.toggle.left) / 2}
            y={(drawing.toggle.top + drawing.toggle.bottom) / 2}
          >
            {value(drawing.toggle.left - drawing.header.left)}
          </Tag>
          <Tag
            x={(drawing.toggle.left + drawing.toggle.right) / 2}
            y={(drawing.header.top + drawing.toggle.top) / 2}
          >
            {value(drawing.toggle.top - drawing.header.top)}
          </Tag>
          <Tag
            x={(drawing.toggle.left + drawing.toggle.right) / 2}
            y={(drawing.toggle.bottom + drawing.header.bottom - SCALE) / 2}
          >
            {value(drawing.header.bottom - SCALE - drawing.toggle.bottom)}
          </Tag>
        </>
      )}
    </>
  );
  return (
    <Drawing label="The space around the controls of a header, enlarged">
      <DrawingBox>
        <Stage ref={stageRef} overlay={overlay}>
          <div style={{ paddingTop: MARGIN, paddingLeft: MARGIN }}>
            <Scaled
              className="rounded-tl-lg shadow-[-1px_-1px_0_var(--ak-edge)]"
              width={Math.max(280, (width - MARGIN) / SCALE)}
              height={HEIGHT}
              scale={SCALE}
            >
              <Shell className="min-h-full!" $layer="canvas">
                <ShellHeader
                  render={<div />}
                  data-part="header"
                  $p={space}
                  $sticky={false}
                >
                  <ShellStart>
                    <Button
                      data-part="toggle"
                      aria-label="Toggle example sidebar"
                      aria-expanded={open}
                      onClick={() => setOpen(!open)}
                    >
                      <ButtonSlot>
                        <IconLayoutSidebar aria-hidden />
                      </ButtonSlot>
                    </Button>
                    <span className="flex items-center gap-2 font-semibold">
                      <IconHexagon
                        aria-hidden
                        stroke={1.5}
                        className="size-5"
                      />
                      Acme Docs
                    </span>
                  </ShellStart>
                </ShellHeader>
                <ShellSidebar $show open={open} $width="xs">
                  <ShellSidebarBody>
                    <Nav landmark={false} $cover>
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
                  </ShellSidebarBody>
                </ShellSidebar>
                <ShellMain render={<div />} />
              </Shell>
            </Scaled>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls className="items-start xl:grid-cols-[minmax(0,1fr)_auto]">
        <Range
          label="Space around the controls"
          min={0}
          max={6}
          value={space}
          format={(value) => `$p={${value}}`}
          onChange={(value) => {
            const next = SPACES.find((space) => space === value);
            if (next != null) setSpace(next);
          }}
        />
        <DrawingStatus className="sm:w-64" texts={Object.values(texts)}>
          {space === 3 ? texts.aligned : texts.moved}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}
