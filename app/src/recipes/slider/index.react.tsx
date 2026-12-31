import {
  Slider,
  SliderField,
  SliderLabel,
  SliderValue,
} from "@ariakit/ui/components/slider.ariakit.react";

export default function Example() {
  return (
    <SliderField
      defaultValue={60}
      format={{ style: "unit", unit: "percent" }}
      locales="en-US"
      className="w-[24rem] max-w-full"
    >
      <SliderLabel>Opacity</SliderLabel>
      <SliderValue />
      <Slider name="opacity" />
    </SliderField>
  );
}
