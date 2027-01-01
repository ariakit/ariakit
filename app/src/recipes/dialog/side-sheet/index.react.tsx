import * as ak from "@ariakit/react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  CheckboxCard,
  CheckboxCardCheck,
  CheckboxCardLabel,
  CheckboxGroup,
  CheckboxList,
} from "@ariakit/ui/components/checkbox.ariakit.react";
import {
  Dialog,
  DialogClose,
  DialogDisclosure,
  DialogHeading,
  DialogProvider,
  DialogScroller,
} from "@ariakit/ui/components/dialog.ariakit.react";
import {
  Shell,
  ShellEnd,
  ShellFooter,
  ShellHeader,
  ShellMain,
  ShellMainBody,
  ShellStart,
} from "@ariakit/ui/components/shell.ariakit.react";
import { useState } from "react";

interface Task {
  status: string;
  assignee: string;
  priority: string;
  type: string;
  project: string;
}

interface Filter {
  name: keyof Task;
  label: string;
  options: string[];
}

const filters: Filter[] = [
  {
    name: "status",
    label: "Status",
    options: ["To do", "In progress", "Done"],
  },
  {
    name: "assignee",
    label: "Assignee",
    options: ["Me", "Nadia", "Theo", "Gabriel", "Unassigned"],
  },
  {
    name: "priority",
    label: "Priority",
    options: ["High", "Medium", "Low"],
  },
  {
    name: "type",
    label: "Type",
    options: ["Bug", "Feature", "Design", "Docs", "Research"],
  },
  {
    name: "project",
    label: "Project",
    options: ["Website", "Mobile app", "Billing"],
  },
];

export default function Example() {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<
    Partial<Record<keyof Task, string[]>>
  >({ status: ["To do", "In progress"] });
  // A filter without a checked chip lets every task through.
  const count = tasks.filter((task) =>
    filters.every(({ name }) => {
      const values = selected[name];
      if (!values?.length) return true;
      return values.includes(task[name]);
    }),
  ).length;
  const countLabel = `${count} ${count === 1 ? "task" : "tasks"}`;
  return (
    <DialogProvider open={open} setOpen={setOpen}>
      <DialogDisclosure $lightnessPush>Filter tasks</DialogDisclosure>
      {/* The end placement fills the height of the window at its end edge,
          and the dialog slides in from that edge. */}
      <Dialog $placement="end" $p="none" $maxWidth={96}>
        <DialogScroller>
          <Shell>
            {/* Account for the close button's negative margin to center its
                hover surface in the corner. Match the main padding to align the
                title with the filters. */}
            <ShellHeader $p={2} $px={4}>
              <ShellStart>
                <DialogHeading $size="sm">Filters</DialogHeading>
              </ShellStart>
              <ShellEnd>
                <DialogClose />
              </ShellEnd>
            </ShellHeader>
            <ShellMain $size="auto" $p={4}>
              <ShellMainBody className="gap-y-8">
                {filters.map(({ name, label, options }) => (
                  <CheckboxGroup key={name} label={label}>
                    {/* The chips go in a row that wraps. */}
                    <CheckboxList $gap="md" className="flex-row flex-wrap">
                      <ak.CheckboxProvider
                        value={selected[name] ?? []}
                        setValue={(values: string[]) =>
                          setSelected((prev) => ({ ...prev, [name]: values }))
                        }
                      >
                        {options.map((option) => (
                          <CheckboxCard
                            key={option}
                            name={name}
                            value={option}
                            $rounded="full"
                            $forceRounded
                            $size="sm"
                            $p={2}
                          >
                            <CheckboxCardCheck $off="centered" />
                            <CheckboxCardLabel>{option}</CheckboxCardLabel>
                          </CheckboxCard>
                        ))}
                      </ak.CheckboxProvider>
                    </CheckboxList>
                  </CheckboxGroup>
                ))}
              </ShellMainBody>
            </ShellMain>
            <ShellFooter $sticky $p={2}>
              <ShellStart>
                <Button $lightnessOffset onClick={() => setSelected({})}>
                  Reset
                </Button>
              </ShellStart>
              <ShellEnd>
                <div role="status" className="sr-only">
                  {countLabel}
                </div>
                {/* The minimum width fits the longest count, so the button
                    keeps its size when the count changes. */}
                <Button
                  $layer="brand"
                  className="min-w-36 tabular-nums"
                  onClick={() => setOpen(false)}
                >
                  Show {countLabel}
                </Button>
              </ShellEnd>
            </ShellFooter>
          </Shell>
        </DialogScroller>
      </Dialog>
    </DialogProvider>
  );
}

const tasks: Task[] = [
  {
    status: "To do",
    assignee: "Me",
    priority: "High",
    type: "Bug",
    project: "Website",
  },
  {
    status: "To do",
    assignee: "Nadia",
    priority: "Medium",
    type: "Feature",
    project: "Mobile app",
  },
  {
    status: "To do",
    assignee: "Gabriel",
    priority: "Medium",
    type: "Research",
    project: "Billing",
  },
  {
    status: "To do",
    assignee: "Unassigned",
    priority: "Low",
    type: "Docs",
    project: "Website",
  },
  {
    status: "To do",
    assignee: "Unassigned",
    priority: "High",
    type: "Bug",
    project: "Billing",
  },
  {
    status: "In progress",
    assignee: "Me",
    priority: "High",
    type: "Bug",
    project: "Billing",
  },
  {
    status: "In progress",
    assignee: "Nadia",
    priority: "High",
    type: "Feature",
    project: "Mobile app",
  },
  {
    status: "In progress",
    assignee: "Theo",
    priority: "Medium",
    type: "Design",
    project: "Website",
  },
  {
    status: "Done",
    assignee: "Theo",
    priority: "High",
    type: "Bug",
    project: "Mobile app",
  },
  {
    status: "Done",
    assignee: "Gabriel",
    priority: "Low",
    type: "Research",
    project: "Website",
  },
  {
    status: "Done",
    assignee: "Me",
    priority: "Medium",
    type: "Feature",
    project: "Billing",
  },
  {
    status: "Done",
    assignee: "Nadia",
    priority: "Low",
    type: "Docs",
    project: "Billing",
  },
];
