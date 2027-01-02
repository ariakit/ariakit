import { List, ListItem } from "@ariakit/ui/components/list.ariakit.react";
import {
  IconCreditCard,
  IconHome,
  IconPackage,
  IconTruck,
} from "@tabler/icons-react";

const stages = [
  {
    label: "Confirmed",
    time: "Mon 9:12",
    icon: <IconCreditCard aria-hidden />,
  },
  { label: "Packed", time: "Mon 16:40", icon: <IconPackage aria-hidden /> },
  { label: "On its way", time: "Today", icon: <IconTruck aria-hidden /> },
  { label: "Delivered", time: "Expected Thu", icon: <IconHome aria-hidden /> },
];

const currentIndex = 2;

export default function Example() {
  return (
    // The list cannot query its own width, so the wrapper is the container.
    <div className="@container/steps w-[32rem] max-w-full">
      {/* The stages go in a row when the container has room for four columns,
          and in a column when it is narrower. */}
      <List
        $layout="var(--steps-layout)"
        $marker="icon"
        $markerSize={10}
        $guide
        $gap={0.25}
        $itemGap={1}
        className="[--steps-layout:vertical] @md/steps:[--steps-layout:horizontal]"
      >
        {stages.map((stage, index) => {
          const done = index < currentIndex;
          const current = index === currentIndex;
          return (
            // A done stage shows a check on a neutral marker, so the brand
            // marker of the current stage stands out.
            <ListItem
              key={stage.label}
              icon={done ? undefined : stage.icon}
              checked={done || undefined}
              marker={
                current
                  ? { $layer: "brand", $contrast: true }
                  : { $layer: true }
              }
              aria-current={current ? "step" : undefined}
              $disabled={index > currentIndex}
            >
              <p className="font-medium">{stage.label}</p>
              <p className="ak-ink-80 text-sm">{stage.time}</p>
            </ListItem>
          );
        })}
      </List>
    </div>
  );
}
