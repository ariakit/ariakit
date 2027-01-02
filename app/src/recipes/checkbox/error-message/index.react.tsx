import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { CheckboxField } from "@ariakit/ui/components/checkbox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import {
  Input,
  InputError,
  InputField,
  InputLabel,
} from "@ariakit/ui/components/input.ariakit.react";
import { useId, useRef, useState } from "react";

export default function Example() {
  const id = useId();
  const errorId = `${id}-error`;
  const termsRef = useRef<HTMLInputElement>(null);
  const [agreed, setAgreed] = useState(false);
  // The form starts as if it was sent without the check, to show the error.
  // Start with false in your app.
  const [submitted, setSubmitted] = useState(true);
  const invalid = submitted && !agreed;
  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={5}
      render={
        <form
          aria-labelledby={`${id}-heading`}
          // The error below replaces the message of the browser.
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            setSubmitted(true);
            if (agreed) return;
            termsRef.current?.focus();
          }}
        />
      }
      className="grid w-96 max-w-full gap-5 shadow-lg"
    >
      <Heading $level={4} id={`${id}-heading`}>
        Create your account
      </Heading>
      <InputField>
        <InputLabel htmlFor={`${id}-name`}>Name</InputLabel>
        <Input id={`${id}-name`} name="name" defaultValue="Nora Lindqvist" />
      </InputField>
      <InputField>
        <InputLabel htmlFor={`${id}-email`}>Email</InputLabel>
        <Input
          id={`${id}-email`}
          type="email"
          name="email"
          defaultValue="nora@example.com"
        />
      </InputField>
      <div className="grid gap-2">
        {/* The error describes the checkbox only while it shows. Without an
            error, aria-invalid is false, because Chrome calls an unchecked
            required checkbox invalid when the attribute is missing. */}
        <CheckboxField
          ref={termsRef}
          name="terms"
          required
          checked={agreed}
          onChange={(event) => setAgreed(event.target.checked)}
          aria-invalid={invalid}
          aria-describedby={invalid ? errorId : undefined}
        >
          I agree to the terms of service
        </CheckboxField>
        {/* The error keeps its place while it's hidden, so the button doesn't
            move. */}
        <InputError id={errorId} className={invalid ? undefined : "invisible"}>
          Check the box to create your account.
        </InputError>
      </div>
      <Button type="submit" $layer="brand">
        Create account
      </Button>
    </Frame>
  );
}
