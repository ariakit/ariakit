import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Heading,
  HeadingLevel,
} from "@ariakit/ui/components/heading.ariakit.react";
import {
  Input,
  InputField,
  InputLabel,
} from "@ariakit/ui/components/input.ariakit.react";
import { IconCheck, IconDeviceFloppy, IconLoader2 } from "@tabler/icons-react";
import { useEffect, useId, useState } from "react";

const messages = {
  idle: "",
  saving: "Saving your profile",
  saved: "Your profile is saved",
};

// A timer stands in for a request to a server.
function saveProfile() {
  return new Promise((resolve) => setTimeout(resolve, 1500));
}

export default function Example() {
  const id = useId();
  const [status, setStatus] = useState<keyof typeof messages>("idle");
  const saving = status === "saving";

  useEffect(() => {
    if (status !== "saved") return;
    const timeout = setTimeout(() => setStatus("idle"), 2000);
    return () => clearTimeout(timeout);
  }, [status]);

  return (
    <Frame
      $lighten
      $border
      $rounded="2xl"
      $p={5}
      $gap="auto"
      render={
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            if (saving) return;
            setStatus("saving");
            try {
              await saveProfile();
              setStatus("saved");
            } catch {
              // An app would also show the error.
              setStatus("idle");
            }
          }}
        />
      }
      className="grid w-96 max-w-full shadow-sm"
    >
      <HeadingLevel level={3}>
        <Heading $level={4}>Your profile</Heading>
      </HeadingLevel>
      <InputField>
        <InputLabel htmlFor={`${id}-name`}>Name</InputLabel>
        <Input id={`${id}-name`} defaultValue="Isla Morgan" />
      </InputField>
      <InputField>
        <InputLabel htmlFor={`${id}-location`}>Location</InputLabel>
        <Input id={`${id}-location`} defaultValue="Isle of Skye" />
      </InputField>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="reset">Reset</Button>
        {/* The button keeps the focus while it's disabled. */}
        <Button
          type="submit"
          $layer="brand"
          disabled={saving}
          accessibleWhenDisabled
        >
          <ButtonSlot $stack aria-hidden>
            <IconDeviceFloppy data-show={status === "idle"} />
            <IconLoader2
              data-show={saving}
              className="motion-safe:animate-spin"
            />
            <IconCheck data-show={status === "saved"} />
          </ButtonSlot>
          <ButtonLabel $stack>
            <span data-show={status === "idle"}>Save changes</span>
            <span data-show={saving}>Saving…</span>
            <span data-show={status === "saved"}>Saved</span>
          </ButtonLabel>
        </Button>
      </div>
      <p role="status" className="sr-only">
        {messages[status]}
      </p>
    </Frame>
  );
}
