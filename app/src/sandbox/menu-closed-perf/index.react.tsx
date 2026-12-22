import * as ak from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { option } from "@ariakit/ui/styles/option";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";
import { useState } from "react";

const tasks = Array.from({ length: 100 }, (_, index) => `Task ${index + 1}`);

// Resolve the styles once, so the perf tests don't measure them in each item.
const optionProps = option.jsx();
const menuButtonProps = popoverDisclosure.jsx();
const menuProps = popover.jsx({ className: "text-sm" });

interface TaskMenuProps {
  task: string;
}

function TaskMenu({ task }: TaskMenuProps) {
  return (
    <ak.MenuProvider>
      <ak.MenuButton {...menuButtonProps}>Actions for {task}</ak.MenuButton>
      <ak.Menu gutter={4} {...menuProps}>
        <ak.MenuItem {...optionProps}>Edit</ak.MenuItem>
        <ak.MenuItem {...optionProps}>Share</ak.MenuItem>
        <ak.MenuItem {...optionProps}>Move</ak.MenuItem>
        <ak.MenuItem {...optionProps}>Archive</ak.MenuItem>
        <ak.MenuItem {...optionProps}>Delete</ak.MenuItem>
      </ak.Menu>
    </ak.MenuProvider>
  );
}

function TaskTable() {
  return (
    <table>
      <tbody>
        {tasks.map((task) => (
          <tr key={task}>
            <td className="px-2">{task}</td>
            <td>
              <TaskMenu task={task} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// A table with an actions menu in each row. The menus stay in the page while
// they are closed, because they don't set `unmountOnHide`.
export default function Example() {
  const [showTasks, setShowTasks] = useState(false);
  return (
    <div className="flex flex-col items-start gap-4 p-4">
      <ak.Button {...button.jsx()} onClick={() => setShowTasks(true)}>
        Show tasks
      </ak.Button>
      {showTasks && <TaskTable />}
    </div>
  );
}
