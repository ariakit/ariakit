import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  CheckboxDescription,
  CheckboxField,
  CheckboxGroup,
  CheckboxLabel,
  CheckboxList,
} from "@ariakit/ui/components/checkbox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import {
  Input,
  InputField,
  InputLabel,
} from "@ariakit/ui/components/input.ariakit.react";
import { useId } from "react";

const options = [
  {
    value: "approval",
    label: "Approve each guest",
    description: "People wait for your yes before they get a ticket",
    checked: true,
  },
  {
    value: "guest-list",
    label: "Show the guest list",
    description: "Guests can see who else is coming",
  },
  {
    value: "plus-one",
    label: "Allow a plus-one",
    description: "Each guest can bring one more person",
    checked: true,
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
        New event
      </Heading>
      <InputField>
        <InputLabel htmlFor={nameId}>Name</InputLabel>
        <Input id={nameId} name="name" defaultValue="Rooftop dinner" />
      </InputField>
      <CheckboxGroup label="Guests">
        <CheckboxList>
          {options.map((option) => (
            <CheckboxField
              key={option.value}
              name="guests"
              value={option.value}
              defaultChecked={option.checked}
            >
              <CheckboxLabel>{option.label}</CheckboxLabel>
              <CheckboxDescription>{option.description}</CheckboxDescription>
            </CheckboxField>
          ))}
        </CheckboxList>
      </CheckboxGroup>
      <Button type="submit" $layer="brand">
        Create event
      </Button>
    </Frame>
  );
}
