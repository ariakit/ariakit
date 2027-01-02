import {
  Badge,
  BadgeLabel,
  BadgeSlot,
} from "@ariakit/ui/components/badge.ariakit.react";
import { IconBike, IconFootsteps, IconTent } from "@tabler/icons-react";

export default function Example() {
  return (
    <div className="flex flex-wrap justify-center gap-2">
      <Badge $layer="brand" $hue="green" $rounded="md">
        <BadgeSlot aria-hidden>
          <IconFootsteps />
        </BadgeSlot>
        <BadgeLabel>Hiking</BadgeLabel>
      </Badge>
      <Badge $layer="brand" $hue="blue" $rounded="md">
        <BadgeSlot aria-hidden>
          <IconBike />
        </BadgeSlot>
        <BadgeLabel>Cycling</BadgeLabel>
      </Badge>
      <Badge $layer="brand" $hue="orange" $rounded="md">
        <BadgeSlot aria-hidden>
          <IconTent />
        </BadgeSlot>
        <BadgeLabel>Camping</BadgeLabel>
      </Badge>
    </div>
  );
}
