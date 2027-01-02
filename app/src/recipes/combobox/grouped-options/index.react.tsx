import {
  ComboboxEmpty,
  ComboboxField,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemContent,
  ComboboxItemDescription,
  ComboboxItemLabel,
  ComboboxItemSlot,
  ComboboxLabel,
  ComboboxList,
  ComboboxPopover,
  ComboboxProvider,
} from "@ariakit/ui/components/combobox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { IconUsers } from "@tabler/icons-react";
import { matchSorter } from "match-sorter";
import { useDeferredValue, useMemo, useState } from "react";

interface Room {
  name: string;
  floor: number;
  seats: number;
  equipment: string;
  /** When the current meeting in the room ends. */
  busyUntil?: string;
}

const rooms: Room[] = [
  { name: "Lagoon", floor: 2, seats: 8, equipment: "Screen, whiteboard" },
  { name: "Meadow", floor: 2, seats: 10, equipment: "Screen" },
  { name: "Orchard", floor: 3, seats: 6, equipment: "Whiteboard" },
  { name: "Summit", floor: 4, seats: 14, equipment: "Screen, video call" },
  { name: "Dune", floor: 3, seats: 4, equipment: "Screen" },
  { name: "Fjord", floor: 4, seats: 2, equipment: "Video call" },
  {
    name: "Canyon",
    floor: 2,
    seats: 12,
    equipment: "Screen",
    busyUntil: "2:30 PM",
  },
  {
    name: "Glacier",
    floor: 4,
    seats: 8,
    equipment: "Whiteboard",
    busyUntil: "4:00 PM",
  },
];

/** How many people are coming. */
const PEOPLE = 6;

// In this order, the rooms that people can book come first.
const groupLabels = [
  `Free for ${PEOPLE} people`,
  "Too small",
  "Busy at 2:00 PM",
] as const;

function getGroupLabel(room: Room): (typeof groupLabels)[number] {
  if (room.busyUntil) return "Busy at 2:00 PM";
  if (room.seats < PEOPLE) return "Too small";
  return `Free for ${PEOPLE} people`;
}

/** Finds the rooms that match a text, in their groups. */
function searchRooms(text: string) {
  const matches = matchSorter(rooms, text, {
    keys: ["name", "equipment", (room) => `Floor ${room.floor}`],
    // Rooms that match equally well keep the order of the list.
    baseSort: (a, b) => a.index - b.index,
  });
  const groups = groupLabels.map((label) => ({
    label,
    rooms: matches.filter((room) => getGroupLabel(room) === label),
  }));
  return groups.filter((group) => group.rooms.length > 0);
}

export default function Example() {
  const [value, setValue] = useState("");
  const deferredValue = useDeferredValue(value);
  const groups = useMemo(() => searchRooms(deferredValue), [deferredValue]);
  const empty = groups.length === 0;
  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={5}
      render={<section aria-label="Design review" />}
      className="grid w-96 max-w-full gap-5 shadow-lg"
    >
      <div className="grid gap-1">
        <p className="text-lg font-semibold">Design review</p>
        <p className="ak-ink-70 text-sm">
          Thursday, 2:00 PM to 3:00 PM · {PEOPLE} people
        </p>
      </div>
      <ComboboxProvider inputValue={value} setInputValue={setValue}>
        <ComboboxField>
          <ComboboxLabel>Room</ComboboxLabel>
          <ComboboxInput autoSelect placeholder="Name, floor, or equipment" />
        </ComboboxField>
        <ComboboxPopover aria-label="Rooms">
          <ComboboxList aria-label="Rooms">
            {groups.map(({ label, rooms }) => (
              <ComboboxGroup key={label} label={label}>
                {rooms.map((room) => (
                  <ComboboxItem
                    key={room.name}
                    value={room.name}
                    // The arrow keys still reach a busy room, so everybody can
                    // read when it's free again.
                    disabled={!!room.busyUntil}
                    accessibleWhenDisabled
                  >
                    <ComboboxItemContent>
                      <ComboboxItemLabel>{room.name}</ComboboxItemLabel>
                      <ComboboxItemDescription>
                        {room.busyUntil
                          ? `Free at ${room.busyUntil}`
                          : `Floor ${room.floor} · ${room.equipment}`}
                      </ComboboxItemDescription>
                    </ComboboxItemContent>
                    <ComboboxItemSlot $kind="text" $ink={60}>
                      <span aria-hidden>{room.seats}</span>
                      <span className="sr-only">{room.seats} seats</span>
                    </ComboboxItemSlot>
                    <ComboboxItemSlot aria-hidden $ink={60}>
                      <IconUsers />
                    </ComboboxItemSlot>
                  </ComboboxItem>
                ))}
              </ComboboxGroup>
            ))}
          </ComboboxList>
          {empty && <ComboboxEmpty aria-hidden>No rooms found</ComboboxEmpty>}
        </ComboboxPopover>
      </ComboboxProvider>
      <div role="status" className="sr-only">
        {empty && "No rooms found"}
      </div>
    </Frame>
  );
}
