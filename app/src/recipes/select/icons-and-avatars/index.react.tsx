import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@ariakit/ui/components/avatar.ariakit.react";
import {
  ComboboxItem,
  ComboboxItemContent,
  ComboboxItemDescription,
  ComboboxItemLabel,
  ComboboxItemSlot,
  ComboboxPopover,
  ComboboxProvider,
  ComboboxSelect,
} from "@ariakit/ui/components/combobox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  IconCircle,
  IconCircleCheck,
  IconCircleDashed,
  IconCircleDot,
  IconUser,
} from "@tabler/icons-react";
import { useState } from "react";
import { getPhoto } from "../../photos.ts";

const statuses = [
  {
    name: "Backlog",
    icon: <IconCircleDashed aria-hidden className="ak-ink-60" />,
  },
  { name: "To do", icon: <IconCircle aria-hidden /> },
  {
    name: "In progress",
    icon: <IconCircleDot aria-hidden className="ak-text ak-text-warning" />,
  },
  {
    name: "Done",
    icon: <IconCircleCheck aria-hidden className="ak-text ak-text-success" />,
  },
];

interface Person {
  name: string;
  /** Helps to choose, and only shows in the list. */
  note: string;
  initials?: string;
  hue?: "magenta" | "orange" | "green" | "blue";
  /** The ID of a photo on Unsplash. */
  photo?: string;
}

const people: Person[] = [
  { name: "Nobody", note: "Anyone can take it" },
  {
    name: "Lina Osei",
    note: "2 open tasks",
    initials: "LO",
    hue: "green",
    photo: "1531123897727-8f129e1688ce",
  },
  {
    name: "Sam Ortega",
    note: "5 open tasks",
    initials: "SO",
    hue: "orange",
    photo: "1506794778202-cad84cf45f1d",
  },
  {
    name: "Hana Kobayashi",
    note: "No open tasks",
    initials: "HK",
    hue: "magenta",
  },
  {
    name: "Omar Reyes",
    note: "Away until Monday",
    initials: "OR",
    hue: "blue",
    photo: "1507003211169-0a1dd7228f2d",
  },
];

function PersonAvatar({ name }: { name: string }) {
  const person = people.find((person) => person.name === name);
  return (
    <Avatar aria-hidden $layer={person?.hue && "brand"} $hue={person?.hue}>
      {person?.photo && <AvatarImage {...getPhoto(person.photo, 32)} alt="" />}
      <AvatarFallback>{person?.initials ?? <IconUser />}</AvatarFallback>
    </Avatar>
  );
}

export default function Example() {
  const [status, setStatus] = useState("In progress");
  const [assignee, setAssignee] = useState("Lina Osei");
  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={5}
      render={<section aria-label="Task" />}
      className="grid w-[26rem] max-w-full grid-cols-1 gap-5 shadow-lg"
    >
      <div className="grid gap-1">
        <p className="text-lg font-semibold">Photograph the new menu</p>
        <p className="ak-ink-70 text-sm">
          Six dishes on the blue plates, in daylight. Bring the small tripod.
        </p>
      </div>
      {/* The selects share the row and not their own text, so a longer value
          moves nothing. */}
      <div className="flex flex-wrap gap-2">
        <ComboboxProvider selectedValue={status} setSelectedValue={setStatus}>
          <ComboboxSelect
            aria-label="Status"
            icon={statuses.find(({ name }) => name === status)?.icon}
            $border
            className="min-w-0 grow basis-38"
          />
          <ComboboxPopover aria-label="Status">
            {statuses.map(({ name, icon }) => (
              <ComboboxItem
                key={name}
                value={name}
                icon={icon}
                checkmark="after"
              />
            ))}
          </ComboboxPopover>
        </ComboboxProvider>
        <ComboboxProvider
          selectedValue={assignee}
          setSelectedValue={setAssignee}
          placement="bottom-end"
        >
          <ComboboxSelect
            aria-label="Assignee"
            icon={{ $kind: "box", children: <PersonAvatar name={assignee} /> }}
            $border
            className="min-w-0 grow basis-48"
          />
          <ComboboxPopover aria-label="Assignee" className="w-60">
            {people.map(({ name, note }) => (
              <ComboboxItem key={name} value={name} checkmark="after">
                <ComboboxItemSlot $kind="box" $size="md" $rowSpan={2}>
                  <PersonAvatar name={name} />
                </ComboboxItemSlot>
                <ComboboxItemContent>
                  <ComboboxItemLabel>{name}</ComboboxItemLabel>
                  <ComboboxItemDescription>{note}</ComboboxItemDescription>
                </ComboboxItemContent>
              </ComboboxItem>
            ))}
          </ComboboxPopover>
        </ComboboxProvider>
      </div>
    </Frame>
  );
}
