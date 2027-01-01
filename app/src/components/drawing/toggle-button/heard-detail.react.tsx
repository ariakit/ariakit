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
import { Code } from "@ariakit/ui/components/code.ariakit.react";
import { cx } from "clava";
import {
  HeartIcon,
  MenuIcon,
  PauseIcon,
  PlayIcon,
  ShuffleIcon,
} from "lucide-react";
import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { Drawing, DrawingBox } from "../drawing.react.tsx";
import { HeardText } from "../heard.react.tsx";
import { readHeard } from "../heard.ts";
import type { Heard } from "../heard.ts";
import { useMeasure } from "../measure.ts";

function ShuffleButton() {
  const [shuffle, setShuffle] = useState(true);
  return (
    <Button
      $border
      $selectedInvert
      aria-pressed={shuffle}
      onClick={() => setShuffle(!shuffle)}
    >
      <ButtonSlot>
        <ShuffleIcon />
      </ButtonSlot>
      <ButtonLabel>Shuffle</ButtonLabel>
    </Button>
  );
}

function PlayButton() {
  const [playing, setPlaying] = useState(false);
  return (
    <Button $border onClick={() => setPlaying(!playing)}>
      <ButtonSlot>{playing ? <PauseIcon /> : <PlayIcon />}</ButtonSlot>
      <ButtonLabel>{playing ? "Pause" : "Play"}</ButtonLabel>
    </Button>
  );
}

function MenuButton() {
  const [open, setOpen] = useState(false);
  return (
    <Button $border aria-expanded={open} onClick={() => setOpen(!open)}>
      <ButtonSlot>
        <MenuIcon />
      </ButtonSlot>
      <ButtonLabel>Menu</ButtonLabel>
    </Button>
  );
}

function LikeButton() {
  const [liked, setLiked] = useState(true);
  const likes = liked ? 129 : 128;
  return (
    <Button
      $border
      $selectedLayer="danger"
      aria-label="Like"
      aria-pressed={liked}
      aria-description={`${likes} likes`}
      onClick={() => setLiked(!liked)}
    >
      <ButtonSlot>
        <HeartIcon fill={liked ? "currentColor" : "none"} />
      </ButtonSlot>
      <ButtonLabel className="tabular-nums">{likes}</ButtonLabel>
    </Button>
  );
}

interface RowProps {
  /** The button that the row is about. */
  button: ReactNode;
  /** The longest text that a screen reader reads for it. */
  longest: Heard;
  children: ReactNode;
}

const columns = "grid gap-x-6 px-4 sm:grid-cols-[8rem_minmax(0,1fr)]";

function Row({ button, longest, children }: RowProps) {
  const ref = useRef<HTMLDivElement>(null);
  const heard = useMeasure(ref, (element) => {
    const button = element.querySelector("button");
    return button && readHeard(button);
  });
  return (
    <li
      className={cx(
        columns,
        "items-center gap-y-3 border-(--ak-edge) py-4 not-first:border-t",
      )}
    >
      <div ref={ref} className="flex">
        {button}
      </div>
      <div className="grid gap-1.5">
        {/* On a phone, the header with this label has no place. */}
        <span className="ak-ink-70 text-xs sm:sr-only">Screen reader</span>
        {/* Keeps room for the longest text, so a press moves nothing. */}
        <div className="grid *:[grid-area:1/1]">
          <div aria-hidden className="invisible">
            <HeardText heard={longest} />
          </div>
          {heard && <HeardText heard={heard} />}
        </div>
        <p className="ak-ink-80 text-pretty">{children}</p>
      </div>
    </li>
  );
}

export default function ToggleButtonHeardDetail() {
  return (
    <Drawing label="What a screen reader reads for four buttons">
      <DrawingBox>
        <div className="text-sm">
          <div
            aria-hidden
            className={cx(
              columns,
              "ak-ink-70 border-b border-(--ak-edge) py-2 text-xs max-sm:hidden",
            )}
          >
            <span>On the page</span>
            <span>Screen reader</span>
          </div>
          <ul className="grid">
            <Row
              button={<ShuffleButton />}
              longest={{
                name: "Shuffle",
                role: "toggle button",
                states: ["not pressed"],
              }}
            >
              <Code>aria-pressed</Code> is the state, and the name stays the
              same. “Shuffle on” would say the state twice.
            </Row>
            <Row
              button={<PlayButton />}
              longest={{ name: "Pause", role: "button", states: [] }}
            >
              Play and Pause are two actions, and not a toggle. The name
              changes, so there’s no <Code>aria-pressed</Code>.
            </Row>
            <Row
              button={<MenuButton />}
              longest={{ name: "Menu", role: "button", states: ["collapsed"] }}
            >
              <Code>aria-expanded</Code> is for a button with the name of what
              it opens. Show sidebar is a setting, so it takes{" "}
              <Code>aria-pressed</Code>. Don’t set both.
            </Row>
            <Row
              button={<LikeButton />}
              longest={{
                name: "Like",
                role: "toggle button",
                states: ["not pressed", "128 likes"],
              }}
            >
              <Code>aria-description</Code> has the number that changes with the
              state, so the name doesn’t change.
            </Row>
          </ul>
        </div>
      </DrawingBox>
    </Drawing>
  );
}
