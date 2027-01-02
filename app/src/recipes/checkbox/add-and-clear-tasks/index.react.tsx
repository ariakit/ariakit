import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import {
  CheckboxCard,
  CheckboxCardCheck,
  CheckboxCardLabel,
  CheckboxCardSlot,
  CheckboxGroup,
  CheckboxList,
} from "@ariakit/ui/components/checkbox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import {
  Input,
  InputGroup,
  InputSlot,
} from "@ariakit/ui/components/input.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { IconPlus } from "@tabler/icons-react";
import { useId, useRef, useState } from "react";

interface Task {
  id: string;
  label: string;
  time?: string;
  done?: boolean;
}

const initialTasks: Task[] = [
  { id: "plants", label: "Water the plants", time: "8:00", done: true },
  { id: "dentist", label: "Call the dentist", time: "9:30", done: true },
  { id: "parcel", label: "Pick up the parcel", time: "12:00" },
  { id: "slides", label: "Send the slides to Hana" },
  { id: "dinner", label: "Book a table for four", time: "18:00" },
];

export default function Example() {
  const headingId = useId();
  const [tasks, setTasks] = useState(initialTasks);
  const [text, setText] = useState("");
  const nextId = useRef(0);
  // Keep the tasks from before the last clear, so people can undo it.
  const [previousTasks, setPreviousTasks] = useState<Task[] | null>(null);
  const openCount = tasks.filter((task) => !task.done).length;
  const doneCount = tasks.length - openCount;

  const updateTasks = (nextTasks: Task[]) => {
    setTasks(nextTasks);
    setPreviousTasks(null);
  };

  const addTask = () => {
    const label = text.trim();
    if (!label) return;
    const id = `new-${nextId.current++}`;
    updateTasks([...tasks, { id, label }]);
    setText("");
  };

  const clearDone = () => {
    setPreviousTasks(tasks);
    setTasks(tasks.filter((task) => !task.done));
  };

  return (
    // The rows have padding of their own, so the card has less, and their hover
    // surface reaches past the heading and the field.
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={2}
      className="grid w-96 max-w-full grid-cols-1 gap-3 shadow-lg"
    >
      <Heading $level={4} id={headingId} className="px-2.5 pt-3">
        Today
      </Heading>
      <form
        className="px-2.5"
        onSubmit={(event) => {
          event.preventDefault();
          addTask();
        }}
      >
        <InputGroup>
          <Input
            aria-label="New task"
            placeholder="Add a task"
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <InputSlot $size="2xl">
            <Button type="submit" aria-label="Add task">
              <ButtonSlot>
                <IconPlus aria-hidden />
              </ButtonSlot>
            </Button>
          </InputSlot>
        </InputGroup>
      </form>
      {/* The list keeps room for six rows, so the card stays the same while
          tasks come and go. */}
      <CheckboxGroup aria-labelledby={headingId} className="min-h-60">
        <CheckboxList $gap={0}>
          {tasks.map((task) => (
            <CheckboxCard
              key={task.id}
              $kind="row"
              $strike
              checked={!!task.done}
              onChange={(event) => {
                const done = event.target.checked;
                updateTasks(
                  tasks.map((item) =>
                    item === task ? { ...task, done } : item,
                  ),
                );
              }}
            >
              <CheckboxCardCheck />
              <CheckboxCardLabel $truncate={false}>
                {task.label}
              </CheckboxCardLabel>
              {task.time && (
                <CheckboxCardSlot
                  $kind="text"
                  $ink={70}
                  className="tabular-nums"
                >
                  {task.time}
                </CheckboxCardSlot>
              )}
            </CheckboxCard>
          ))}
        </CheckboxList>
      </CheckboxGroup>
      <div className="flex items-center justify-between gap-3 px-2.5 pb-2.5">
        <Text role="status" $ink={70} className="text-sm tabular-nums">
          {openCount} left, {doneCount} done
        </Text>
        {/* One button for both actions keeps the focus after a clear. */}
        <Button
          $size="sm"
          $lightnessPush
          disabled={!previousTasks && !doneCount}
          accessibleWhenDisabled
          onClick={() => {
            if (previousTasks) {
              updateTasks(previousTasks);
              return;
            }
            clearDone();
          }}
        >
          <ButtonLabel>{previousTasks ? "Undo" : "Clear done"}</ButtonLabel>
        </Button>
      </div>
    </Frame>
  );
}
