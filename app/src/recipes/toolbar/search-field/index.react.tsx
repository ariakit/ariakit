import * as ak from "@ariakit/react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Input,
  InputGroup,
  InputSlot,
} from "@ariakit/ui/components/input.ariakit.react";
import { OptionLabel } from "@ariakit/ui/components/option.ariakit.react";
import {
  Toolbar,
  ToolbarItem,
  ToolbarLabel,
  ToolbarRadio,
  ToolbarRadioGroup,
  ToolbarSeparator,
  ToolbarSlot,
} from "@ariakit/ui/components/toolbar.ariakit.react";
import { Tooltip } from "@ariakit/ui/components/tooltip.ariakit.react";
import { option } from "@ariakit/ui/styles/option";
import { popover } from "@ariakit/ui/styles/popover";
import { cx } from "clava";
import {
  CheckIcon,
  CircleCheckIcon,
  CircleDotIcon,
  LayoutGridIcon,
  ListFilterIcon,
  PlusIcon,
  Rows3Icon,
  SearchIcon,
} from "lucide-react";
import { useState } from "react";

interface Issue {
  id: number;
  title: string;
  status: "Open" | "Closed";
}

const initialIssues: Issue[] = [
  { id: 182, title: "Toolbar items lose focus after undo", status: "Open" },
  { id: 179, title: "Menu is narrower than its button", status: "Closed" },
  { id: 176, title: "Separator hides in vertical groups", status: "Open" },
  { id: 171, title: "Pressed state looks like hover", status: "Closed" },
  { id: 168, title: "Add a floating surface", status: "Open" },
];

const statuses = ["Open", "Closed"];

export default function Example() {
  const [issues, setIssues] = useState(initialIssues);
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(statuses);
  const [view, setView] = useState<string | number | null>("list");
  const search = query.trim().toLowerCase();
  const visible = issues.filter((issue) => {
    if (!shown.includes(issue.status)) return false;
    return issue.title.toLowerCase().includes(search);
  });
  const addIssue = () => {
    const id = Math.max(...issues.map((issue) => issue.id)) + 1;
    setIssues([{ id, title: "Untitled issue", status: "Open" }, ...issues]);
  };
  return (
    <div className="@container/issues grid w-[36rem] max-w-full gap-3">
      <Toolbar aria-label="Issues" $size="sm" $layout="wrap">
        <InputGroup className="w-48 max-w-full">
          <InputSlot aria-hidden>
            <SearchIcon />
          </InputSlot>
          {/* A text field is an item of the toolbar too. The arrow keys move
              the caret in it and leave it at the ends of its text. */}
          <ak.ToolbarItem
            render={
              <Input
                type="search"
                aria-label="Search issues"
                placeholder="Search issues"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            }
          />
        </InputGroup>
        <ak.MenuProvider
          values={{ status: shown }}
          setValues={(values) => {
            if (!Array.isArray(values.status)) return;
            setShown(values.status);
          }}
        >
          <ToolbarItem render={<ak.MenuButton />}>
            <ToolbarSlot>
              <ListFilterIcon />
            </ToolbarSlot>
            <ToolbarLabel>Status</ToolbarLabel>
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
            {statuses.map((status) => (
              <ak.MenuItemCheckbox
                key={status}
                name="status"
                value={status}
                {...option.jsx()}
              >
                <OptionLabel>{status}</OptionLabel>
                <ak.MenuItemCheck className="ms-auto">
                  <CheckIcon className="size-4" />
                </ak.MenuItemCheck>
              </ak.MenuItemCheckbox>
            ))}
          </ak.Menu>
        </ak.MenuProvider>
        <ToolbarRadioGroup
          aria-label="View"
          value={view}
          setValue={setView}
          className="ms-auto"
        >
          <Tooltip text="List view">
            <ToolbarRadio value="list" aria-label="List view">
              <ToolbarSlot>
                <Rows3Icon />
              </ToolbarSlot>
            </ToolbarRadio>
          </Tooltip>
          <Tooltip text="Board view">
            <ToolbarRadio value="board" aria-label="Board view">
              <ToolbarSlot>
                <LayoutGridIcon />
              </ToolbarSlot>
            </ToolbarRadio>
          </Tooltip>
        </ToolbarRadioGroup>
        <ToolbarSeparator />
        <ToolbarItem onClick={addIssue} $kind="bevel" $layer="brand">
          <ToolbarSlot>
            <PlusIcon />
          </ToolbarSlot>
          <ToolbarLabel>New issue</ToolbarLabel>
        </ToolbarItem>
      </Toolbar>
      <ul
        aria-label="Issues"
        className={cx(
          "grid gap-2 text-sm",
          view === "board" && "@md/issues:grid-cols-2",
        )}
      >
        {visible.map((issue) => {
          const Icon =
            issue.status === "Open" ? CircleDotIcon : CircleCheckIcon;
          return (
            <Frame
              key={issue.id}
              render={<li />}
              $border
              $rounded="lg"
              $p={2}
              className={cx(
                "flex items-start gap-2",
                view === "board" && "min-h-20",
              )}
            >
              <Icon
                role="img"
                aria-label={issue.status}
                className={cx(
                  "mt-0.5 size-4 shrink-0",
                  issue.status === "Open"
                    ? "ak-text ak-text-success"
                    : "ak-ink-60",
                )}
              />
              <span className="flex-1">{issue.title}</span>
              <span className="ak-ink-60 tabular-nums">#{issue.id}</span>
            </Frame>
          );
        })}
        {!visible.length && (
          <li className="ak-ink-70">No issues match these filters.</li>
        )}
      </ul>
    </div>
  );
}
