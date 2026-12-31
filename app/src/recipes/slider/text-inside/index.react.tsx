import {
  Slider,
  SliderField,
  SliderLabel,
  SliderValue,
} from "@ariakit/ui/components/slider.ariakit.react";

const adjustments = [
  { label: "Exposure", value: 64 },
  { label: "Contrast", value: 12 },
  { label: "Saturation", value: 92 },
];

export default function Example() {
  return (
    <div className="grid w-[20rem] max-w-full gap-2">
      {adjustments.map(({ label, value }) => (
        <SliderField
          key={label}
          $inside
          defaultValue={value}
          format={{ style: "unit", unit: "percent" }}
          locales="en-US"
        >
          <SliderLabel>{label}</SliderLabel>
          <SliderValue />
          <Slider />
        </SliderField>
      ))}
    </div>
  );
}
