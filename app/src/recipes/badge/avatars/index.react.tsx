import { Avatar } from "@ariakit/ui/components/avatar.ariakit.react";
import {
  Badge,
  BadgeLabel,
  BadgeSlot,
} from "@ariakit/ui/components/badge.ariakit.react";

export default function Example() {
  return (
    <div className="flex flex-col items-center gap-2">
      <span className="ak-ink-70 text-sm">Reviewed by</span>
      <div className="flex flex-wrap justify-center gap-2">
        <Badge $size="sm">
          <BadgeSlot $kind="box">
            <Avatar $layer="brand" $hue="magenta">
              NK
            </Avatar>
          </BadgeSlot>
          <BadgeLabel>Nora Kim</BadgeLabel>
        </Badge>
        <Badge $size="sm">
          <BadgeSlot $kind="box">
            <Avatar $layer="brand" $hue="cyan">
              IR
            </Avatar>
          </BadgeSlot>
          <BadgeLabel>Ivan Ruiz</BadgeLabel>
        </Badge>
      </div>
    </div>
  );
}
