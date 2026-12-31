import {
  Slider,
  SliderField,
  SliderLabel,
  SliderValue,
} from "@ariakit/ui/components/slider.ariakit.react";

export default function Example() {
  return (
    <SliderField
      defaultValue={55}
      format={{ style: "unit", unit: "percent" }}
      locales="en-US"
      className="w-[24rem] max-w-full"
    >
      <SliderLabel>Brightness</SliderLabel>
      <SliderValue />
      <Slider $thumbSize={4.5} track={{ $thickness: 6 }} />
    </SliderField>
  );
}
