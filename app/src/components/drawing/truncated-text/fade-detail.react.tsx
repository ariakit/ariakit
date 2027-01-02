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
import { Tooltip } from "@ariakit/ui/components/tooltip.ariakit.react";
import { IconPlayerPause, IconPlayerPlay } from "@tabler/icons-react";
import { useState } from "react";
import { TruncatedText } from "#app/plus/ui/components/truncated-text.ariakit.react.tsx";
import { DoDontDrawing } from "../do-dont.react.tsx";

const episodes = [
  "Why lighthouse keepers slept in shifts all winter",
  "The town that moved two miles to the left overnight",
  "How a paper map got a whole country lost",
];

interface EpisodesProps {
  fadeButton?: boolean;
}

function Episodes({ fadeButton }: EpisodesProps) {
  const [playing, setPlaying] = useState("");
  return (
    <ul
      aria-label="Episodes"
      className="grid w-64 max-w-full grid-cols-[minmax(0,1fr)] gap-2 text-sm"
    >
      {episodes.map((title) => {
        const pressed = playing === title;
        const buttonProps = {
          $lightnessPush: true,
          "aria-pressed": pressed,
          onClick: () => setPlaying(pressed ? "" : title),
          className: "w-full min-w-0 justify-start overflow-hidden",
        };
        const icon = (
          <ButtonSlot aria-hidden>
            {pressed ? <IconPlayerPause /> : <IconPlayerPlay />}
          </ButtonSlot>
        );
        return (
          <li key={title}>
            <Tooltip text={title}>
              {fadeButton ? (
                <TruncatedText $fade render={<Button {...buttonProps} />}>
                  {icon}
                  <ButtonLabel $truncate={false} className="flex-none">
                    {title}
                  </ButtonLabel>
                </TruncatedText>
              ) : (
                <Button {...buttonProps}>
                  {icon}
                  <TruncatedText $fade render={<ButtonLabel />}>
                    {title}
                  </TruncatedText>
                </Button>
              )}
            </Tooltip>
          </li>
        );
      })}
    </ul>
  );
}

export default function FadeDetail() {
  return (
    <DoDontDrawing
      label="Buttons with a fade on the text, and with a fade on the whole button"
      do={{
        text: "Fade the text in the button. The button around it stays whole.",
        children: <Episodes />,
      }}
      dont={{
        text: "Fade the button itself. Its surface fades too, and its end gets lost.",
        children: <Episodes fadeButton />,
      }}
    />
  );
}
