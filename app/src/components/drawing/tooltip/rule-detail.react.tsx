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
  Input,
  InputDescription,
  InputField,
  InputLabel,
} from "@ariakit/ui/components/input.ariakit.react";
import { Tooltip } from "@ariakit/ui/components/tooltip.ariakit.react";
import { IconInfoCircle } from "@tabler/icons-react";
import { useId } from "react";
import { DoDontDrawing } from "../do-dont.react.tsx";

const rule = "Use 10 or more characters.";

interface PasswordProps {
  /** Whether the rule is only in the tooltip of a button. */
  tooltip?: boolean;
}

function Password({ tooltip = false }: PasswordProps) {
  const id = useId();
  return (
    // Both fields have the same height, so they line up.
    <InputField className="min-h-24 w-64 max-w-full content-start text-sm">
      <div className="flex items-center gap-2.5">
        <InputLabel htmlFor={id}>New password</InputLabel>
        {tooltip && (
          <Tooltip text={rule}>
            <Button aria-label="Password rule" $size="sm" $p={1} $m={-1.5}>
              <ButtonSlot>
                <IconInfoCircle aria-hidden />
              </ButtonSlot>
            </Button>
          </Tooltip>
        )}
      </div>
      <Input
        id={id}
        type="password"
        autoComplete="new-password"
        aria-describedby={tooltip ? undefined : `${id}-rule`}
      />
      {!tooltip && (
        <InputDescription id={`${id}-rule`}>{rule}</InputDescription>
      )}
    </InputField>
  );
}

export default function TooltipRuleDetail() {
  return (
    <DoDontDrawing
      label="A password field with its rule below it, and one with the rule in a tooltip"
      do={{
        text: "Put what people need on the page. They see it before they type.",
        children: <Password />,
      }}
      dont={{
        text: "Hide it in a tooltip. It’s easy to miss, and touch screens don’t show it.",
        children: <Password tooltip />,
      }}
    />
  );
}
