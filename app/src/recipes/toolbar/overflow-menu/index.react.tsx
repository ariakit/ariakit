import * as ak from "@ariakit/react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  OptionLabel,
  OptionSlot,
} from "@ariakit/ui/components/option.ariakit.react";
import { Separator } from "@ariakit/ui/components/separator.ariakit.react";
import {
  Toolbar,
  ToolbarGroup,
  ToolbarItem,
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
  CodeIcon,
  EllipsisIcon,
  ItalicIcon,
  RemoveFormattingIcon,
  StrikethroughIcon,
  UnderlineIcon,
} from "lucide-react";
import type { ReactNode, RefObject } from "react";
import { useLayoutEffect, useRef, useState } from "react";

type ItemKind = "toggle" | "radio" | "action";

interface Item {
  value: string;
  label: string;
  icon: LucideIcon;
}

interface Group {
  label: string;
  kind: ItemKind;
  items: Item[];
}

// The items leave the toolbar from the end, so the most used come first.
const groups: Group[] = [
  {
    label: "Text style",
    kind: "toggle",
    items: [
      { value: "bold", label: "Bold", icon: BoldIcon },
      { value: "italic", label: "Italic", icon: ItalicIcon },
      { value: "underline", label: "Underline", icon: UnderlineIcon },
      {
        value: "strikethrough",
        label: "Strikethrough",
        icon: StrikethroughIcon,
      },
      { value: "code", label: "Code", icon: CodeIcon },
    ],
  },
  {
    label: "Alignment",
    kind: "radio",
    items: [
      { value: "start", label: "Align left", icon: AlignLeftIcon },
      { value: "center", label: "Align center", icon: AlignCenterIcon },
      { value: "end", label: "Align right", icon: AlignRightIcon },
      { value: "justify", label: "Justify", icon: AlignJustifyIcon },
    ],
  },
  {
    label: "Formatting",
    kind: "action",
    items: [
      {
        value: "clear",
        label: "Clear formatting",
        icon: RemoveFormattingIcon,
      },
    ],
  },
];

const itemCount = groups.reduce(
  (count, group) => count + group.items.length,
  0,
);

// The item at the end of the toolbar, where the More item shows.
const lastItem = groups.at(-1)?.items.at(-1);

// The place of the first item of each group among all the items.
const groupStarts = groups.map((_, groupIndex) =>
  groups
    .slice(0, groupIndex)
    .reduce((count, group) => count + group.items.length, 0),
);

const markClasses: Record<string, string> = {
  bold: "font-bold",
  italic: "italic",
  underline: "underline",
  strikethrough: "line-through",
  code: "font-mono",
};

const alignClasses: Record<string, string> = {
  start: "text-start",
  center: "text-center",
  end: "text-end",
  justify: "text-justify",
};

interface OverflowParams {
  toolbarRef: RefObject<HTMLElement | null>;
  itemRefs: RefObject<Map<string, HTMLElement>>;
  moreRef: RefObject<HTMLElement | null>;
}

function getInlinePadding(style: CSSStyleDeclaration) {
  return (
    Number.parseFloat(style.paddingInlineStart) +
    Number.parseFloat(style.paddingInlineEnd)
  );
}

interface Measures {
  /** The distance from the start of the toolbar to the end of each item. */
  ends: number[];
  itemWidth: number;
  gap: number;
}

/**
 * Measures the items while all of them show in the toolbar. The end of each
 * item includes the separators before it. Returns nothing while the toolbar has
 * no width, such as in a hidden tab panel.
 */
function measure(toolbar: HTMLElement, items: Map<string, HTMLElement>) {
  if (!toolbar.clientWidth) return;
  const style = getComputedStyle(toolbar);
  const rtl = style.direction === "rtl";
  const box = toolbar.getBoundingClientRect();
  const padding = Number.parseFloat(style.paddingInlineStart);
  const start = rtl ? box.right - padding : box.left + padding;
  const ends: number[] = [];
  let itemWidth = 0;
  for (const group of groups) {
    for (const item of group.items) {
      const rect = items.get(item.value)?.getBoundingClientRect();
      if (!rect) return;
      ends.push(rtl ? start - rect.left : rect.right - start);
      itemWidth = rect.width;
    }
  }
  const gap = Number.parseFloat(style.columnGap) || 0;
  return { ends, itemWidth, gap } satisfies Measures;
}

/** The position of the focused item in the order of the items, or -1. */
function getFocusedIndex(
  toolbar: HTMLElement,
  items: Map<string, HTMLElement>,
) {
  const focused = toolbar.ownerDocument.activeElement;
  const values = groups.flatMap((group) =>
    group.items.map(({ value }) => value),
  );
  return values.findIndex((value) => items.get(value) === focused);
}

/**
 * Returns how many items fit in the toolbar, with room for the More item when
 * some don't. All the items show until the toolbar first has a width, so it can
 * measure them, and it then keeps the ones that fit while it resizes. A focused
 * item that moves into the More menu gives the focus to the More item.
 */
function useVisibleCount({ toolbarRef, itemRefs, moreRef }: OverflowParams) {
  const [count, setCount] = useState(itemCount);
  // The count that moves the focus to the More item.
  const focusMoreCountRef = useRef<number | undefined>(undefined);

  useLayoutEffect(() => {
    const toolbar = toolbarRef.current;
    if (!toolbar) return;
    let measures: Measures | undefined;
    const update = () => {
      measures ??= measure(toolbar, itemRefs.current);
      if (!measures) return;
      const { ends, itemWidth, gap } = measures;
      const style = getComputedStyle(toolbar);
      const available = toolbar.clientWidth - getInlinePadding(style);
      const last = ends[ends.length - 1] ?? 0;
      // The More item has the size of an icon item.
      const room = available - gap - itemWidth;
      const next =
        last <= available
          ? itemCount
          : ends.filter((end) => end <= room).length;
      // A focused item that moves into the menu would leave the focus nowhere.
      if (getFocusedIndex(toolbar, itemRefs.current) >= next) {
        focusMoreCountRef.current = next;
      }
      setCount(next);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(toolbar);
    return () => observer.disconnect();
  }, [toolbarRef, itemRefs]);

  useLayoutEffect(() => {
    if (focusMoreCountRef.current !== count) return;
    focusMoreCountRef.current = undefined;
    moreRef.current?.focus();
  }, [count, moreRef]);

  return count;
}

interface MenuSectionProps {
  group: Group;
  items: Item[];
  onAction: (value: string) => void;
}

/** The items of a group that don't fit, as menu items with the same state. */
function MenuSection({ group, items, onAction }: MenuSectionProps) {
  return (
    <ak.MenuGroup aria-label={group.label}>
      {items.map((item) => {
        const content = (
          <>
            <OptionSlot>
              <item.icon />
            </OptionSlot>
            <OptionLabel>{item.label}</OptionLabel>
            <ak.MenuItemCheck className="ms-auto">
              <CheckIcon className="size-4" />
            </ak.MenuItemCheck>
          </>
        );
        if (group.kind === "toggle") {
          return (
            <ak.MenuItemCheckbox
              key={item.value}
              name="marks"
              value={item.value}
              {...option.jsx()}
            >
              {content}
            </ak.MenuItemCheckbox>
          );
        }
        if (group.kind === "radio") {
          return (
            <ak.MenuItemRadio
              key={item.value}
              name="align"
              value={item.value}
              {...option.jsx()}
            >
              {content}
            </ak.MenuItemRadio>
          );
        }
        return (
          <ak.MenuItem
            key={item.value}
            onClick={() => onAction(item.value)}
            {...option.jsx()}
          >
            {content}
          </ak.MenuItem>
        );
      })}
    </ak.MenuGroup>
  );
}

export default function Example() {
  const [marks, setMarks] = useState(["bold"]);
  const [align, setAlign] = useState<string | number | null>("start");
  const toolbarRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef(new Map<string, HTMLElement>());
  const moreRef = useRef<HTMLButtonElement>(null);
  const visibleCount = useVisibleCount({ toolbarRef, itemRefs, moreRef });
  const [moreOpen, setMoreOpen] = useState(false);

  const setItemRef = (value: string) => (element: HTMLElement | null) => {
    if (element) {
      itemRefs.current.set(value, element);
    } else {
      itemRefs.current.delete(value);
    }
  };

  const toggleMark = (value: string, pressed: boolean) => {
    setMarks((current) =>
      pressed ? [...current, value] : current.filter((mark) => mark !== value),
    );
  };

  const runAction = (value: string) => {
    if (value !== "clear") return;
    setMarks([]);
    setAlign("start");
  };

  // Each mark wraps the text in its own element, as in rich text. The underline
  // and line-through classes set the same property, so one element can't show
  // both.
  const markedText = marks.reduce<ReactNode>(
    (text, mark) => <span className={markClasses[mark]}>{text}</span>,
    <span>Launch notes.</span>,
  );

  // Splits each group into the items that fit and the items that move to the
  // More menu, in order.
  const parts = groups.map((group, groupIndex) => {
    const start = groupStarts[groupIndex] ?? 0;
    const visible = group.items.slice(0, Math.max(0, visibleCount - start));
    const hidden = group.items.slice(visible.length);
    return { group, visible, hidden };
  });
  const shownParts = parts.filter((part) => part.visible.length);
  const hiddenParts = parts.filter((part) => part.hidden.length);
  // When all the items fit, the More menu closes with its item, so it doesn't
  // open again by itself when the item comes back.
  if (moreOpen && !hiddenParts.length) {
    setMoreOpen(false);
  }

  const renderItem = (group: Group, item: Item) => {
    const slot = (
      <ToolbarSlot>
        <item.icon />
      </ToolbarSlot>
    );
    if (group.kind === "toggle") {
      return (
        <ToolbarToggle
          ref={setItemRef(item.value)}
          aria-label={item.label}
          pressed={marks.includes(item.value)}
          setPressed={(pressed) => toggleMark(item.value, pressed)}
        >
          {slot}
        </ToolbarToggle>
      );
    }
    if (group.kind === "radio") {
      return (
        <ToolbarRadio
          ref={setItemRef(item.value)}
          value={item.value}
          aria-label={item.label}
        >
          {slot}
        </ToolbarRadio>
      );
    }
    return (
      <ToolbarItem
        ref={setItemRef(item.value)}
        aria-label={item.label}
        onClick={() => runAction(item.value)}
      >
        {slot}
      </ToolbarItem>
    );
  };

  return (
    <Frame
      $border
      $rounded="xl"
      $p="none"
      // The frame resizes from its corner, and the toolbar follows its width.
      className="w-[20rem] max-w-full min-w-40 resize-x overflow-hidden"
    >
      <ak.MenuProvider
        open={moreOpen}
        setOpen={setMoreOpen}
        values={{ marks, align: typeof align === "string" ? align : "" }}
        setValues={(values) => {
          if (Array.isArray(values.marks)) setMarks(values.marks);
          if (typeof values.align === "string") setAlign(values.align);
        }}
      >
        <Toolbar ref={toolbarRef} aria-label="Formatting" $size="sm" $p={1.5}>
          {shownParts.map(({ group, visible }, partIndex) => {
            const items = visible.map((item) => (
              <Tooltip key={item.value} text={item.label}>
                {renderItem(group, item)}
              </Tooltip>
            ));
            return [
              partIndex > 0 && <ToolbarSeparator key={`${group.label}-line`} />,
              group.kind === "radio" ? (
                <ToolbarRadioGroup
                  key={group.label}
                  aria-label={group.label}
                  value={align}
                  setValue={setAlign}
                >
                  {items}
                </ToolbarRadioGroup>
              ) : (
                <ToolbarGroup key={group.label} aria-label={group.label}>
                  {items}
                </ToolbarGroup>
              ),
            ];
          })}
          {hiddenParts.length > 0 && (
            <Tooltip text="More formatting">
              <ToolbarItem
                ref={moreRef}
                aria-label="More formatting"
                render={<ak.MenuButton />}
              >
                <ToolbarSlot>
                  <EllipsisIcon />
                </ToolbarSlot>
              </ToolbarItem>
            </Tooltip>
          )}
        </Toolbar>
        <ak.Menu
          portal
          gutter={8}
          autoFocusOnHide={(element) => {
            if (element) return true;
            // When all the items fit, the menu closes with More, so the focus
            // moves to the last item, where More was.
            const last = lastItem && itemRefs.current.get(lastItem.value);
            last?.focus();
            return false;
          }}
          {...popover.jsx({
            $p: 1,
            $rounded: "xl",
            className: "min-w-48 text-sm",
          })}
        >
          {hiddenParts.map(({ group, hidden }, partIndex) => [
            partIndex > 0 && (
              <ak.MenuSeparator
                key={`${group.label}-line`}
                render={<Separator $line="solid" $my={1} />}
              />
            ),
            <MenuSection
              key={group.label}
              group={group}
              items={hidden}
              onAction={runAction}
            />,
          ])}
        </ak.Menu>
      </ak.MenuProvider>
      <Separator $line="solid" $my={0} />
      <p
        className={cx(
          "min-h-32 p-4 text-sm",
          typeof align === "string" && alignClasses[align],
        )}
      >
        {markedText} The beta opens to every team on Monday. Share the invite
        link with your group.
      </p>
    </Frame>
  );
}
