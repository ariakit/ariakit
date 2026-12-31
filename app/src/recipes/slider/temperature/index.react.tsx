import {
  Slider,
  SliderField,
  SliderLabel,
  SliderValue,
} from "@ariakit/ui/components/slider.ariakit.react";

export default function Example() {
  return (
    <SliderField
      min={16}
      max={26}
      step={0.5}
      defaultValue={20.5}
      format={{
        style: "unit",
        unit: "celsius",
        minimumFractionDigits: 1,
      }}
      locales="en-US"
      className="w-[24rem] max-w-full"
    >
      <SliderLabel>Bedroom</SliderLabel>
      <SliderValue />
      <Slider
        thumb={{ $hole: true }}
        marks={{ majorStep: 2, label: (value) => `${value}°` }}
      />
    </SliderField>
  );
}
