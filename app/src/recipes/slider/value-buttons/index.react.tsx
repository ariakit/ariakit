import {
  Button,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import {
  InputGroup,
  InputSlot,
} from "@ariakit/ui/components/input.ariakit.react";
import {
  Slider,
  SliderField,
  SliderLabel,
  SliderValueInput,
} from "@ariakit/ui/components/slider.ariakit.react";
import { IconMinus, IconPlus } from "@tabler/icons-react";
import { useState } from "react";

const min = 1;
const max = 12;

export default function Example() {
  const [guests, setGuests] = useState(4);
  return (
    <SliderField
      min={min}
      max={max}
      value={guests}
      setValue={setGuests}
      className="w-[24rem] max-w-full"
    >
      <SliderLabel>Guests</SliderLabel>
      <InputGroup $p={1} $fitContent>
        <InputSlot $size="2xl">
          {/* The button keeps the focus at the limit, so people who use a
              keyboard do not lose their place. */}
          <Button
            aria-label="Remove a guest"
            $size="sm"
            disabled={guests <= min}
            accessibleWhenDisabled
            onClick={() => setGuests(guests - 1)}
          >
            <ButtonSlot>
              <IconMinus aria-hidden />
            </ButtonSlot>
          </Button>
        </InputSlot>
        <SliderValueInput />
        <InputSlot $size="2xl">
          <Button
            aria-label="Add a guest"
            $size="sm"
            disabled={guests >= max}
            accessibleWhenDisabled
            onClick={() => setGuests(guests + 1)}
          >
            <ButtonSlot>
              <IconPlus aria-hidden />
            </ButtonSlot>
          </Button>
        </InputSlot>
      </InputGroup>
      <Slider />
    </SliderField>
  );
}
