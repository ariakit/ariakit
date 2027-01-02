import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  CheckboxField,
  CheckboxGroup,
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

export default function Example() {
  const headingId = useId();
  const emailId = useId();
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
        Invite a teammate
      </Heading>
      <InputField>
        <InputLabel htmlFor={emailId}>Email</InputLabel>
        <Input
          id={emailId}
          type="email"
          name="email"
          placeholder="name@example.com"
        />
      </InputField>
      <CheckboxGroup label="They can">
        <CheckboxList>
          <CheckboxField name="permissions" value="edit" defaultChecked>
            Edit pages
          </CheckboxField>
          <CheckboxField name="permissions" value="publish" defaultChecked>
            Publish changes
          </CheckboxField>
          <CheckboxField name="permissions" value="invite">
            Invite other people
          </CheckboxField>
        </CheckboxList>
      </CheckboxGroup>
      <Button type="submit" $layer="brand">
        Send invite
      </Button>
    </Frame>
  );
}
