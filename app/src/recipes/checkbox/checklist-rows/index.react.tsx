import * as ak from "@ariakit/react";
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
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import {
  IconArmchair,
  IconBaguette,
  IconCoffee,
  IconWallet,
} from "@tabler/icons-react";
import { useId, useState } from "react";

const tasks = [
  { value: "coffee", label: "Warm up the coffee machine", icon: IconCoffee },
  { value: "pastries", label: "Fill the pastry case", icon: IconBaguette },
  { value: "chairs", label: "Set out the chairs", icon: IconArmchair },
  { value: "cash", label: "Count the cash drawer", icon: IconWallet },
];

export default function Example() {
  const headingId = useId();
  const [done, setDone] = useState(["coffee"]);
  return (
    // The rows have padding of their own, so the card has less, and their hover
    // surface reaches past the heading.
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={2}
      className="grid w-88 max-w-full gap-2 shadow-lg"
    >
      {/*
       * The heading lines up with the icons, and the count with the checks.
       */}
      <div className="flex items-baseline justify-between gap-3 ps-3 pe-2.5 pt-3">
        <Heading $level={4} id={headingId}>
          Before we open
        </Heading>
        <Text role="status" $ink={70} className="text-sm tabular-nums">
          {done.length} of {tasks.length} done
        </Text>
      </div>
      <CheckboxGroup aria-labelledby={headingId}>
        {/* The padding of the rows makes the space between them. */}
        <CheckboxList $gap={0}>
          <ak.CheckboxProvider value={done} setValue={setDone}>
            {tasks.map((task) => (
              <CheckboxCard
                key={task.value}
                name="tasks"
                value={task.value}
                $kind="row"
                $strike
              >
                <CheckboxCardSlot aria-hidden>
                  <task.icon />
                </CheckboxCardSlot>
                <CheckboxCardLabel $truncate={false}>
                  {task.label}
                </CheckboxCardLabel>
                <CheckboxCardCheck />
              </CheckboxCard>
            ))}
          </ak.CheckboxProvider>
        </CheckboxList>
      </CheckboxGroup>
    </Frame>
  );
}
