import {
  Button,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import {
  Combobox,
  ComboboxEmpty,
  ComboboxField,
  ComboboxItem,
  ComboboxItemContent,
  ComboboxItemDescription,
  ComboboxItemLabel,
  ComboboxItemSlot,
  ComboboxList,
} from "@ariakit/ui/components/combobox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { IconArrowsLeftRight } from "@tabler/icons-react";
import { matchSorter } from "match-sorter";
import { useDeferredValue, useMemo, useState } from "react";

interface Airport {
  code: string;
  city: string;
  name: string;
}

const airports: Airport[] = [
  { code: "AMS", city: "Amsterdam", name: "Schiphol" },
  { code: "BCN", city: "Barcelona", name: "El Prat" },
  { code: "EZE", city: "Buenos Aires", name: "Ezeiza" },
  { code: "CPH", city: "Copenhagen", name: "Kastrup" },
  { code: "LIS", city: "Lisbon", name: "Humberto Delgado" },
  { code: "MAD", city: "Madrid", name: "Barajas" },
  { code: "MEX", city: "Mexico City", name: "Benito Juárez" },
  { code: "YUL", city: "Montreal", name: "Trudeau" },
  { code: "NBO", city: "Nairobi", name: "Jomo Kenyatta" },
  { code: "GIG", city: "Rio de Janeiro", name: "Galeão" },
  { code: "SIN", city: "Singapore", name: "Changi" },
  { code: "HND", city: "Tokyo", name: "Haneda" },
];

/** Finds the airport of a city, in any letter case. */
function findAirport(city: string) {
  const text = city.trim().toLowerCase();
  return airports.find((airport) => airport.city.toLowerCase() === text);
}

function searchAirports(text: string) {
  const airport = findAirport(text);
  // With a city in the field, the other airports follow it, so that people can
  // see what else to choose.
  if (airport) return [airport, ...airports.filter((item) => item !== airport)];
  return matchSorter(airports, text, {
    keys: ["city", "code", "name"],
    // Airports that match equally well keep the order of the list.
    baseSort: (a, b) => a.index - b.index,
  });
}

interface AirportFieldProps {
  label: string;
  value: string;
  setValue: (value: string) => void;
}

function AirportField({ label, value, setValue }: AirportFieldProps) {
  const deferredValue = useDeferredValue(value);
  const matches = useMemo(() => searchAirports(deferredValue), [deferredValue]);
  const empty = matches.length === 0;
  return (
    <ComboboxField>
      <Combobox
        label={label}
        placeholder="City or airport"
        autoSelect
        autoComplete="both"
        inputValue={value}
        setInputValue={setValue}
        popover={{ "aria-label": `${label} airports` }}
      >
        <ComboboxList aria-label="Airports">
          {matches.map((airport) => (
            <ComboboxItem key={airport.code} value={airport.city}>
              <ComboboxItemContent>
                <ComboboxItemLabel>{airport.city}</ComboboxItemLabel>
                <ComboboxItemDescription>
                  {airport.name}
                </ComboboxItemDescription>
              </ComboboxItemContent>
              <ComboboxItemSlot $kind="text" $ink={60}>
                {airport.code}
              </ComboboxItemSlot>
            </ComboboxItem>
          ))}
        </ComboboxList>
        {empty && <ComboboxEmpty aria-hidden>No airports found</ComboboxEmpty>}
      </Combobox>
      {/* This element is always in the page, so screen readers announce the
          text when it changes. */}
      <div role="status" className="sr-only">
        {empty && "No airports found"}
      </div>
    </ComboboxField>
  );
}

function AirportCode({ airport }: { airport?: Airport }) {
  return (
    <div className="grid min-w-0 flex-1 justify-items-center">
      <p className="text-4xl font-semibold tracking-tight">
        {airport?.code ?? <span className="ak-ink-40">–––</span>}
      </p>
      <p className="ak-ink-70 max-w-full truncate text-sm">
        {airport?.name ?? "No airport yet"}
      </p>
    </div>
  );
}

export default function Example() {
  const [from, setFrom] = useState("Lisbon");
  const [to, setTo] = useState("Tokyo");

  const swap = () => {
    setFrom(to);
    setTo(from);
  };

  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={5}
      render={<section aria-label="Flight" />}
      className="grid w-96 max-w-full gap-6 shadow-lg"
    >
      <div className="flex items-center gap-2">
        <AirportCode airport={findAirport(from)} />
        <Button
          aria-label="Swap airports"
          onClick={swap}
          $border
          $rounded="full"
        >
          <ButtonSlot>
            <IconArrowsLeftRight aria-hidden />
          </ButtonSlot>
        </Button>
        <AirportCode airport={findAirport(to)} />
      </div>
      <div className="grid gap-4">
        <AirportField label="From" value={from} setValue={setFrom} />
        <AirportField label="To" value={to} setValue={setTo} />
      </div>
    </Frame>
  );
}
