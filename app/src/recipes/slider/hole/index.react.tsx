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
      <SliderField defaultValue={45} format={percent} locales="en-US">
        <SliderLabel>Music</SliderLabel>
        <SliderValue />
        <Slider thumb={{ $hole: true }} />
      </SliderField>
      <SliderField defaultValue={70} format={percent} locales="en-US">
        <SliderLabel>Voices</SliderLabel>
        <SliderValue />
        <Slider $fill="success" thumb={{ $hole: true }} />
      </SliderField>
    </div>
  );
}
