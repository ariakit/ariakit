/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import * as ak from "@ariakit/react";
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarImage,
} from "@ariakit/ui/components/avatar.ariakit.react";
import { Badge, BadgeLabel } from "@ariakit/ui/components/badge.ariakit.react";
import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Kbd } from "@ariakit/ui/components/kbd.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { option } from "@ariakit/ui/styles/option";
import {
  IconArrowRight,
  IconCircle,
  IconCircleCheck,
  IconCircleDashed,
  IconFlag,
  IconSearch,
  IconTag,
  IconUser,
} from "@tabler/icons-react";
import { cx } from "clava";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import { getPhoto } from "#app/recipes/photos.ts";
import { BuildPart } from "./build-part.react.tsx";
import { people } from "./trip-data.ts";

type Status = "todo" | "doing" | "done";

interface Issue {
  id: string;
  title: string;
  status: Status;
  label: "Bug" | "Feature" | "Design";
  /** The place in the list of people. */
  person: number;
  urgent?: boolean;
}

const firstIssues: Issue[] = [
  {
    id: "ORB-41",
    title: "Checkout fails with a gift card",
    status: "todo",
    label: "Bug",
    person: 1,
    urgent: true,
  },
  {
    id: "ORB-38",
    title: "Export the customer list as CSV",
    status: "todo",
    label: "Feature",
    person: 0,
  },
  {
    id: "ORB-36",
    title: "Empty state for the inbox",
    status: "todo",
    label: "Design",
    person: 3,
  },
  {
    id: "ORB-33",
    title: "Search ignores accents in names",
    status: "doing",
    label: "Bug",
    person: 2,
  },
  {
    id: "ORB-30",
    title: "Keyboard shortcuts for the board",
    status: "doing",
    label: "Feature",
    person: 0,
  },
  {
    id: "ORB-27",
    title: "New invoice emails",
    status: "done",
    label: "Design",
    person: 3,
  },
  {
    id: "ORB-24",
    title: "Faster first load",
    status: "done",
    label: "Feature",
    person: 1,
  },
];

const columns: { status: Status; name: string; icon: ReactNode }[] = [
  {
    status: "todo",
    name: "To do",
    icon: <IconCircleDashed aria-hidden className="size-4 opacity-70" />,
  },
  {
    status: "doing",
    name: "In progress",
    icon: <IconCircle aria-hidden className="size-4 text-warning" />,
  },
  {
    status: "done",
    name: "Done",
    icon: <IconCircleCheck aria-hidden className="size-4 text-success" />,
  },
];

const labelLayers = {
  Bug: "danger",
  Feature: "brand",
  Design: "warning",
} as const;

interface MenuCommand {
  name: string;
  icon: ReactNode;
  act: (issue: Issue) => Issue;
}

const commands: MenuCommand[] = [
  ...columns.map(({ status, name }): MenuCommand => ({
    name: `Move to ${name}`,
    icon: <IconArrowRight aria-hidden />,
    act: (issue) => ({ ...issue, status }),
  })),
  {
    name: "Mark as urgent",
    icon: <IconFlag aria-hidden />,
    act: (issue) => ({ ...issue, urgent: true }),
  },
  ...people.map(({ name }, person): MenuCommand => ({
    name: `Assign to ${name}`,
    icon: <IconUser aria-hidden />,
    act: (issue) => ({ ...issue, person }),
  })),
  ...(["Bug", "Feature", "Design"] as const).map((label): MenuCommand => ({
    name: `Set label ${label}`,
    icon: <IconTag aria-hidden />,
    act: (issue) => ({ ...issue, label }),
  })),
];

// The menu is in a page that scrolls, so a list that scrolls too would catch
// the wheel.
const MAX_COMMANDS = 5;

interface CommandMenuProps {
  issue: Issue;
  onRun: (command: MenuCommand) => void;
}

/** A command menu, which works with the keyboard and with screen readers. */
function CommandMenu({ issue, onRun }: CommandMenuProps) {
  const [value, setValue] = useState("");
  const matches = useMemo(() => {
    const words = value.toLowerCase().split(/\s+/).filter(Boolean);
    return commands
      .filter(({ name }) =>
        words.every((word) => name.toLowerCase().includes(word)),
      )
      .slice(0, MAX_COMMANDS);
  }, [value]);
  return (
    <ak.ComboboxProvider
      open
      focusLoop
      includesBaseElement={false}
      value={value}
      setValue={setValue}
    >
      <Frame
        $layer
        $lighten={2}
        $border
        $rounded="2xl"
        $forceRounded
        $p="none"
        className="overflow-clip shadow-lg shadow-black/20"
      >
        <div className="flex items-center gap-3 border-b border-current/10 px-5">
          <IconSearch aria-hidden className="size-4.5 shrink-0 opacity-60" />
          <ak.Combobox
            autoSelect="always"
            aria-label={`Commands for ${issue.id}`}
            placeholder="Type a command"
            className="h-12 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-current/55"
          />
          <Text $ink={65} className="shrink-0 font-mono text-xs">
            {issue.id}
          </Text>
        </div>
        {/*
         * As tall as five commands, so the field stays while a person types.
         */}
        <ak.ComboboxList alwaysVisible className="min-h-[10.75rem] p-2.5">
          {!matches.length && (
            <Text $ink={65} className="block px-3 py-6 text-center">
              No commands
            </Text>
          )}
          {matches.map((command) => (
            <ak.ComboboxItem
              key={command.name}
              focusOnHover
              hideOnClick={false}
              setValueOnClick={false}
              onClick={() => {
                onRun(command);
                setValue("");
              }}
              {...option.jsx({ className: "w-full" })}
            >
              <ButtonSlot>{command.icon}</ButtonSlot>
              <ButtonLabel>{command.name}</ButtonLabel>
            </ak.ComboboxItem>
          ))}
        </ak.ComboboxList>
        <div className="flex items-center gap-4 border-t border-current/10 px-5 py-2 text-xs max-sm:hidden">
          <Text $ink={70} className="flex items-center gap-1.5">
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd> to move
          </Text>
          <Text $ink={70} className="flex items-center gap-1.5">
            <Kbd>↵</Kbd> to run
          </Text>
        </div>
      </Frame>
    </ak.ComboboxProvider>
  );
}

export interface TrackerProps {
  /** The parts that the agent built, from 0 to 4. The menu is the last one. */
  parts: number;
}

/** An issue tracker with a command menu, which the agent builds in the chat. */
export function Tracker({ parts }: TrackerProps) {
  const [issues, setIssues] = useState(firstIssues);
  const [selected, setSelected] = useState("ORB-41");
  const issue = issues.find(({ id }) => id === selected);
  // A phone has space for two columns: the one of the selected issue, and the
  // last one, because the agent says to type "done".
  const phoneHidden: Status = issue?.status === "doing" ? "todo" : "doing";
  return (
    <div className="flex h-full flex-col gap-4 p-5 text-sm max-sm:p-4">
      <BuildPart there={parts >= 1}>
        <div className="flex items-center justify-between gap-3">
          <div className="grid">
            <span className="text-xl font-semibold tracking-tight">Orbit</span>
            <Text $ink={65}>{issues.length} issues</Text>
          </div>
          <div className="flex items-center gap-3">
            <AvatarGroup
              aria-label="Members"
              $size={8}
              className="max-sm:hidden"
            >
              {people.map(({ name, initials, photo }) => (
                <Avatar key={name} aria-label={name}>
                  <AvatarImage {...getPhoto(photo, 32)} />
                  <AvatarFallback>{initials}</AvatarFallback>
                </Avatar>
              ))}
            </AvatarGroup>
            <Button $layer="brand" $rounded="lg" $forceRounded>
              New issue
            </Button>
          </div>
        </div>
      </BuildPart>
      <div className="grid min-h-0 flex-1 grid-cols-3 gap-3 max-sm:grid-cols-2">
        {columns.map(({ status, name, icon }, index) => {
          const items = issues.filter((item) => item.status === status);
          return (
            <BuildPart
              key={status}
              there={parts >= (index < 2 ? 2 : 3)}
              className={cx(
                "self-start",
                status === phoneHidden && "max-sm:hidden",
              )}
            >
              <div className="grid content-start gap-2">
                <div className="flex items-center gap-2 px-1 py-1">
                  {icon}
                  <span className="font-medium">{name}</span>
                  <Text $ink={60} className="ms-auto tabular-nums">
                    {items.length}
                  </Text>
                </div>
                {items.map(({ id, title, label, person, urgent }) => {
                  const assignee = people[person];
                  return (
                    <Frame
                      key={id}
                      $layer
                      $lighten
                      $border
                      $edge={id === selected ? "brand" : undefined}
                      $edgeWeight={id === selected ? 100 : undefined}
                      $rounded="xl"
                      $forceRounded
                      $p={3}
                      render={<button type="button" />}
                      aria-pressed={id === selected}
                      onClick={() => setSelected(id)}
                      className="grid gap-2 text-start outline-offset-2 transition-[opacity,scale] duration-400 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-brand starting:scale-95 starting:opacity-0"
                    >
                      <span className="flex items-center gap-1.5">
                        <Text $ink={65} className="font-mono text-xs">
                          {id}
                        </Text>
                        {urgent && (
                          <Text $text="danger">
                            <IconFlag aria-hidden className="size-3.5" />
                            <span className="sr-only">Urgent</span>
                          </Text>
                        )}
                      </span>
                      <span className="leading-snug font-medium text-pretty">
                        {title}
                      </span>
                      <span className="flex items-center justify-between gap-2">
                        <Badge $layer={labelLayers[label]}>
                          <BadgeLabel>{label}</BadgeLabel>
                        </Badge>
                        {assignee && (
                          <Avatar aria-label={assignee.name} $size={6}>
                            <AvatarImage {...getPhoto(assignee.photo, 24)} />
                            <AvatarFallback>{assignee.initials}</AvatarFallback>
                          </Avatar>
                        )}
                      </span>
                    </Frame>
                  );
                })}
              </div>
            </BuildPart>
          );
        })}
      </div>
      <div
        inert={parts < 4}
        className={cx(
          "absolute inset-x-6 bottom-6 mx-auto max-w-md transition-[opacity,translate,scale] duration-600 ease-[cubic-bezier(0.2,0.9,0.2,1)] motion-reduce:transition-none max-sm:inset-x-3 max-sm:bottom-3",
          parts < 4 && "translate-y-8 scale-95 opacity-0",
        )}
      >
        {issue && (
          <CommandMenu
            issue={issue}
            onRun={({ act }) =>
              setIssues((value) =>
                value.map((item) => (item.id === selected ? act(item) : item)),
              )
            }
          />
        )}
      </div>
    </div>
  );
}
