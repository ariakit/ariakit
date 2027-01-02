import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@ariakit/ui/components/avatar.ariakit.react";
import type { AvatarProps } from "@ariakit/ui/components/avatar.ariakit.react";
import {
  Button,
  ButtonLabel,
} from "@ariakit/ui/components/button.ariakit.react";
import {
  ComboboxField,
  ComboboxItem,
  ComboboxItemLabel,
  ComboboxItemSlot,
  ComboboxPopover,
  ComboboxProvider,
  ComboboxSelect,
  ComboboxSelectLabel,
} from "@ariakit/ui/components/combobox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { IconCheck, IconUser } from "@tabler/icons-react";
import { useState } from "react";
import { getPhoto } from "../../photos.ts";

interface Person {
  name: string;
  initials: string;
  hue: "magenta" | "orange" | "green" | "blue" | "cyan";
  /** The ID of a photo on Unsplash. */
  photo?: string;
}

const people: Person[] = [
  {
    name: "Lina Osei",
    initials: "LO",
    hue: "green",
    photo: "1531123897727-8f129e1688ce",
  },
  {
    name: "Sam Ortega",
    initials: "SO",
    hue: "orange",
    photo: "1506794778202-cad84cf45f1d",
  },
  { name: "Hana Kobayashi", initials: "HK", hue: "magenta" },
  {
    name: "Omar Reyes",
    initials: "OR",
    hue: "blue",
    photo: "1507003211169-0a1dd7228f2d",
  },
  { name: "Tom Becker", initials: "TB", hue: "cyan" },
  {
    name: "Ines Laurent",
    initials: "IL",
    hue: "magenta",
    photo: "1438761681033-6461ffad8d80",
  },
];

interface PersonAvatarProps extends AvatarProps {
  name?: string;
}

function PersonAvatar({ name, ...props }: PersonAvatarProps) {
  const person = people.find((person) => person.name === name);
  return (
    <Avatar $layer={person && "brand"} $hue={person?.hue} {...props}>
      {person?.photo && <AvatarImage {...getPhoto(person.photo, 24)} alt="" />}
      <AvatarFallback>
        {person?.initials ?? <IconUser aria-hidden />}
      </AvatarFallback>
    </Avatar>
  );
}

/** Names the people in a text that stays short, such as "Lina and 2 others". */
function getNamesText(names: string[]) {
  const [first = "", second = ""] = names.map((name) => name.split(" ")[0]);
  if (names.length < 2) return names[0];
  if (names.length === 2) return `${first} and ${second}`;
  return `${first} and ${names.length - 1} others`;
}

export default function Example() {
  const [selected, setSelected] = useState(["Lina Osei", "Omar Reyes"]);
  return (
    <div className="@container/share w-2xl max-w-full">
      <Frame
        $lighten
        $border
        $rounded="3xl"
        $p={4}
        render={
          <form
            aria-label="Share album"
            onSubmit={(event) => event.preventDefault()}
          />
        }
        className="grid gap-5 shadow-lg @lg/share:grid-cols-2"
      >
        <Frame
          $p="none"
          render={
            <img
              {...getPhoto("1454496522488-7a8e488e8606", 310, 250)}
              alt="Snow on a row of mountain tops"
            />
          }
          className="h-44 w-full object-cover @lg/share:h-full"
        />
        <div className="grid grid-cols-1 gap-5 @lg/share:py-2">
          <div className="grid gap-1">
            <p className="text-lg font-semibold">Weekend in the mountains</p>
            <p className="ak-ink-70 text-sm">48 photos, 3 videos</p>
          </div>
          <ComboboxProvider
            selectedValue={selected}
            setSelectedValue={setSelected}
          >
            <ComboboxField>
              <ComboboxSelectLabel>Who can see it</ComboboxSelectLabel>
              <ComboboxSelect
                icon={{
                  $kind: "box",
                  children: <PersonAvatar name={selected[0]} />,
                }}
                displayValue={getNamesText(selected)}
                placeholder="Only you"
              />
            </ComboboxField>
            <ComboboxPopover>
              {people.map(({ name }) => {
                const checked = selected.includes(name);
                return (
                  <ComboboxItem key={name} value={name}>
                    {/* Both have the size of the slot, and only one shows. */}
                    <ComboboxItemSlot $kind="box" $stack>
                      <PersonAvatar name={name} data-show={!checked} />
                      <Avatar $invert data-show={checked}>
                        {/* At this size, a thin stroke is hard to see. */}
                        <IconCheck aria-hidden stroke={3} />
                      </Avatar>
                    </ComboboxItemSlot>
                    <ComboboxItemLabel>{name}</ComboboxItemLabel>
                  </ComboboxItem>
                );
              })}
            </ComboboxPopover>
          </ComboboxProvider>
          <Button type="submit" $layer="brand" className="self-end">
            <ButtonLabel>Share album</ButtonLabel>
          </Button>
        </div>
      </Frame>
    </div>
  );
}
