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

export default function Example() {
  return (
    <SliderField
      min={100}
      max={1600}
      step={10}
      defaultValue={960}
      className="w-[24rem] max-w-full"
    >
      <SliderLabel>Width</SliderLabel>
      <InputGroup $p={1} $fitContent>
        <SliderValueInput />
        <InputSlot $kind="text" $ink={60}>
          px
        </InputSlot>
      </InputGroup>
      <Slider name="width" />
    </SliderField>
  );
}
