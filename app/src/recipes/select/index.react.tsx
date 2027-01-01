import {
  Button,
  ButtonLabel,
} from "@ariakit/ui/components/button.ariakit.react";
import {
  ComboboxField,
  ComboboxItem,
  ComboboxPopover,
  ComboboxProvider,
  ComboboxSelect,
  ComboboxSelectLabel,
} from "@ariakit/ui/components/combobox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { useState } from "react";
import { getPhoto } from "../photos.ts";

const grinds = ["Whole beans", "Espresso", "Filter", "French press"];

const prices: Record<string, number> = { "250 g": 12, "500 g": 21, "1 kg": 38 };

const schedules = ["Every week", "Every 2 weeks", "Every month"];

interface SelectFieldProps {
  label: string;
  /** The name of the value in the form. */
  name: string;
  value: string;
  setValue: (value: string) => void;
  options: string[];
}

function SelectField({
  label,
  name,
  value,
  setValue,
  options,
}: SelectFieldProps) {
  return (
    <ComboboxProvider selectedValue={value} setSelectedValue={setValue}>
      <ComboboxField>
        <ComboboxSelectLabel>{label}</ComboboxSelectLabel>
        <ComboboxSelect name={name} />
      </ComboboxField>
      <ComboboxPopover>
        {options.map((option) => (
          <ComboboxItem key={option} value={option} checkmark="after" />
        ))}
      </ComboboxPopover>
    </ComboboxProvider>
  );
}

export default function Example() {
  const [grind, setGrind] = useState("Whole beans");
  const [size, setSize] = useState("500 g");
  const [schedule, setSchedule] = useState("Every 2 weeks");
  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={4}
      render={
        <form
          aria-label="Coffee subscription"
          onSubmit={(event) => event.preventDefault()}
        />
      }
      className="grid w-96 max-w-full gap-5 shadow-lg"
    >
      <Frame
        $p="none"
        render={
          <img
            {...getPhoto("1447933601403-0c6688de566e", 352, 144)}
            alt="Roasted coffee beans"
          />
        }
        className="h-36 w-full object-cover"
      />
      <div className="grid gap-1">
        <p className="text-lg font-semibold">House blend</p>
        <p className="ak-ink-70 text-sm">Cocoa, hazelnut, and orange peel</p>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-4">
        <SelectField
          label="Bag"
          name="size"
          value={size}
          setValue={setSize}
          options={Object.keys(prices)}
        />
        <SelectField
          label="Grind"
          name="grind"
          value={grind}
          setValue={setGrind}
          options={grinds}
        />
        <div className="col-span-full">
          <SelectField
            label="Delivery"
            name="schedule"
            value={schedule}
            setValue={setSchedule}
            options={schedules}
          />
        </div>
      </div>
      <div className="flex items-center justify-between gap-4">
        <p role="status" className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-2xl font-semibold">${prices[size]}</span>
          <span className="ak-ink-70 text-sm">{schedule.toLowerCase()}</span>
        </p>
        <Button type="submit" $layer="brand">
          <ButtonLabel>Subscribe</ButtonLabel>
        </Button>
      </div>
    </Frame>
  );
}
