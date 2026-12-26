import { FloatingFrame } from "@ariakit/ui/components/floating-frame.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Kbd } from "@ariakit/ui/components/kbd.ariakit.react";
import { Layer } from "@ariakit/ui/components/layer.ariakit.react";
import { Pattern } from "@ariakit/ui/components/pattern.ariakit.react";
import {
  Toolbar,
  ToolbarRadio,
  ToolbarRadioGroup,
  ToolbarSeparator,
  ToolbarSlot,
  ToolbarToggle,
} from "@ariakit/ui/components/toolbar.ariakit.react";
import {
  Tooltip,
  TooltipSlot,
} from "@ariakit/ui/components/tooltip.ariakit.react";
import { cx } from "clava";
import type { LucideIcon } from "lucide-react";
import {
  FrameIcon,
  HandIcon,
  MessageSquareIcon,
  MousePointer2Icon,
  PenToolIcon,
  SquareIcon,
  TypeIcon,
} from "lucide-react";
import type { KeyboardEvent } from "react";
import { useState } from "react";

interface Tool {
  value: string;
  label: string;
  icon: LucideIcon;
  shortcut: string;
  hint: string;
  cursor: string;
}

const tools: Tool[] = [
  {
    value: "move",
    label: "Move",
    icon: MousePointer2Icon,
    shortcut: "V",
    hint: "Click a shape to select it.",
    cursor: "cursor-default",
  },
  {
    value: "hand",
    label: "Hand",
    icon: HandIcon,
    shortcut: "H",
    hint: "Drag to pan the canvas.",
    cursor: "cursor-grab",
  },
  {
    value: "frame",
    label: "Frame",
    icon: FrameIcon,
    shortcut: "F",
    hint: "Drag to draw a frame.",
    cursor: "cursor-crosshair",
  },
  {
    value: "rectangle",
    label: "Rectangle",
    icon: SquareIcon,
    shortcut: "R",
    hint: "Drag to draw a rectangle.",
    cursor: "cursor-crosshair",
  },
  {
    value: "pen",
    label: "Pen",
    icon: PenToolIcon,
    shortcut: "P",
    hint: "Click to add points.",
    cursor: "cursor-crosshair",
  },
  {
    value: "text",
    label: "Text",
    icon: TypeIcon,
    shortcut: "T",
    hint: "Click to add text.",
    cursor: "cursor-text",
  },
];

const comments = [
  { id: "header", className: "start-[18%] top-[30%]" },
  { id: "chart", className: "end-[22%] top-[44%]" },
];

export default function Example() {
  const [toolValue, setToolValue] = useState<string | number | null>("move");
  const [showComments, setShowComments] = useState(false);
  const tool = tools.find((item) => item.value === toolValue) ?? tools[0];
  // The shortcuts work while the focus is in the canvas, so they don't take the
  // letter keys from the rest of the page.
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const match = tools.find(
      (item) => item.shortcut.toLowerCase() === event.key.toLowerCase(),
    );
    if (!match) return;
    event.preventDefault();
    setToolValue(match.value);
  };
  return (
    <Frame
      // A click on the canvas focuses it, so its shortcuts work. Keyboard users
      // reach them from the toolbar.
      tabIndex={-1}
      aria-label="Canvas"
      role="group"
      onKeyDown={onKeyDown}
      $border
      $rounded="2xl"
      $layer
      $darken={0.5}
      $p="none"
      className={cx(
        "relative h-72 w-[36rem] max-w-full overflow-clip outline-none",
        tool?.cursor,
      )}
    >
      <Pattern $kind="dots" className="absolute inset-0" />
      <p
        role="status"
        className="ak-ink-80 absolute inset-s-4 top-4 inset-e-4 text-sm"
      >
        <span className="font-medium">{tool?.label}</span>: {tool?.hint}
        {showComments && " Two comments show."}
      </p>
      {showComments &&
        comments.map((comment) => (
          <Layer
            key={comment.id}
            aria-hidden
            $layer="brand"
            className={cx(
              "absolute grid size-8 place-items-center rounded-full rounded-es-none shadow-md",
              comment.className,
            )}
          >
            <MessageSquareIcon className="size-4" />
          </Layer>
        ))}
      <FloatingFrame
        $p={1}
        $rounded="full"
        className="absolute inset-x-0 bottom-4 mx-auto w-fit max-w-[calc(100%-2rem)]"
      >
        <Toolbar aria-label="Tools">
          <ToolbarRadioGroup
            aria-label="Tool"
            value={toolValue}
            setValue={setToolValue}
          >
            {tools.map((item) => (
              <Tooltip
                key={item.value}
                text={item.label}
                endSlot={
                  <TooltipSlot $kind="text">
                    <Kbd>{item.shortcut}</Kbd>
                  </TooltipSlot>
                }
              >
                <ToolbarRadio
                  value={item.value}
                  aria-label={item.label}
                  aria-keyshortcuts={item.shortcut}
                  $selectedLayer="brand"
                >
                  <ToolbarSlot>
                    <item.icon />
                  </ToolbarSlot>
                </ToolbarRadio>
              </Tooltip>
            ))}
          </ToolbarRadioGroup>
          <ToolbarSeparator />
          <Tooltip text="Show comments">
            <ToolbarToggle
              aria-label="Show comments"
              pressed={showComments}
              setPressed={setShowComments}
              $selectedLayer="brand"
            >
              <ToolbarSlot>
                <MessageSquareIcon />
              </ToolbarSlot>
            </ToolbarToggle>
          </Tooltip>
        </Toolbar>
      </FloatingFrame>
    </Frame>
  );
}
