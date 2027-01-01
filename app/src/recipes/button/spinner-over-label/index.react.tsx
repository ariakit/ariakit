import {
  Button,
  ButtonLabel,
} from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Heading,
  HeadingDescription,
  HeadingLevel,
} from "@ariakit/ui/components/heading.ariakit.react";
import {
  Input,
  InputField,
  InputLabel,
} from "@ariakit/ui/components/input.ariakit.react";
import { LoaderCircleIcon } from "lucide-react";
import { useId, useState } from "react";

// A timer stands in for a request to a server.
function subscribe() {
  return new Promise((resolve) => setTimeout(resolve, 1500));
}

export default function Example() {
  const id = useId();
  const [status, setStatus] = useState<"idle" | "pending" | "sent">("idle");
  const pending = status === "pending";
  const sent = status === "sent";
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
            if (pending) return;
            setStatus("pending");
            try {
              await subscribe();
              setStatus("sent");
            } catch {
              // An app would also show the error.
              setStatus("idle");
            }
          }}
        />
      }
      className="flex w-[28rem] max-w-full flex-col shadow-sm"
    >
      <div className="grid gap-1">
        <HeadingLevel level={3}>
          <Heading $level={4}>One letter each month</Heading>
        </HeadingLevel>
        <HeadingDescription>
          New bread recipes, and the ones that failed.
        </HeadingDescription>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <InputField className="min-w-0 flex-1 basis-48">
          <InputLabel htmlFor={id}>Email</InputLabel>
          <Input
            id={id}
            type="email"
            required
            autoComplete="email"
            placeholder="name@example.com"
            defaultValue="marta@example.com"
          />
        </InputField>
        {/* The same border as the field makes both equally tall. */}
        <Button
          type="submit"
          $layer="brand"
          $border
          $borderType="border"
          disabled={pending}
          accessibleWhenDisabled
        >
          <ButtonLabel $stack>
            <span data-show={!pending}>Subscribe</span>
            <span data-show={pending} className="items-center">
              <LoaderCircleIcon
                aria-hidden
                className="size-[1.25em] motion-safe:animate-spin"
              />
              {/* The hidden label no longer names the button. */}
              <span className="sr-only">Subscribing…</span>
            </span>
          </ButtonLabel>
        </Button>
      </div>
      {/* One line takes the place of the other, so the form doesn't move. */}
      <div className="ak-ink-70 text-sm">
        {!sent && <p>You can leave with one click.</p>}
        <p role="status">{sent && "Check your inbox to confirm."}</p>
      </div>
    </Frame>
  );
}
