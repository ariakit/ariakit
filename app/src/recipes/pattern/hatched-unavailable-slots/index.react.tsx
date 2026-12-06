import {
  Button,
  ButtonContent,
  ButtonDescription,
  ButtonLabel,
} from "@ariakit/ui/components/button.ariakit.react";
import {
  Heading,
  HeadingLevel,
} from "@ariakit/ui/components/heading.ariakit.react";
import { Pattern } from "@ariakit/ui/components/pattern.ariakit.react";

const slots = [
  { time: "9:00 AM", available: true },
  { time: "9:30 AM", available: false },
  { time: "10:00 AM", available: false },
  { time: "10:30 AM", available: true },
  { time: "11:00 AM", available: true },
  { time: "11:30 AM", available: false },
  { time: "1:00 PM", available: true },
  { time: "1:30 PM", available: true },
];

export default function Example() {
  return (
    <section
      aria-labelledby="slots-title"
      className="grid w-xl max-w-full gap-3"
    >
      <HeadingLevel level={2}>
        <Heading id="slots-title" $level={5}>
          Thursday, May 14
        </Heading>
      </HeadingLevel>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2">
        {slots.map(({ time, available }) => {
          const content = (
            <ButtonContent>
              <ButtonLabel>{time}</ButtonLabel>{" "}
              <ButtonDescription>
                {available ? "Available" : "Unavailable"}
              </ButtonDescription>
            </ButtonContent>
          );
          return (
            <li key={time} className="grid">
              {available ? (
                <Button $border>{content}</Button>
              ) : (
                <Pattern
                  $kind="stripes"
                  $size={2}
                  $opacity={16}
                  render={<Button $border disabled />}
                >
                  {content}
                </Pattern>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
