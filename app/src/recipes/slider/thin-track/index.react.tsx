import {
  Slider,
  SliderField,
  SliderLabel,
  SliderValue,
} from "@ariakit/ui/components/slider.ariakit.react";

const settings = [
  { label: "Letter spacing", max: 20, value: 6 },
  { label: "Line height", max: 60, value: 28 },
  { label: "Corner radius", max: 40, value: 12 },
];

export default function Example() {
  return (
    <div className="grid w-[18rem] max-w-full gap-4">
      {settings.map(({ label, max, value }) => (
        <SliderField
          key={label}
          max={max}
          defaultValue={value}
          format={(number) => `${number}px`}
        >
          <SliderLabel>{label}</SliderLabel>
          <SliderValue />
          {/* Only the first slider has few enough steps to show marks, so the
              three look the same without them. */}
          <Slider $thumbSize={4} track={{ $thickness: 1 }} marks={false} />
        </SliderField>
      ))}
    </div>
  );
}
