import {
  Slider,
  SliderField,
  SliderLabel,
  SliderValue,
} from "@ariakit/ui/components/slider.ariakit.react";

const percent = { style: "unit", unit: "percent" } as const;

export default function Example() {
  return (
    <div className="grid w-[24rem] max-w-full gap-6">
      <SliderField defaultValue={35} format={percent} locales="en-US">
        <SliderLabel>Warmth</SliderLabel>
        <SliderValue />
        <Slider thumb={{ $split: true }} />
      </SliderField>
      <SliderField defaultValue={65} format={percent} locales="en-US">
        <SliderLabel>Tint</SliderLabel>
        <SliderValue />
        <Slider $thumbKind="pin" thumb={{ $split: true, $hole: true }} />
      </SliderField>
    </div>
  );
}
