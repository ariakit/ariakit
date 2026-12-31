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
      <SliderField defaultValue={40} format={percent} locales="en-US">
        <SliderLabel>Bass</SliderLabel>
        <SliderValue />
        <Slider
          $thumbKind="pin"
          fill={{ $contrast: true }}
          thumb={{ $split: true, $filled: true, $contrast: true }}
        />
      </SliderField>
      <SliderField defaultValue={75} format={percent} locales="en-US">
        <SliderLabel>Treble</SliderLabel>
        <SliderValue />
        <Slider
          $fill="success"
          $thumbKind="pin"
          fill={{ $contrast: true }}
          thumb={{ $split: true, $filled: true, $contrast: true }}
        />
      </SliderField>
    </div>
  );
}
