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
import { useId } from "react";

export default function Example() {
  const headingId = useId();
  const nameId = useId();
  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={5}
      render={
        <form
          aria-labelledby={headingId}
          onSubmit={(event) => event.preventDefault()}
        />
      }
      className="grid w-96 max-w-full gap-5 shadow-lg"
    >
      <div className="grid gap-1">
        <Heading $level={4} id={headingId}>
          Hana turns 30
        </Heading>
        <HeadingDescription className="text-sm">
          Saturday, June 12 at 7 PM, on the roof
        </HeadingDescription>
      </div>
      <InputField>
        <InputLabel htmlFor={nameId}>Your name</InputLabel>
        <Input id={nameId} name="name" autoComplete="name" />
      </InputField>
      <RadioGroup label="Can you come?" defaultValue="yes">
        <RadioList>
          <RadioField name="reply" value="yes">
            Yes, I’ll be there
          </RadioField>
          <RadioField name="reply" value="no">
            No, I can’t make it
          </RadioField>
          <RadioField name="reply" value="maybe">
            I don’t know yet
          </RadioField>
        </RadioList>
      </RadioGroup>
      <Button type="submit" $layer="brand">
        Send reply
      </Button>
    </Frame>
  );
}
