/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import * as ak from "@ariakit/react";
import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { popover } from "@ariakit/ui/styles/popover";
import { IconChevronDown } from "@tabler/icons-react";
import { useState } from "react";
import { AppPlusLink } from "#app/components/app-plus-link.react.tsx";
import { Crosshair } from "#app/components/crosshair.react.tsx";
import type { CornerState } from "./corner-state.ts";
import { useCorner } from "./corner-state.ts";
import { FormError } from "./fields.react.tsx";
import { PageLink, PersonAvatar } from "./parts.react.tsx";
import { MenuAction } from "./section.react.tsx";

interface PersonMenuProps extends CornerState {
  email: string;
}

/** The person who is signed in, with the ways to change that. */
function PersonMenu({ email, accountHref, changeHref }: PersonMenuProps) {
  // Until the script of the page runs, which is another one, nothing signs out.
  const signOut = useCorner()?.signOut;
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <ak.MenuProvider placement="bottom-end" open={open} setOpen={setOpen}>
      <Button
        $p={1.25}
        $rounded="none"
        $forceRounded
        render={<ak.MenuButton />}
        inert={!signOut}
        aria-label={`${email}, your account`}
        className="relative max-w-56 xl:max-w-80"
      >
        {/* A phone has room only for the first letter. */}
        <ButtonSlot $kind="box" className="ui-shell-4xl:hidden">
          <PersonAvatar email={email} />
        </ButtonSlot>
        <ButtonLabel className="ui-shell-max-4xl:hidden">{email}</ButtonLabel>
        <ButtonSlot className="ui-shell-max-4xl:hidden">
          <IconChevronDown aria-hidden />
        </ButtonSlot>
        <Crosshair />
      </Button>
      <ak.Menu
        portal
        unmountOnHide
        gutter={9}
        {...popover.jsx({
          $p: 1,
          className: "w-max max-w-[min(20rem,calc(100dvw-1rem))] min-w-52",
        })}
      >
        {/* The button on a phone does not show the address. */}
        <Text
          $size="sm"
          $ink={70}
          className="block truncate px-2 py-1.5 min-[56rem]:hidden"
        >
          {email}
        </Text>
        {accountHref && (
          <MenuAction render={<PageLink href={accountHref} />}>
            Your account
          </MenuAction>
        )}
        {changeHref && (
          <MenuAction render={<PageLink href={changeHref} />}>
            Use another account
          </MenuAction>
        )}
        <MenuAction
          // The text of an error shows in the menu.
          hideOnClick={false}
          onClick={async () => {
            setError(null);
            const text = await signOut?.();
            setError(text ?? null);
            if (text) return;
            setOpen(false);
          }}
        >
          Sign out
        </MenuAction>
        <FormError>{error}</FormError>
      </ak.Menu>
    </ak.MenuProvider>
  );
}

export interface PlusCornerProps {
  /** What the server knows, for the page before its script runs. */
  served: CornerState;
}

/**
 * The corner of the top bar on the pages of a person: who is signed in, or the
 * link of the other pages for a visitor.
 */
export function PlusCorner({ served }: PlusCornerProps) {
  const corner = useCorner() ?? served;
  const { email, signInHref } = corner;
  if (email) return <PersonMenu key={email} {...corner} email={email} />;
  return (
    // A phone has these links in its menu.
    <div className="ui-shell-max-4xl:hidden">
      <AppPlusLink signInHref={signInHref} reload={!signInHref} />
    </div>
  );
}
