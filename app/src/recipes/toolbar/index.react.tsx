import * as ak from "@ariakit/react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Layer } from "@ariakit/ui/components/layer.ariakit.react";
import { OptionLabel } from "@ariakit/ui/components/option.ariakit.react";
import { Separator } from "@ariakit/ui/components/separator.ariakit.react";
import {
  Toolbar,
  ToolbarGroup,
  ToolbarItem,
  ToolbarLabel,
  ToolbarRadio,
  ToolbarRadioGroup,
  ToolbarSeparator,
  ToolbarSlot,
  ToolbarToggle,
} from "@ariakit/ui/components/toolbar.ariakit.react";
import { Tooltip } from "@ariakit/ui/components/tooltip.ariakit.react";
import { option } from "@ariakit/ui/styles/option";
import { popover } from "@ariakit/ui/styles/popover";
import { cx } from "clava";
import type { LucideIcon } from "lucide-react";
import {
  AlignCenterIcon,
  AlignJustifyIcon,
  AlignLeftIcon,
  AlignRightIcon,
  BoldIcon,
  CheckIcon,
  ChevronDownIcon,
  ItalicIcon,
  LinkIcon,
  Redo2Icon,
  StrikethroughIcon,
  UnderlineIcon,
  Undo2Icon,
} from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";

interface Mark {
  value: string;
  label: string;
  icon: LucideIcon;
  className: string;
}

const marks: Mark[] = [
  { value: "bold", label: "Bold", icon: BoldIcon, className: "font-bold" },
  { value: "italic", label: "Italic", icon: ItalicIcon, className: "italic" },
  {
    value: "underline",
    label: "Underline",
    icon: UnderlineIcon,
    className: "underline",
  },
  {
    value: "strikethrough",
    label: "Strikethrough",
    icon: StrikethroughIcon,
    className: "line-through",
  },
];

const alignments = [
  { value: "start", label: "Align left", icon: AlignLeftIcon },
  { value: "center", label: "Align center", icon: AlignCenterIcon },
  { value: "end", label: "Align right", icon: AlignRightIcon },
  { value: "justify", label: "Justify", icon: AlignJustifyIcon },
];

const alignClasses: Record<string, string> = {
  start: "text-start",
  center: "text-center",
  end: "text-end",
  justify: "text-justify",
};

const blockTypes: Record<string, string> = {
  Paragraph: "text-sm",
  Heading: "text-lg font-semibold",
  Quote: "border-s-2 border-current/30 ps-3 text-sm italic",
};

export default function Example() {
  const [active, setActive] = useState(["bold"]);
  const [align, setAlign] = useState<string | number | null>("start");
  const [blockType, setBlockType] = useState("Paragraph");
  const toggleMark = (value: string, pressed: boolean) => {
    setActive((current) =>
      pressed ? [...current, value] : current.filter((mark) => mark !== value),
    );
  };
  // Each mark wraps the text in its own element, as in rich text. The underline
  // and line-through classes set the same property, so one element can't show
  // both.
  const markedText = marks
    .filter((mark) => active.includes(mark.value))
    .reduce<ReactNode>(
      (text, mark) => <span className={mark.className}>{text}</span>,
      "Launch notes.",
    );
  return (
    <Frame
      $border
      $rounded="xl"
      $p="none"
      className="w-[42rem] max-w-full overflow-clip"
    >
      <Toolbar
        aria-label="Formatting"
        $size="sm"
        $layout="wrap"
        $p={1.5}
        className="w-full"
      >
        <Tooltip text="Undo">
          <ToolbarItem aria-label="Undo">
            <ToolbarSlot>
              <Undo2Icon />
            </ToolbarSlot>
          </ToolbarItem>
        </Tooltip>
        {/* A disabled item keeps its place in the arrow key order, so its
            tooltip still says what it does. */}
        <Tooltip text="Redo">
          <ToolbarItem aria-label="Redo" disabled accessibleWhenDisabled>
            <ToolbarSlot>
              <Redo2Icon />
            </ToolbarSlot>
          </ToolbarItem>
        </Tooltip>
        <ToolbarSeparator />
        <ak.MenuProvider
          values={{ blockType }}
          setValues={(values) => {
            if (typeof values.blockType !== "string") return;
            setBlockType(values.blockType);
          }}
        >
          {/* The item shows the current block type, and its name says what
              the value is. */}
          <ToolbarItem
            aria-label={`Block type: ${blockType}`}
            render={<ak.MenuButton />}
          >
            <ToolbarLabel>{blockType}</ToolbarLabel>
            <ToolbarSlot>
              <ChevronDownIcon />
            </ToolbarSlot>
          </ToolbarItem>
          <ak.Menu
            portal
            gutter={8}
            {...popover.jsx({
              $p: 1,
              $rounded: "xl",
              // The menu is at least as wide as the item that opens it.
              className: "min-w-(--popover-anchor-width) text-sm",
            })}
          >
            {Object.keys(blockTypes).map((type) => (
              <ak.MenuItemRadio
                key={type}
                name="blockType"
                value={type}
                {...option.jsx()}
              >
                <OptionLabel>{type}</OptionLabel>
                <ak.MenuItemCheck className="ms-auto">
                  <CheckIcon className="size-4" />
                </ak.MenuItemCheck>
              </ak.MenuItemRadio>
            ))}
          </ak.Menu>
        </ak.MenuProvider>
        <ToolbarSeparator />
        <ToolbarGroup aria-label="Text style">
          {marks.map((mark) => (
            <Tooltip key={mark.value} text={mark.label}>
              <ToolbarToggle
                aria-label={mark.label}
                pressed={active.includes(mark.value)}
                setPressed={(pressed) => toggleMark(mark.value, pressed)}
              >
                <ToolbarSlot>
                  <mark.icon />
                </ToolbarSlot>
              </ToolbarToggle>
            </Tooltip>
          ))}
        </ToolbarGroup>
        <ToolbarSeparator />
        <ToolbarRadioGroup
          aria-label="Alignment"
          value={align}
          setValue={setAlign}
        >
          {alignments.map((alignment) => (
            <Tooltip key={alignment.value} text={alignment.label}>
              <ToolbarRadio
                value={alignment.value}
                aria-label={alignment.label}
              >
                <ToolbarSlot>
                  <alignment.icon />
                </ToolbarSlot>
              </ToolbarRadio>
            </Tooltip>
          ))}
        </ToolbarRadioGroup>
        <ToolbarSeparator />
        <Tooltip text="Insert link">
          <ToolbarItem aria-label="Insert link">
            <ToolbarSlot>
              <LinkIcon />
            </ToolbarSlot>
          </ToolbarItem>
        </Tooltip>
      </Toolbar>
      <Separator $line="solid" $my={0} />
      <div className="grid min-h-32 content-start p-4">
        <p
          className={cx(
            blockTypes[blockType],
            typeof align === "string" && alignClasses[align],
          )}
        >
          {/* The selected text takes the marks of the toolbar. */}
          <Layer
            render={<span />}
            $layer="brand"
            $mix={20}
            className="rounded-sm"
          >
            {markedText}
          </Layer>{" "}
          The beta opens to every team on Monday. Share the invite link with
          your group, and file feedback in the tracker.
        </p>
      </div>
    </Frame>
  );
}
