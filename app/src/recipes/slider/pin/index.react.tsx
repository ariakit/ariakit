import {
  Slider,
  SliderField,
  SliderLabel,
  SliderValue,
} from "@ariakit/ui/components/slider.ariakit.react";

const seconds = {
  style: "unit",
  unit: "second",
  minimumFractionDigits: 1,
} as const;

export default function Example() {
  return (
    <div className="grid w-[24rem] max-w-full gap-6">
      <SliderField
        max={5}
        step={0.1}
        defaultValue={1.2}
        format={seconds}
        locales="en-US"
      >
        <SliderLabel>Fade in</SliderLabel>
        <SliderValue />
        <Slider $thumbKind="pin" />
      </SliderField>
      <SliderField
        max={5}
        step={0.1}
        defaultValue={3.5}
        format={seconds}
        locales="en-US"
      >
        <SliderLabel>Fade out</SliderLabel>
        <SliderValue />
        <Slider $thumbKind="pin" thumb={{ $hole: true }} />
      </SliderField>
    </div>
  );
}
