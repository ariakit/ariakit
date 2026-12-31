import {
  SliderField,
  SliderLabel,
  SliderRange,
  SliderValue,
} from "@ariakit/ui/components/slider.ariakit.react";

export default function Example() {
  return (
    <SliderField
      max={600}
      step={10}
      defaultValue={[120, 480]}
      format={{ style: "currency", currency: "USD", maximumFractionDigits: 0 }}
      locales="en-US"
      className="w-[24rem] max-w-full"
    >
      <SliderLabel>Price per night</SliderLabel>
      <SliderValue />
      <SliderRange
        start={{ "aria-label": "Lowest price", name: "min" }}
        end={{ "aria-label": "Highest price", name: "max" }}
      />
    </SliderField>
  );
}
