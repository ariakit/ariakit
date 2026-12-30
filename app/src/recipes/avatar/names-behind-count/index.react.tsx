import * as ak from "@ariakit/react";
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarImage,
} from "@ariakit/ui/components/avatar.ariakit.react";
import {
  Popover,
  PopoverHeading,
  PopoverProvider,
} from "@ariakit/ui/components/popover.ariakit.react";
import { getPhoto } from "../../photos.ts";

interface Person {
  name: string;
  initials: string;
  hue: "magenta" | "blue" | "green" | "orange" | "cyan";
  photo?: string;
}

const people: Person[] = [
  {
    name: "Sam Ortega",
    initials: "SO",
    hue: "orange",
    photo: "1506794778202-cad84cf45f1d",
  },
  {
    name: "Lina Osei",
    initials: "LO",
    hue: "green",
    photo: "1531123897727-8f129e1688ce",
  },
  {
    name: "Omar Reyes",
    initials: "OR",
    hue: "blue",
    photo: "1507003211169-0a1dd7228f2d",
  },
  { name: "Hana Kobayashi", initials: "HK", hue: "magenta" },
  { name: "Tom Becker", initials: "TB", hue: "blue" },
  { name: "Rosa Delgado", initials: "RD", hue: "green" },
];

const MAX_AVATARS = 3;

export default function Example() {
  const shown = people.slice(0, MAX_AVATARS);
  const rest = people.slice(MAX_AVATARS);
  return (
    <PopoverProvider placement="bottom-end">
      <AvatarGroup aria-label="Project members" $size={10}>
        {shown.map((person) => (
          <Avatar
            key={person.name}
            aria-label={person.name}
            $layer="brand"
            $hue={person.hue}
          >
            {person.photo && <AvatarImage {...getPhoto(person.photo, 40)} />}
            <AvatarFallback>{person.initials}</AvatarFallback>
          </Avatar>
        ))}
        {/* The avatar styles the button, so the disclosure has none. */}
        <Avatar
          render={<ak.PopoverDisclosure />}
          aria-label={`Show ${rest.length} more members`}
          $focus
          $focusOffset={2}
        >
          +{rest.length}
        </Avatar>
      </AvatarGroup>
      <Popover className="grid w-52 gap-3 text-sm" $p={3}>
        <PopoverHeading className="font-medium">More members</PopoverHeading>
        <ul className="grid gap-2">
          {rest.map((person) => (
            <li key={person.name} className="flex items-center gap-2">
              <Avatar $layer="brand" $hue={person.hue} $size={7}>
                {person.initials}
              </Avatar>
              <span>{person.name}</span>
            </li>
          ))}
        </ul>
      </Popover>
    </PopoverProvider>
  );
}
