import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@ariakit/ui/components/avatar.ariakit.react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  Skeleton,
  SkeletonCircle,
  SkeletonLine,
} from "@ariakit/ui/components/skeleton.ariakit.react";
import { useEffect, useState } from "react";
import { getPhoto } from "../../photos.ts";

interface Person {
  name: string;
  initials: string;
  role: string;
  photo?: string;
}

const people: Person[] = [
  {
    name: "Maya Chen",
    initials: "MC",
    role: "Design lead",
    photo: "1494790108377-be9c29b29330",
  },
  { name: "Tom Becker", initials: "TB", role: "Engineer" },
  {
    name: "Ines Laurent",
    initials: "IL",
    role: "Product manager",
    photo: "1438761681033-6461ffad8d80",
  },
];

const LATENCY = 1500;

export default function Example() {
  const [loading, setLoading] = useState(true);

  // Simulates a request.
  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => setLoading(false), LATENCY);
    return () => clearTimeout(timer);
  }, [loading]);

  return (
    <>
      {/* Outside the busy region, because screen readers can skip what changes
          in it. */}
      <p role="status" className="sr-only">
        {loading ? "Loading team" : "Team loaded"}
      </p>
      <section
        aria-label="Team"
        aria-busy={loading}
        className="grid w-64 max-w-full gap-5 text-sm"
      >
        <Skeleton loading={loading} className="grid gap-4">
          {people.map((person) => (
            <div key={person.name} className="flex items-center gap-3">
              {/* The placeholder has the size of the avatar, so nothing moves
                  when the data comes. */}
              <SkeletonCircle className="size-10 shrink-0">
                <Avatar $layer="brand" $size={10}>
                  {person.photo && (
                    <AvatarImage {...getPhoto(person.photo, 40)} />
                  )}
                  <AvatarFallback>{person.initials}</AvatarFallback>
                </Avatar>
              </SkeletonCircle>
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  <SkeletonLine className="w-28">{person.name}</SkeletonLine>
                </p>
                <p className="ak-ink-70">
                  <SkeletonLine className="w-20">{person.role}</SkeletonLine>
                </p>
              </div>
            </div>
          ))}
        </Skeleton>
        <Button
          $lightnessPush
          disabled={loading}
          // Keep the focus on the button while the list loads.
          accessibleWhenDisabled
          onClick={() => setLoading(true)}
          className="justify-self-start"
        >
          Reload
        </Button>
      </section>
    </>
  );
}
