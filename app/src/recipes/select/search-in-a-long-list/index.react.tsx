import {
  ComboboxEmpty,
  ComboboxField,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemLabel,
  ComboboxItemSlot,
  ComboboxList,
  ComboboxPopover,
  ComboboxProvider,
  ComboboxSelect,
  ComboboxSelectLabel,
} from "@ariakit/ui/components/combobox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  InputGroup,
  InputSlot,
} from "@ariakit/ui/components/input.ariakit.react";
import { IconSearch, IconWorld } from "@tabler/icons-react";
import { matchSorter, rankings } from "match-sorter";
import { useDeferredValue, useMemo, useState } from "react";
import { timeZones } from "./time-zones.ts";

const start = new Date("2027-01-14T18:00:00Z");

/** Returns the parts of the local time in a zone, such as its hour. */
function getLocalTime(timeZone: string) {
  const format = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    timeZoneName: "shortOffset",
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
  // Browsers and servers can put other spaces and commas between the parts, so
  // this leaves them out.
  const parts = format.formatToParts(start);
  return Object.fromEntries(parts.map(({ type, value }) => [type, value]));
}

const zones = timeZones.map((zone) => ({
  ...zone,
  // For example, GMT+5:30. It can be another one in summer.
  offset: getLocalTime(zone.id).timeZoneName ?? "",
}));

function searchZones(text: string) {
  return matchSorter(zones, text, {
    keys: ["city", "country", "offset"],
    threshold: rankings.CONTAINS,
    // Zones that match equally well keep the order of the list.
    baseSort: (a, b) => a.index - b.index,
  });
}

export default function Example() {
  // An app can start with the zone of the person, which the browser knows:
  // Intl.DateTimeFormat().resolvedOptions().timeZone
  const [timeZone, setTimeZone] = useState("Europe/Lisbon");
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const matches = useMemo(() => searchZones(deferredSearch), [deferredSearch]);
  const empty = matches.length === 0;
  const zone = zones.find((zone) => zone.id === timeZone);
  const time = getLocalTime(timeZone);
  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={5}
      render={<section aria-label="Film photography for beginners" />}
      className="grid w-96 max-w-full gap-5 shadow-lg"
    >
      <div className="grid gap-1">
        <p className="ak-ink-70 text-sm">Live class</p>
        <p className="text-lg font-semibold">Film photography for beginners</p>
      </div>
      <p role="status">
        <span className="block text-4xl font-semibold tracking-tight tabular-nums">
          {time.hour}:{time.minute}
        </span>{" "}
        <span className="ak-ink-70 text-sm">
          {time.weekday}, {time.day} {time.month}
        </span>
      </p>
      <ComboboxProvider
        selectedValue={timeZone}
        setSelectedValue={setTimeZone}
        inputValue={search}
        setInputValue={setSearch}
        resetValueOnHide
      >
        <ComboboxField>
          <ComboboxSelectLabel>Time zone</ComboboxSelectLabel>
          <ComboboxSelect
            icon={<IconWorld aria-hidden />}
            displayValue={zone?.city}
          />
        </ComboboxField>
        <ComboboxPopover sameWidth>
          {/* The frame covers the top of the popup and has the same padding, so
              the field lines up with the options. The popup has an edge, so the
              field draws none itself. */}
          <Frame $cover $p={1} $divide="inherit">
            <InputGroup $border={false} $lighten={false} $focus={false}>
              <InputSlot aria-hidden $ink={60}>
                <IconSearch />
              </InputSlot>
              <ComboboxInput
                autoSelect
                aria-label="Search time zones"
                placeholder="City, country, or offset"
              />
            </InputGroup>
          </Frame>
          {/* As far from the line as from the edge of the popup. */}
          <ComboboxList className="mt-1">
            {matches.map((zone) => (
              <ComboboxItem key={zone.id} value={zone.id} checkmark="before">
                <ComboboxItemLabel $grow>{zone.city}</ComboboxItemLabel>
                <ComboboxItemSlot $kind="text" $ink={60}>
                  {zone.offset}
                </ComboboxItemSlot>
              </ComboboxItem>
            ))}
          </ComboboxList>
          {empty && <ComboboxEmpty aria-hidden>No cities found</ComboboxEmpty>}
        </ComboboxPopover>
      </ComboboxProvider>
      {/* This element is always in the page, so screen readers announce the text
          when it changes. */}
      <div role="status" className="sr-only">
        {empty && "No cities found"}
      </div>
    </Frame>
  );
}
