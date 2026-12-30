import * as ak from "@ariakit/react";
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarImage,
} from "@ariakit/ui/components/avatar.ariakit.react";
import {
  TooltipAnchor,
  TooltipPopover,
  TooltipProvider,
} from "@ariakit/ui/components/tooltip.ariakit.react";
import { getPhoto } from "../../photos.ts";

interface Person {
  name: string;
  hue: "orange" | "green" | "cyan" | "blue" | "magenta";
  photo: string;
}

const people: Person[] = [
  {
    name: "Hana Kobayashi",
    hue: "magenta",
    photo: "1531746020798-e6953c6e8e04",
  },
  {
    name: "Tom Becker",
    hue: "blue",
    photo: "1500648767791-00dcc994a43e",
  },
  {
    name: "Rosa Delgado",
    hue: "green",
    photo: "1580489944761-15a19d654956",
  },
  {
    name: "Owen Walsh",
    hue: "orange",
    photo: "1472099645785-5658abf4ff4e",
  },
];

const MORE_COUNT = 3;

function getInitials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("");
}

function getHref(name: string) {
  return `#${name.toLowerCase().replaceAll(" ", "-")}`;
}

interface AvatarLinkProps {
  href: string;
  label: string;
  children: string;
  hue?: Person["hue"];
  photo?: string;
}

function AvatarLink({ href, label, children, hue, photo }: AvatarLinkProps) {
  return (
    <TooltipAnchor
      render={
        // The avatar is a link, so the label names the link.
        <Avatar
          render={<a href={href} />}
          aria-label={label}
          $layer={hue ? "brand" : undefined}
          $hue={hue}
          $focus
          $focusOffset={2}
        />
      }
    >
      {photo && <AvatarImage {...getPhoto(photo, 36)} />}
      <AvatarFallback aria-hidden>{children}</AvatarFallback>
    </TooltipAnchor>
  );
}

/**
 * Slides between avatars and shows the active avatar's `aria-label`.
 */
function SharedTooltip() {
  const store = ak.useTooltipContext();
  const anchor = ak.useStoreState(store, "anchorElement");
  return (
    <TooltipPopover $slide>{anchor?.getAttribute("aria-label")}</TooltipPopover>
  );
}

export default function Example() {
  return (
    <TooltipProvider>
      <AvatarGroup aria-label="Project members" $size={9}>
        {people.map((person) => (
          <AvatarLink
            key={person.name}
            href={getHref(person.name)}
            label={person.name}
            hue={person.hue}
            photo={person.photo}
          >
            {getInitials(person.name)}
          </AvatarLink>
        ))}
        <AvatarLink href="#members" label={`${MORE_COUNT} more members`}>
          {`+${MORE_COUNT}`}
        </AvatarLink>
      </AvatarGroup>
      <SharedTooltip />
    </TooltipProvider>
  );
}
