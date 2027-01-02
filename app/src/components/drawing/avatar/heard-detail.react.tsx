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
  Avatar,
  AvatarGroup,
  AvatarSlot,
} from "@ariakit/ui/components/avatar.ariakit.react";
import {
  Button,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Code } from "@ariakit/ui/components/code.ariakit.react";
import { IconCheck } from "@tabler/icons-react";
import { HeardRow, HeardRows } from "../heard-rows.react.tsx";

export default function AvatarHeardDetail() {
  return (
    <HeardRows label="What a screen reader reads for avatars in four places">
      <HeardRow
        selector="p"
        longest={{ name: "Hana", role: "text", states: [] }}
        element={
          <p className="flex items-center gap-2">
            <Avatar $layer="brand" $hue="magenta" $size={8}>
              HK
            </Avatar>
            Hana
          </p>
        }
      >
        The name is beside the avatar, so the avatar is hidden. The initials
        would only add noise.
      </HeardRow>
      <HeardRow
        selector=".ui-avatar"
        longest={{ name: "Maya Chen, available", role: "image", states: [] }}
        element={
          <Avatar
            aria-label="Maya Chen, available"
            $layer="brand"
            $hue="blue"
            $size={10}
          >
            MC
            <AvatarSlot $layer="success">
              <IconCheck aria-hidden stroke={4} />
            </AvatarSlot>
          </Avatar>
        }
      >
        On its own, the avatar needs an <Code>aria-label</Code>. It makes the
        avatar one image, so the label also says what the slot means.
      </HeardRow>
      <HeardRow
        selector="button"
        longest={{ name: "Account", role: "button", states: [] }}
        element={
          <Button $border aria-label="Account" $rounded="full">
            <ButtonSlot $kind="box">
              <Avatar $layer="brand" $hue="green">
                RD
              </Avatar>
            </ButtonSlot>
          </Button>
        }
      >
        The avatar in a button is hidden too, so the <Code>aria-label</Code> of
        the button says what the button is for.
      </HeardRow>
      <HeardRow
        selector={[
          "[role=group]",
          ".ui-avatar:nth-child(1)",
          ".ui-avatar:nth-child(2)",
          ".ui-avatar:nth-child(3)",
        ]}
        longest={[
          { name: "Project members", role: "group", states: [] },
          { name: "Sam Ortega", role: "image", states: [] },
          { name: "Tom Becker", role: "image", states: [] },
          { name: "3 more members", role: "image", states: [] },
        ]}
        element={
          <AvatarGroup aria-label="Project members" $size={8}>
            <Avatar aria-label="Sam Ortega" $layer="brand" $hue="orange">
              SO
            </Avatar>
            <Avatar aria-label="Tom Becker" $layer="brand" $hue="blue">
              TB
            </Avatar>
            <Avatar aria-label="3 more members">+3</Avatar>
          </AvatarGroup>
        }
      >
        With an <Code>aria-label</Code>, the row is a group. No names follow
        these avatars, so each one has a label too.
      </HeardRow>
    </HeardRows>
  );
}
