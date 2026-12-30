import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarImage,
} from "@ariakit/ui/components/avatar.ariakit.react";
import { getPhoto } from "../../photos.ts";

interface Person {
  name: string;
  hue: "magenta" | "blue" | "green" | "orange" | "cyan";
  photo?: string;
}

const people: Person[] = [
  { name: "Maya Chen", hue: "blue", photo: "1494790108377-be9c29b29330" },
  { name: "Hana Kobayashi", hue: "magenta" },
  { name: "Sam Ortega", hue: "orange", photo: "1506794778202-cad84cf45f1d" },
  { name: "Ines Laurent", hue: "green", photo: "1438761681033-6461ffad8d80" },
  { name: "Lucia Moreno", hue: "cyan" },
  { name: "Dan Okafor", hue: "blue" },
  { name: "Mei Tanaka", hue: "green" },
];

const MAX_AVATARS = 4;

function getInitials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("");
}

export default function Example() {
  const shown = people.slice(0, MAX_AVATARS);
  const rest = people.length - shown.length;
  return (
    // No names follow the avatars, so the group and each avatar have a label.
    <AvatarGroup aria-label="Project members" $size={10}>
      {shown.map((person) => (
        <Avatar
          key={person.name}
          aria-label={person.name}
          $layer="brand"
          $hue={person.hue}
        >
          {person.photo && <AvatarImage {...getPhoto(person.photo, 40)} />}
          <AvatarFallback>{getInitials(person.name)}</AvatarFallback>
        </Avatar>
      ))}
      {rest > 0 && <Avatar aria-label={`${rest} more members`}>+{rest}</Avatar>}
    </AvatarGroup>
  );
}
