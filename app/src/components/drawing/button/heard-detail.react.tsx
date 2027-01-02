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
import { IconX } from "@tabler/icons-react";
import { useState } from "react";
import { HeardRow, HeardRows } from "../heard-rows.react.tsx";

function FollowButton() {
  const [following, setFollowing] = useState(false);
  return (
    <Button $border onClick={() => setFollowing(!following)}>
      <ButtonLabel>{following ? "Unfollow" : "Follow"}</ButtonLabel>
    </Button>
  );
}

export default function ButtonHeardDetail() {
  return (
    <HeardRows label="What a screen reader reads for four kinds of buttons">
      <HeardRow
        element={<FollowButton />}
        selector="button"
        longest={{ name: "Unfollow", role: "button", states: [] }}
      >
        The text is the name. It changes with the action, so the button needs no
        other state.
      </HeardRow>
      <HeardRow
        element={
          <Button $border aria-label="Close">
            <ButtonSlot>
              <IconX aria-hidden />
            </ButtonSlot>
          </Button>
        }
        selector="button"
      >
        An icon isn’t a name, so this button has an <Code>aria-label</Code>.
      </HeardRow>
      <HeardRow
        element={
          <Button $border disabled accessibleWhenDisabled>
            <ButtonLabel>Publish</ButtonLabel>
          </Button>
        }
        selector="button"
      >
        With <Code>accessibleWhenDisabled</Code>, people still find the button
        with the Tab key, and hear that they can’t use it.
      </HeardRow>
      <HeardRow
        element={
          <Button $border render={<a href="/react/recipes/button/" />}>
            <ButtonLabel>Examples</ButtonLabel>
          </Button>
        }
        selector="a"
      >
        An <Code>a</Code> element with an <Code>href</Code> stays a link, also
        when it looks like a button.
      </HeardRow>
    </HeardRows>
  );
}
