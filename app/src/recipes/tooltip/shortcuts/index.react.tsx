import * as ak from "@ariakit/react";
import { ButtonGroup } from "@ariakit/ui/components/button-group.ariakit.react";
import {
  Button,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Kbd } from "@ariakit/ui/components/kbd.ariakit.react";
import {
  Tooltip,
  TooltipSlot,
} from "@ariakit/ui/components/tooltip.ariakit.react";
import type { TablerIcon } from "@tabler/icons-react";
import {
  IconBold,
  IconCode,
  IconItalic,
  IconUnderline,
} from "@tabler/icons-react";
import { useApplePlatform } from "./platform.react.ts";

interface Tool {
  label: string;
  key: string;
  icon: TablerIcon;
}

const tools: Tool[] = [
  { label: "Bold", key: "B", icon: IconBold },
  { label: "Italic", key: "I", icon: IconItalic },
  { label: "Underline", key: "U", icon: IconUnderline },
  { label: "Code", key: "E", icon: IconCode },
];

export default function Example() {
  const apple = useApplePlatform();
  return (
    <ak.Toolbar
      aria-label="Text formatting"
      render={<ButtonGroup $lighten $border />}
    >
      {tools.map((tool) => (
        <Tooltip
          key={tool.key}
          text={tool.label}
          endSlot={
            <TooltipSlot $kind="text">
              <Kbd>
                {apple ? "⌘" : "Ctrl+"}
                {tool.key}
              </Kbd>
            </TooltipSlot>
          }
        >
          {/* The editor of an app handles the shortcuts, and
              aria-keyshortcuts announces them to screen readers. */}
          <ak.ToolbarItem
            render={
              <Button
                aria-label={tool.label}
                aria-keyshortcuts={`${apple ? "Meta" : "Control"}+${tool.key}`}
              />
            }
          >
            <ButtonSlot>
              <tool.icon aria-hidden />
            </ButtonSlot>
          </ak.ToolbarItem>
        </Tooltip>
      ))}
    </ak.Toolbar>
  );
}
