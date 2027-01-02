/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Menu, MenuButton, MenuItem, MenuProvider } from "@ariakit/react";
import {
  Button,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { button } from "@ariakit/ui/styles/button";
import { comboboxItem } from "@ariakit/ui/styles/combobox";
import { popover } from "@ariakit/ui/styles/popover";
import { IconDots } from "@tabler/icons-react";
import { DoDontDrawing } from "../do-dont.react.tsx";

interface MessageProps {
  /** Whether Reply has a button of its own, and not a place in the menu. */
  replyButton?: boolean;
}

function Message({ replyButton = false }: MessageProps) {
  const actions = ["Forward", "Mark as unread", "Archive"];
  return (
    <Frame
      $lighten
      $border
      $rounded="xl"
      $p={4}
      $gap="auto"
      className="grid w-72 max-w-full text-sm shadow-sm"
    >
      <div>
        <p className="text-base font-medium">Priya Nair</p>
        <p className="ak-ink-80">Can you bring the projector?</p>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {replyButton && <Button $lightnessPush>Reply</Button>}
        <MenuProvider>
          <MenuButton
            aria-label="More actions"
            {...button.jsx({ $lightnessPush: true })}
          >
            <ButtonSlot>
              <IconDots aria-hidden />
            </ButtonSlot>
          </MenuButton>
          <Menu
            portal
            gutter={8}
            shift="content"
            {...popover.jsx({
              $rounded: "lg",
              $innerRounded: true,
              $p: 1,
              className: "min-w-40 text-sm",
            })}
          >
            {(replyButton ? actions : ["Reply", ...actions]).map((action) => (
              <MenuItem key={action} {...comboboxItem.jsx()}>
                {action}
              </MenuItem>
            ))}
          </Menu>
        </MenuProvider>
      </div>
    </Frame>
  );
}

export default function MenuMainActionDetail() {
  return (
    <DoDontDrawing
      label="A message with a Reply button beside its menu, and one with only the menu"
      do={{
        text: "Give the most used action its own button. A reply takes one press.",
        children: <Message replyButton />,
      }}
      dont={{
        text: "Put every action in the menu. Reply is hidden, and it takes two presses.",
        children: <Message />,
      }}
    />
  );
}
