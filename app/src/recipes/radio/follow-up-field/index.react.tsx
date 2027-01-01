import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Heading,
  HeadingDescription,
} from "@ariakit/ui/components/heading.ariakit.react";
import {
  Input,
  InputField,
  InputLabel,
} from "@ariakit/ui/components/input.ariakit.react";
import {
  RadioField,
  RadioGroup,
  RadioList,
} from "@ariakit/ui/components/radio.ariakit.react";
import { useId, useState } from "react";

const reasons = [
  {
    value: "price",
    label: "It costs too much",
    question: "What would be a fair price?",
  },
  {
    value: "feature",
    label: "Something is missing",
    question: "What did you miss?",
  },
  {
    value: "app",
    label: "I use another app now",
    question: "Which app do you use?",
  },
  { value: "other", label: "Another reason", question: "What happened?" },
];

export default function Example() {
  const id = useId();
  const [reason, setReason] = useState<string | number | null>(null);
  // Each question keeps its own answer. A text from before the first choice
  // stays in the field until the question has an answer.
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const key = String(reason ?? "none");
  const question = reasons.find((item) => item.value === reason)?.question;
  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={5}
      render={
        <form
          aria-labelledby={`${id}-heading`}
          onSubmit={(event) => event.preventDefault()}
        />
      }
      className="grid w-96 max-w-full gap-5 shadow-lg"
    >
      <div className="grid gap-1">
        <Heading $level={4} id={`${id}-heading`}>
          Cancel your plan
        </Heading>
        <HeadingDescription className="text-sm">
          You can use it until June 30.
        </HeadingDescription>
      </div>
      <RadioGroup
        label="Why are you leaving?"
        value={reason}
        setValue={setReason}
      >
        <RadioList>
          {reasons.map((item) => (
            <RadioField key={item.value} name="reason" value={item.value}>
              {item.label}
            </RadioField>
          ))}
        </RadioList>
      </RadioGroup>
      {/* The field comes after the group, because the arrow keys would skip it
          in there. It's always in its place, so the buttons don't move. */}
      <InputField>
        <InputLabel htmlFor={`${id}-answer`}>
          {question ?? "Anything we should know?"}
        </InputLabel>
        <Input
          id={`${id}-answer`}
          name="answer"
          placeholder="Optional"
          value={answers[key] ?? answers.none ?? ""}
          onChange={(event) =>
            setAnswers({ ...answers, [key]: event.target.value })
          }
        />
      </InputField>
      <div className="grid grid-cols-2 gap-2">
        <Button $lightnessPush>Keep my plan</Button>
        <Button type="submit" $layer="danger" disabled={reason == null}>
          Cancel plan
        </Button>
      </div>
    </Frame>
  );
}
