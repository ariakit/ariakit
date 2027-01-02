import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  AvatarSlot,
} from "@ariakit/ui/components/avatar.ariakit.react";
import { IconCheck, IconClock, IconMinus, IconX } from "@tabler/icons-react";
import { getPhoto } from "../../photos.ts";

type Status = "available" | "away" | "busy" | "offline";

interface Person {
  name: string;
  initials: string;
  photo: string;
  status: Status;
  detail: string;
}

const people: Person[] = [
  {
    name: "Maya Chen",
    initials: "MC",
    photo: "1494790108377-be9c29b29330",
    status: "available",
    detail: "Available",
  },
  {
    name: "Sam Ortega",
    initials: "SO",
    photo: "1506794778202-cad84cf45f1d",
    status: "away",
    detail: "Away for 10 minutes",
  },
  {
    name: "Lina Osei",
    initials: "LO",
    photo: "1531123897727-8f129e1688ce",
    status: "busy",
    detail: "Busy until 3 PM",
  },
  {
    name: "Omar Reyes",
    initials: "OR",
    photo: "1507003211169-0a1dd7228f2d",
    status: "offline",
    detail: "Offline",
  },
];

// Each status has its own icon, so nobody has to tell them apart by color.
function StatusSlot({ status }: { status: Status }) {
  if (status === "available") {
    return (
      <AvatarSlot $layer="success">
        <IconCheck aria-hidden stroke={4} />
      </AvatarSlot>
    );
  }
  if (status === "away") {
    return (
      <AvatarSlot $layer="warning">
        <IconClock aria-hidden stroke={4} />
      </AvatarSlot>
    );
  }
  if (status === "busy") {
    return (
      <AvatarSlot $layer="danger">
        <IconMinus aria-hidden stroke={4} />
      </AvatarSlot>
    );
  }
  return (
    <AvatarSlot $layer="canvas" $contrast={40}>
      <IconX aria-hidden stroke={4} />
    </AvatarSlot>
  );
}

export default function Example() {
  const available = people.filter((person) => person.status === "available");
  return (
    <div className="grid w-64 max-w-full gap-6 text-sm">
      <ul aria-label="Team" className="grid gap-4">
        {people.map((person) => (
          <li key={person.name} className="flex items-center gap-3">
            {/* The text says the status, so the avatar stays decorative. */}
            <Avatar $layer="brand" $size={11}>
              <AvatarImage {...getPhoto(person.photo, 40)} />
              <AvatarFallback>{person.initials}</AvatarFallback>
              <StatusSlot status={person.status} />
            </Avatar>
            <div className="min-w-0">
              <p className="truncate font-medium">{person.name}</p>
              <p className="ak-ink-70 truncate">{person.detail}</p>
            </div>
          </li>
        ))}
      </ul>
      {available.map((person) => (
        <p key={person.name}>
          {/* An icon is too small to read on an avatar under 28 pixels. Use a
              dot there, and say the status in the text. */}
          <Avatar $layer="brand" $size="1lh">
            <AvatarImage {...getPhoto(person.photo, 20)} />
            <AvatarFallback>{person.initials}</AvatarFallback>
            <AvatarSlot $layer="success" />
          </Avatar>{" "}
          <span className="font-medium">{person.name}</span> is available
        </p>
      ))}
    </div>
  );
}
