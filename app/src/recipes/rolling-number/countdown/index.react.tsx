import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { RollingNumber } from "@ariakit/ui/components/rolling-number.ariakit.react";
import {
  SlotFrame,
  SlotFrameSlot,
  SlotFrameText,
} from "@ariakit/ui/components/slot-frame.ariakit.react";
import { PauseIcon, PlayIcon, RotateCcwIcon, TimerIcon } from "lucide-react";
import { useEffect, useId, useState } from "react";

const START = 120;
const twoDigits = { minimumIntegerDigits: 2 };
// The tens of seconds go from 0 to 5, so 00 rolls down to 59 in one step.
const secondsDigits = { 1: { max: 5 } };

export default function Example() {
  const titleId = useId();
  const [remaining, setRemaining] = useState(START);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => {
      setRemaining((seconds) => Math.max(seconds - 1, 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [running]);

  if (running && remaining === 0) {
    setRunning(false);
  }

  // The digits roll down while the timer runs, even from 00 to 59. A reset
  // rolls each number the way its value changes, so the minutes roll up and the
  // seconds roll down to 00.
  const trend = running ? -1 : undefined;

  return (
    <Frame
      $lighten
      $rounded="2xl"
      $border
      $p={5}
      className="grid w-xs max-w-full gap-4 shadow-sm"
    >
      <SlotFrame $p="none" $weight="semibold">
        <SlotFrameSlot aria-hidden $ink={70}>
          <TimerIcon />
        </SlotFrameSlot>
        <SlotFrameText id={titleId}>Focus break</SlotFrameText>
      </SlotFrame>
      <Frame
        $darken={0.5}
        $rounded="xl"
        $p={4}
        className="grid place-items-center"
      >
        <span
          role="timer"
          aria-labelledby={titleId}
          className="text-5xl font-semibold"
        >
          <RollingNumber
            value={Math.floor(remaining / 60)}
            format={twoDigits}
            locales="en-US"
            trend={trend}
          />
          :
          <RollingNumber
            value={remaining % 60}
            format={twoDigits}
            locales="en-US"
            trend={trend}
            digits={secondsDigits}
          />
        </span>
      </Frame>
      <div className="grid grid-cols-2 gap-2">
        <Button
          $layer="brand"
          $kind="bevel"
          disabled={remaining === 0}
          accessibleWhenDisabled
          onClick={() => setRunning(!running)}
        >
          <ButtonSlot>{running ? <PauseIcon /> : <PlayIcon />}</ButtonSlot>
          <ButtonLabel>{running ? "Pause" : "Start"}</ButtonLabel>
        </Button>
        <Button
          $kind="bevel"
          onClick={() => {
            setRunning(false);
            setRemaining(START);
          }}
        >
          <ButtonSlot>
            <RotateCcwIcon />
          </ButtonSlot>
          <ButtonLabel>Reset</ButtonLabel>
        </Button>
      </div>
    </Frame>
  );
}
