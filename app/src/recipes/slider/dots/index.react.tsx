import {
  Slider,
  SliderDescription,
  SliderField,
  SliderLabel,
  SliderValue,
} from "@ariakit/ui/components/slider.ariakit.react";

const efforts = ["Minimal", "Low", "Medium", "High", "Extra high", "Maximum"];

export default function Example() {
  return (
    <SliderField
      max={efforts.length - 1}
      defaultValue={3}
      format={(value) => efforts[value] ?? ""}
      className="w-[24rem] max-w-full"
    >
      <SliderLabel>Effort</SliderLabel>
      <SliderValue />
      <Slider
        $thumbSize={4.5}
        track={{ $thickness: 6 }}
        marks={{ $kind: "dots" }}
      />
      <SliderDescription>
        A higher effort takes longer and finds more.
      </SliderDescription>
    </SliderField>
  );
}
