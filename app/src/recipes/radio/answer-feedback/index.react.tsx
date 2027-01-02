import { Badge } from "@ariakit/ui/components/badge.ariakit.react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { InputError } from "@ariakit/ui/components/input.ariakit.react";
import { Progress } from "@ariakit/ui/components/progress.ariakit.react";
import {
  RadioCard,
  RadioCardCheck,
  RadioCardContent,
  RadioCardLabel,
  RadioCardSlot,
  RadioGroup,
  RadioList,
} from "@ariakit/ui/components/radio.ariakit.react";
import { IconCircleCheck } from "@tabler/icons-react";
import { useState } from "react";

const options = [
  { value: "mercury", label: "Mercury" },
  { value: "venus", label: "Venus" },
  { value: "mars", label: "Mars" },
  { value: "jupiter", label: "Jupiter" },
];

const correctAnswer = "venus";
const explanation = "Venus takes 243 Earth days to turn once.";

export default function Example() {
  const [answer, setAnswer] = useState<string | number | null>(null);
  const [checked, setChecked] = useState(false);
  const isCorrect = answer === correctAnswer;
  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={5}
      render={<section aria-label="Planets quiz" />}
      className="@container/quiz grid w-[26rem] max-w-full gap-5 shadow-lg"
    >
      <div className="grid gap-2">
        <p className="ak-ink-70 flex justify-between text-sm">
          <span>Planets</span>
          <span>Question 3 of 5</span>
        </p>
        <Progress value={0.6} aria-label="Quiz progress" />
      </div>
      <RadioGroup
        label="Which planet has the longest day?"
        value={answer}
        setValue={setAnswer}
        disabled={checked}
      >
        <RadioList>
          {options.map((option) => (
            <RadioCard key={option.value} value={option.value}>
              <RadioCardCheck />
              <RadioCardContent>
                <RadioCardLabel>{option.label}</RadioCardLabel>
              </RadioCardContent>
              {/* After the check, words mark the answers, so color doesn't
                  do it alone. */}
              {checked && option.value === correctAnswer && (
                <RadioCardSlot $kind="box">
                  <Badge $kind="solid" $layer="success">
                    Correct answer
                  </Badge>
                </RadioCardSlot>
              )}
              {checked && option.value === answer && !isCorrect && (
                <RadioCardSlot $kind="box">
                  <Badge $kind="solid" $layer="danger">
                    Your answer
                  </Badge>
                </RadioCardSlot>
              )}
            </RadioCard>
          ))}
        </RadioList>
      </RadioGroup>
      {/* The feedback has its room from the start, so nothing moves after the
          check. In a narrow card, it's above the button. */}
      <div className="flex flex-col gap-3 @[21rem]/quiz:flex-row @[21rem]/quiz:items-center">
        <div
          role="status"
          className="min-h-14 @[21rem]/quiz:min-w-0 @[21rem]/quiz:flex-1"
        >
          {checked && isCorrect && (
            <Frame
              $layer="success"
              $mix={15}
              $rounded="lg"
              $p={2}
              className="flex items-start gap-2 text-sm"
            >
              {/* The icon matches the size and first-line position of the
                  error icon. */}
              <IconCircleCheck
                aria-hidden
                className="mt-[calc((1lh-1.125em)/2)] size-[1.125em] shrink-0"
              />
              Correct. {explanation}
            </Frame>
          )}
          {checked && !isCorrect && (
            <InputError $layer="danger" $mix={15}>
              Not quite. {explanation}
            </InputError>
          )}
        </div>
        {/* Reuse the same focusable button for checking and restarting so focus
            survives both the action change and the disabled state. */}
        <Button
          $layer={checked ? undefined : "brand"}
          $lightnessPush={checked}
          disabled={!checked && answer == null}
          accessibleWhenDisabled
          onClick={() => {
            if (checked) {
              setAnswer(null);
              setChecked(false);
              return;
            }
            setChecked(true);
          }}
        >
          {checked ? "Try again" : "Check"}
        </Button>
      </div>
    </Frame>
  );
}
