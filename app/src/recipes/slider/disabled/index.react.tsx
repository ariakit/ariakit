import {
  Slider,
  SliderDescription,
  SliderField,
  SliderLabel,
  SliderValue,
} from "@ariakit/ui/components/slider.ariakit.react";

export default function Example() {
  return (
    <SliderField
      disabled
      max={500}
      defaultValue={200}
      format={{ style: "unit", unit: "gigabyte" }}
      locales="en-US"
      className="w-[24rem] max-w-full"
    >
      <SliderLabel>Storage</SliderLabel>
      <SliderValue />
      <Slider />
      <SliderDescription>
        Ask the owner of the workspace to change the storage.
      </SliderDescription>
    </SliderField>
  );
}
