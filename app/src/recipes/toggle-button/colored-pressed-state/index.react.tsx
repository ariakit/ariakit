import { ButtonGroup } from "@ariakit/ui/components/button-group.ariakit.react";
import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { RepeatIcon, ShuffleIcon } from "lucide-react";
import { useState } from "react";

export default function Example() {
  const [shuffle, setShuffle] = useState(true);
  const [repeat, setRepeat] = useState(false);
  return (
    <ButtonGroup aria-label="Playback" $gap="sm">
      <Button
        aria-pressed={shuffle}
        onClick={() => setShuffle(!shuffle)}
        $selectedLayer="brand"
      >
        <ButtonSlot>
          <ShuffleIcon />
        </ButtonSlot>
        <ButtonLabel>Shuffle</ButtonLabel>
      </Button>
      <Button
        aria-pressed={repeat}
        onClick={() => setRepeat(!repeat)}
        $selectedLayer="brand"
      >
        <ButtonSlot>
          <RepeatIcon />
        </ButtonSlot>
        <ButtonLabel>Repeat</ButtonLabel>
      </Button>
    </ButtonGroup>
  );
}
