import { Badge } from "@ariakit/ui/components/badge.ariakit.react";
import {
  ComboboxItem,
  ComboboxItemLabel,
  ComboboxItemSlot,
  ComboboxPopover,
  ComboboxProvider,
  ComboboxSelect,
  ComboboxSelectSizer,
} from "@ariakit/ui/components/combobox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  SlotFrame,
  SlotFrameContent,
  SlotFrameSlot,
  SlotFrameText,
} from "@ariakit/ui/components/slot-frame.ariakit.react";
import { IconArrowsSort, IconFilter2 } from "@tabler/icons-react";
import { useState } from "react";
import { getPhoto } from "../../photos.ts";

const difficulties = [
  { name: "Easy", layer: "success" },
  { name: "Moderate", layer: "warning" },
  { name: "Hard", layer: "danger" },
] as const;

interface Trail {
  name: string;
  difficulty: (typeof difficulties)[number]["name"];
  /** In kilometers. */
  length: number;
  /** In hours. */
  duration: number;
  /** The ID of a photo on Unsplash. */
  photo: string;
}

const trails: Trail[] = [
  {
    name: "Heron Lake Loop",
    difficulty: "Easy",
    length: 4.2,
    duration: 1,
    photo: "1501785888041-af3ef285b470",
  },
  {
    name: "North Ridge",
    difficulty: "Hard",
    length: 14.8,
    duration: 7,
    photo: "1464822759023-fed622ff2c3b",
  },
  {
    name: "Old Mill Woods",
    difficulty: "Easy",
    length: 6.5,
    duration: 2,
    photo: "1441974231531-c6227db76b6e",
  },
  {
    name: "Green Pass",
    difficulty: "Moderate",
    length: 9.1,
    duration: 3,
    photo: "1472214103451-9374bd1c798e",
  },
  {
    name: "Cloud Peak",
    difficulty: "Hard",
    length: 11.3,
    duration: 5,
    photo: "1506905925346-21bda4d32df4",
  },
];

const sorts: Record<string, (a: Trail, b: Trail) => number> = {
  "Shortest first": (a, b) => a.length - b.length,
  "Longest first": (a, b) => b.length - a.length,
  "Name, A to Z": (a, b) => a.name.localeCompare(b.name),
};

function getDifficultyText(selected: string[]) {
  if (selected.length > 1) return `${selected.length} difficulties`;
  return selected[0] ?? "Any difficulty";
}

function DifficultyBadge({ name }: { name: Trail["difficulty"] }) {
  const layer = difficulties.find((item) => item.name === name)?.layer;
  return <Badge $layer={layer}>{name}</Badge>;
}

export default function Example() {
  const [selected, setSelected] = useState<string[]>([]);
  const [sort, setSort] = useState("Shortest first");
  const results = trails
    // Without a difficulty, the list shows all of them.
    .filter((trail) => !selected.length || selected.includes(trail.difficulty))
    .sort(sorts[sort]);
  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={5}
      render={<section aria-label="Trails" />}
      className="grid w-xl max-w-full grid-cols-1 gap-5 shadow-lg"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-2">
          <p className="text-lg font-semibold">Trails</p>
          <p role="status" className="ak-ink-70 text-sm">
            {results.length} of {trails.length}
          </p>
        </div>
        {/* The selects are as wide as their text, and their popups open at the
            end. On a narrow card, they wrap but stay at the end, so an open
            popup doesn't move away when a choice makes its select shorter. */}
        <div className="ms-auto flex min-w-0 flex-wrap justify-end gap-2">
          <ComboboxProvider
            selectedValue={selected}
            setSelectedValue={setSelected}
            placement="bottom-end"
          >
            <ComboboxSelect
              aria-label="Difficulty"
              icon={<IconFilter2 aria-hidden />}
              displayValue={getDifficultyText(selected)}
            />
            <ComboboxPopover aria-label="Difficulty">
              {/* The longest text of the button, so the popup keeps its width
                  while people pick. */}
              <ComboboxSelectSizer icon={<IconFilter2 aria-hidden />}>
                Any difficulty
              </ComboboxSelectSizer>
              {difficulties.map(({ name }) => (
                <ComboboxItem key={name} value={name} checkmark="before">
                  <ComboboxItemLabel $grow>{name}</ComboboxItemLabel>
                  <ComboboxItemSlot
                    $kind="text"
                    $ink={60}
                    className="tabular-nums"
                  >
                    {trails.filter((item) => item.difficulty === name).length}
                  </ComboboxItemSlot>
                </ComboboxItem>
              ))}
            </ComboboxPopover>
          </ComboboxProvider>
          <ComboboxProvider
            selectedValue={sort}
            setSelectedValue={setSort}
            placement="bottom-end"
          >
            <ComboboxSelect
              aria-label="Sort by"
              icon={<IconArrowsSort aria-hidden />}
            />
            <ComboboxPopover aria-label="Sort by">
              {Object.keys(sorts).map((name) => (
                <ComboboxItem key={name} value={name} checkmark="before" />
              ))}
            </ComboboxPopover>
          </ComboboxProvider>
        </div>
      </div>
      {/* As tall as all the trails, so the card stays when a filter changes how
          many there are. */}
      <ul
        aria-label="Trails"
        className="grid min-h-[calc(10lh+4rem)] grid-cols-1 content-start gap-4"
      >
        {results.map((trail) => (
          <SlotFrame key={trail.name} $p="none" $gap="lg" render={<li />}>
            <SlotFrameSlot $kind="thumbnail" $rowSpan={2}>
              <img {...getPhoto(trail.photo, 64, 48)} alt="" />
            </SlotFrameSlot>
            <SlotFrameContent className="wrap-anywhere">
              <SlotFrameText>{trail.name}</SlotFrameText>
              <SlotFrameText $size="sm" $ink={70}>
                {trail.length} km · {trail.duration} h
              </SlotFrameText>
            </SlotFrameContent>
            <SlotFrameSlot $kind="box">
              <DifficultyBadge name={trail.difficulty} />
            </SlotFrameSlot>
          </SlotFrame>
        ))}
      </ul>
    </Frame>
  );
}
