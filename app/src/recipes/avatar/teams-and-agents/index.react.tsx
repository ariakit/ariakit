import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@ariakit/ui/components/avatar.ariakit.react";
import { Badge, BadgeLabel } from "@ariakit/ui/components/badge.ariakit.react";
import { IconRobot } from "@tabler/icons-react";
import { getPhoto } from "../../photos.ts";

export default function Example() {
  return (
    <ul
      aria-label="People with access"
      className="grid w-72 max-w-full gap-4 text-sm"
    >
      <li className="flex items-center gap-3">
        <Avatar $layer="brand">
          <AvatarImage {...getPhoto("1438761681033-6461ffad8d80", 40)} />
          <AvatarFallback>IL</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">Ines Laurent</p>
          <p className="ak-ink-70 truncate">Owner</p>
        </div>
      </li>
      <li className="flex items-center gap-3">
        {/* People are round. Everything else is a rounded square. */}
        <Avatar $layer="brand" $hue="orange" $rounded="lg">
          DS
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">Design system</p>
          <p className="ak-ink-70 truncate">Team of 8</p>
        </div>
      </li>
      <li className="flex items-center gap-3">
        <Avatar $layer="brand" $hue="magenta" $rounded="lg">
          <IconRobot aria-hidden />
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">Release helper</p>
          <p className="ak-ink-70 truncate">Added by Ines</p>
        </div>
        <Badge>
          <BadgeLabel>Agent</BadgeLabel>
        </Badge>
      </li>
    </ul>
  );
}
