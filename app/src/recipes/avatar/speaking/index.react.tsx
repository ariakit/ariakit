import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  AvatarSlot,
} from "@ariakit/ui/components/avatar.ariakit.react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { IconMicrophoneOff, IconWaveform } from "@tabler/icons-react";
import { useState } from "react";
import { getPhoto } from "../../photos.ts";

interface Person {
  name: string;
  initials: string;
  photo: string;
  state?: "speaking" | "muted";
}

const others: Person[] = [
  {
    name: "Sam",
    initials: "SO",
    photo: "1506794778202-cad84cf45f1d",
  },
  {
    name: "Omar",
    initials: "OR",
    photo: "1507003211169-0a1dd7228f2d",
    state: "speaking",
  },
];

export default function Example() {
  const [muted, setMuted] = useState(true);
  const people: Person[] = [
    ...others,
    {
      name: "You",
      initials: "LO",
      photo: "1531123897727-8f129e1688ce",
      state: muted ? "muted" : undefined,
    },
  ];
  return (
    <div className="grid justify-items-center gap-6 text-sm">
      <ul aria-label="People in the call" className="flex gap-6">
        {people.map((person) => (
          <li key={person.name} className="grid justify-items-center gap-3">
            {/* The ring is outside of the avatar, so the photo keeps its size
                when someone starts to speak. */}
            <Avatar
              $layer="brand"
              $hue="green"
              $size={18}
              $ring={person.state === "speaking"}
              className={
                person.state === "speaking"
                  ? "motion-safe:before:animate-pulse"
                  : undefined
              }
            >
              <AvatarImage {...getPhoto(person.photo, 64)} />
              <AvatarFallback>{person.initials}</AvatarFallback>
              {person.state === "speaking" && (
                <AvatarSlot $layer="success" $floating="bottom">
                  <IconWaveform aria-hidden stroke={3} />
                </AvatarSlot>
              )}
              {person.state === "muted" && (
                <AvatarSlot $layer="canvas" $contrast={40} $floating="bottom">
                  <IconMicrophoneOff aria-hidden stroke={3} />
                </AvatarSlot>
              )}
            </Avatar>
            <span>
              {person.name}{" "}
              {person.state && (
                <span className="sr-only">({person.state})</span>
              )}
            </span>
          </li>
        ))}
      </ul>
      <Button $lightnessPush onClick={() => setMuted(!muted)}>
        {muted ? "Unmute" : "Mute"}
      </Button>
    </div>
  );
}
