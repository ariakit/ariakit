import {
  Slider,
  SliderField,
  SliderLabel,
  SliderValue,
} from "@ariakit/ui/components/slider.ariakit.react";

export default function Example() {
  return (
    <SliderField
      max={10}
      step={0.1}
      defaultValue={6.4}
      format={{
        style: "unit",
        unit: "centimeter",
        minimumFractionDigits: 1,
      }}
      locales="en-US"
      className="w-[30rem] max-w-full"
    >
      <SliderLabel>Length</SliderLabel>
      <SliderValue />
      <Slider
        $thumbKind="pin"
        thumb={{ $hole: true }}
        marks={{ majorStep: 1 }}
      />
    </SliderField>
  );
}
