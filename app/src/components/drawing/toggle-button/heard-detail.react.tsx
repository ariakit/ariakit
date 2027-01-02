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
import {
  IconArrowsShuffle,
  IconHeart,
  IconHeartFilled,
  IconMenu2,
  IconPlayerPause,
  IconPlayerPlay,
} from "@tabler/icons-react";
import { useState } from "react";
import { HeardRow, HeardRows } from "../heard-rows.react.tsx";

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
        <IconArrowsShuffle aria-hidden />
      </ButtonSlot>
      <ButtonLabel>Shuffle</ButtonLabel>
    </Button>
  );
}

function PlayButton() {
  const [playing, setPlaying] = useState(false);
  return (
    <Button $border onClick={() => setPlaying(!playing)}>
      <ButtonSlot>
        {playing ? (
          <IconPlayerPause aria-hidden />
        ) : (
          <IconPlayerPlay aria-hidden />
        )}
      </ButtonSlot>
      <ButtonLabel>{playing ? "Pause" : "Play"}</ButtonLabel>
    </Button>
  );
}

function MenuButton() {
  const [open, setOpen] = useState(false);
  return (
    <Button $border aria-expanded={open} onClick={() => setOpen(!open)}>
      <ButtonSlot>
        <IconMenu2 aria-hidden />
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
        {liked ? <IconHeartFilled aria-hidden /> : <IconHeart aria-hidden />}
      </ButtonSlot>
      <ButtonLabel className="tabular-nums">{likes}</ButtonLabel>
    </Button>
  );
}

export default function ToggleButtonHeardDetail() {
  return (
    <HeardRows label="What a screen reader reads for four buttons">
      <HeardRow
        element={<ShuffleButton />}
        selector="button"
        longest={{
          name: "Shuffle",
          role: "toggle button",
          states: ["not pressed"],
        }}
      >
        <Code>aria-pressed</Code> is the state, and the name stays the same.
        “Shuffle on” would say the state twice.
      </HeardRow>
      <HeardRow
        element={<PlayButton />}
        selector="button"
        longest={{ name: "Pause", role: "button", states: [] }}
      >
        Play and Pause are two actions, and not a toggle. The name changes, so
        there’s no <Code>aria-pressed</Code>.
      </HeardRow>
      <HeardRow
        element={<MenuButton />}
        selector="button"
        longest={{ name: "Menu", role: "button", states: ["collapsed"] }}
      >
        <Code>aria-expanded</Code> is for a button with the name of what it
        opens. Show sidebar is a setting, so it takes <Code>aria-pressed</Code>.
        Don’t set both.
      </HeardRow>
      <HeardRow
        element={<LikeButton />}
        selector="button"
        longest={{
          name: "Like",
          role: "toggle button",
          states: ["not pressed", "128 likes"],
        }}
      >
        <Code>aria-description</Code> has the number that changes with the
        state, so the name doesn’t change.
      </HeardRow>
    </HeardRows>
  );
}
