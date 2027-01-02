import * as ak from "@ariakit/react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  CheckboxCard,
  CheckboxCardCheck,
  CheckboxCardLabel,
  CheckboxGroup,
  CheckboxList,
} from "@ariakit/ui/components/checkbox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { useId, useRef, useState } from "react";
import { getPhoto } from "../../photos.ts";

const filters = [
  { value: "easy", label: "Easy" },
  { value: "loop", label: "Loop" },
  { value: "lake", label: "Lake" },
  { value: "dogs", label: "Dogs" },
];

const hikes = [
  {
    name: "Emerald Lake",
    detail: "6 km, 120 m up",
    time: "2 h",
    photo: "1501785888041-af3ef285b470",
    tags: ["easy", "loop", "lake"],
  },
  {
    name: "Tall Pines",
    detail: "4 km, 60 m up",
    time: "1 h",
    photo: "1441974231531-c6227db76b6e",
    tags: ["easy", "dogs"],
  },
  {
    name: "Cloud Ridge",
    detail: "14 km, 710 m up",
    time: "6 h",
    photo: "1470071459604-3b5ec3a7fe05",
    tags: ["loop", "dogs"],
  },
  {
    name: "Old Jetty",
    detail: "3 km, flat",
    time: "45 min",
    photo: "1439066615861-d1af74d74000",
    tags: ["easy", "lake", "dogs"],
  },
];

export default function Example() {
  const headingId = useId();
  const firstFilterRef = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState(["easy"]);
  // A hike has to match all the checked chips.
  const visibleHikes = hikes.filter((hike) =>
    selected.every((filter) => hike.tags.includes(filter)),
  );
  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={5}
      render={<section aria-labelledby={headingId} />}
      className="grid w-[26rem] max-w-full gap-4 shadow-lg"
    >
      <div className="flex items-baseline justify-between gap-3">
        <Heading $level={4} id={headingId}>
          Hikes near you
        </Heading>
        <Text role="status" $ink={70} className="text-sm tabular-nums">
          {visibleHikes.length} {visibleHikes.length === 1 ? "hike" : "hikes"}
        </Text>
      </div>
      <CheckboxGroup aria-label="Filters">
        {/* The chips go in a row, and they wrap when it is full. Small chips
            take a smaller gap than cards. */}
        <CheckboxList $gap="md" className="flex-row flex-wrap text-sm">
          <ak.CheckboxProvider value={selected} setValue={setSelected}>
            {filters.map((filter, index) => (
              <CheckboxCard
                key={filter.value}
                ref={index === 0 ? firstFilterRef : undefined}
                name="filters"
                value={filter.value}
                // The round ends don't follow the corners of the card around
                // them.
                $rounded="full"
                $forceRounded
                $p={1.5}
              >
                {/* The place of the check stays, so a chip never changes its
                    width. */}
                <CheckboxCardCheck $off="centered" />
                <CheckboxCardLabel>{filter.label}</CheckboxCardLabel>
              </CheckboxCard>
            ))}
          </ak.CheckboxProvider>
        </CheckboxList>
      </CheckboxGroup>
      {/* The list keeps the height of all four rows, so the chips stay under
          the pointer when it gets shorter. */}
      <div className="h-60">
        {visibleHikes.length > 0 ? (
          <ul className="grid gap-4">
            {visibleHikes.map((hike) => (
              <li key={hike.name} className="flex h-12 items-center gap-3">
                <Frame
                  $lightnessPush
                  $rounded="lg"
                  $p="none"
                  render={<img {...getPhoto(hike.photo, 48)} alt="" />}
                  className="size-12 object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{hike.name}</p>
                  <p className="ak-ink-70 truncate text-sm">{hike.detail}</p>
                </div>
                <p className="ak-ink-70 text-sm">{hike.time}</p>
              </li>
            ))}
          </ul>
        ) : (
          <div className="grid h-full place-content-center justify-items-center gap-3">
            <p className="ak-ink-70">No hike has all of this.</p>
            <Button
              $lightnessPush
              onClick={() => {
                setSelected([]);
                // The button goes away, so the focus goes to the filters.
                firstFilterRef.current?.focus();
              }}
            >
              Clear filters
            </Button>
          </div>
        )}
      </div>
    </Frame>
  );
}
