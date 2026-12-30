import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@ariakit/ui/components/avatar.ariakit.react";
import { getPhoto } from "../../photos.ts";

interface Person {
  name: string;
  /** What the avatar shows, as a caption under it. */
  state: string;
  photo?: { src: string; srcSet?: string };
}

const people: Person[] = [
  {
    name: "Maya Chen",
    state: "Photo",
    photo: getPhoto("1494790108377-be9c29b29330", 56),
  },
  // This source is not an image, so the photo fails to load.
  {
    name: "Tom Becker",
    state: "Failed photo",
    photo: { src: "data:image/png,0" },
  },
  { name: "Rosa Delgado", state: "No photo" },
];

function getInitials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("");
}

export default function Example() {
  return (
    <ul aria-label="Photos" className="flex gap-6 text-sm">
      {people.map((person) => (
        <li key={person.name} className="grid justify-items-center gap-2">
          {/* Label the standalone avatar and keep the photo decorative. Show
              the fallback until a photo loads successfully. */}
          <Avatar aria-label={person.name} $layer="brand" $size={14}>
            {person.photo && <AvatarImage {...person.photo} />}
            <AvatarFallback>{getInitials(person.name)}</AvatarFallback>
          </Avatar>
          <span className="ak-ink-70">{person.state}</span>
        </li>
      ))}
    </ul>
  );
}
