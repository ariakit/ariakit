import {
  Badge,
  BadgeLabel,
  BadgeSlot,
} from "@ariakit/ui/components/badge.ariakit.react";
import { Bike, Footprints, Tent } from "lucide-react";

export default function Example() {
  return (
    <div className="flex flex-wrap justify-center gap-2">
      <Badge $layer="brand" $hue="green" $rounded="md">
        <BadgeSlot aria-hidden>
          <Footprints />
        </BadgeSlot>
        <BadgeLabel>Hiking</BadgeLabel>
      </Badge>
      <Badge $layer="brand" $hue="blue" $rounded="md">
        <BadgeSlot aria-hidden>
          <Bike />
        </BadgeSlot>
        <BadgeLabel>Cycling</BadgeLabel>
      </Badge>
      <Badge $layer="brand" $hue="orange" $rounded="md">
        <BadgeSlot aria-hidden>
          <Tent />
        </BadgeSlot>
        <BadgeLabel>Camping</BadgeLabel>
      </Badge>
    </div>
  );
}
