import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  AvatarSlot,
} from "@ariakit/ui/components/avatar.ariakit.react";
import { IconTriangleFilled } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { getPhoto } from "../../photos.ts";

interface Person {
  name: string;
  initials: string;
  photo: string;
  company: string;
}

const people: Person[] = [
  {
    name: "Maya Chen",
    initials: "MC",
    photo: "1494790108377-be9c29b29330",
    company: "Acme",
  },
  {
    name: "Sam Ortega",
    initials: "SO",
    photo: "1506794778202-cad84cf45f1d",
    company: "Northwind",
  },
];

const logos: Record<string, ReactNode> = {
  Acme: (
    <AvatarSlot $layer="brand" $rounded="sm">
      <IconTriangleFilled aria-hidden />
    </AvatarSlot>
  ),
  Northwind: (
    <AvatarSlot $kind="text" $layer="brand" $hue="orange" $rounded="sm">
      N
    </AvatarSlot>
  ),
};

export default function Example() {
  return (
    <ul aria-label="Contacts" className="grid w-64 max-w-full gap-4 text-sm">
      {people.map((person) => (
        <li key={person.name} className="flex items-center gap-3">
          <Avatar $layer="brand" $size={13}>
            <AvatarImage {...getPhoto(person.photo, 48)} />
            <AvatarFallback>{person.initials}</AvatarFallback>
            {logos[person.company]}
          </Avatar>
          <div className="min-w-0">
            <p className="truncate font-medium">{person.name}</p>
            <p className="ak-ink-70 truncate">Works at {person.company}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
