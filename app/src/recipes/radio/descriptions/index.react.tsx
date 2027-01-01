import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import {
  Input,
  InputField,
  InputLabel,
} from "@ariakit/ui/components/input.ariakit.react";
import {
  RadioDescription,
  RadioField,
  RadioGroup,
  RadioLabel,
  RadioList,
} from "@ariakit/ui/components/radio.ariakit.react";
import { useId } from "react";

const options = [
  {
    value: "private",
    label: "Only me",
    description: "Nobody else can find the album",
  },
  {
    value: "link",
    label: "People with the link",
    description: "They can open it without an account",
  },
  {
    value: "followers",
    label: "My followers",
    description: "It also shows on your profile",
  },
];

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
      <Heading $level={4} id={headingId}>
        New album
      </Heading>
      <InputField>
        <InputLabel htmlFor={nameId}>Name</InputLabel>
        <Input id={nameId} name="name" defaultValue="Summer in Lisbon" />
      </InputField>
      <RadioGroup label="Who can see it?" defaultValue="link">
        <RadioList>
          {options.map((option) => (
            <RadioField
              key={option.value}
              name="visibility"
              value={option.value}
            >
              <RadioLabel>{option.label}</RadioLabel>
              <RadioDescription>{option.description}</RadioDescription>
            </RadioField>
          ))}
        </RadioList>
      </RadioGroup>
      <Button type="submit" $layer="brand">
        Create album
      </Button>
    </Frame>
  );
}
