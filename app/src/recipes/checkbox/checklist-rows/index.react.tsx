import * as ak from "@ariakit/react";
import {
  Checkbox,
  CheckboxGroup,
  CheckboxList,
} from "@ariakit/ui/components/checkbox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { Armchair, Coffee, Croissant, Wallet } from "lucide-react";
import { useId, useState } from "react";

const tasks = [
  { value: "coffee", label: "Warm up the coffee machine", icon: Coffee },
  { value: "pastries", label: "Fill the pastry case", icon: Croissant },
  { value: "chairs", label: "Set out the chairs", icon: Armchair },
  { value: "cash", label: "Count the cash drawer", icon: Wallet },
];

export default function Example() {
  const headingId = useId();
  const [done, setDone] = useState(["coffee"]);
  return (
    <Frame
      $lighten
      $border
      $rounded="2xl"
      $p={5}
      className="grid w-80 max-w-full gap-3"
    >
      <div className="flex items-baseline justify-between gap-3">
        <Heading $level={5} id={headingId}>
          Before we open
        </Heading>
        <Text role="status" $ink={70} className="text-sm tabular-nums">
          {done.length} of {tasks.length} done
        </Text>
      </div>
      <CheckboxGroup aria-labelledby={headingId}>
        {/* The padding of the rows makes the space between them, so a click
            there also reaches a row. */}
        <CheckboxList $gap={0}>
          <ak.CheckboxProvider value={done} setValue={setDone}>
            {tasks.map((task) => (
              <label
                key={task.value}
                className="group/task flex items-center gap-2.5 py-2 font-medium"
              >
                <task.icon
                  aria-hidden
                  className="size-4 shrink-0 group-has-checked/task:opacity-60"
                />
                <span className="flex-1 group-has-checked/task:line-through group-has-checked/task:opacity-60">
                  {task.label}
                </span>
                <Checkbox
                  name="tasks"
                  value={task.value}
                  $rounded="full"
                  $size="lg"
                />
              </label>
            ))}
          </ak.CheckboxProvider>
        </CheckboxList>
      </CheckboxGroup>
    </Frame>
  );
}
