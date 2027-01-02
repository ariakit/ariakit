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
import { List, ListItem } from "@ariakit/ui/components/list.ariakit.react";
import {
  IconAlertTriangle,
  IconCheck,
  IconFileText,
  IconPhoto,
  IconTable,
  IconTrash,
} from "@tabler/icons-react";
import { useEffect, useState } from "react";

const messages = {
  idle: "3 files",
  confirming: "Press again to confirm",
  deleted: "3 files deleted",
};

export default function Example() {
  const [status, setStatus] = useState<keyof typeof messages>("idle");
  const confirming = status === "confirming";
  const deleted = status === "deleted";

  useEffect(() => {
    if (!confirming) return;
    const timeout = setTimeout(() => setStatus("idle"), 5000);
    return () => clearTimeout(timeout);
  }, [confirming]);

  const cancel = () => {
    if (!confirming) return;
    setStatus("idle");
  };

  return (
    <Frame
      $lighten
      $border
      $rounded="2xl"
      $p={5}
      $gap="auto"
      className="grid w-[26rem] max-w-full shadow-sm"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        {/* The text has a fixed room, so the button stays in its place. */}
        <div className="flex-1 basis-36">
          <HeadingLevel level={3}>
            <Heading $level={4}>Trash</Heading>
          </HeadingLevel>
          <p role="status" className="ak-ink-70 text-sm">
            {messages[status]}
          </p>
        </div>
        <Button
          $layer={confirming ? "danger" : undefined}
          $lightnessPush={!confirming}
          disabled={deleted}
          accessibleWhenDisabled
          onBlur={cancel}
          onKeyDown={(event) => {
            // A held Enter key presses the button again and again.
            if (event.key === "Enter" && event.repeat) event.preventDefault();
            if (event.key === "Escape" && confirming) {
              // Otherwise, a dialog around the button would close too.
              event.preventDefault();
              cancel();
            }
          }}
          onClick={(event) => {
            // The second click of a double click doesn't confirm.
            if (event.detail > 1) return;
            setStatus(confirming ? "deleted" : "confirming");
          }}
        >
          <ButtonSlot $stack aria-hidden>
            <IconTrash data-show={status === "idle"} />
            <IconAlertTriangle data-show={confirming} />
            <IconCheck data-show={deleted} />
          </ButtonSlot>
          <ButtonLabel $stack>
            <span data-show={status === "idle"}>Empty trash</span>
            <span data-show={confirming}>Delete 3 files?</span>
            <span data-show={deleted}>Deleted</span>
          </ButtonLabel>
        </Button>
      </div>
      <div className="relative">
        {/* The hidden list keeps its room, so the card keeps its height. */}
        <List $marker="icon" className={deleted ? "invisible" : undefined}>
          <ListItem icon={<IconFileText aria-hidden />}>
            Old contract.pdf
          </ListItem>
          <ListItem icon={<IconPhoto aria-hidden />}>
            Logo with the wrong blue.png
          </ListItem>
          <ListItem icon={<IconTable aria-hidden />}>
            Budget, first try.csv
          </ListItem>
        </List>
        {deleted && (
          <p className="ak-ink-70 absolute inset-0 grid place-items-center">
            The trash is empty.
          </p>
        )}
      </div>
    </Frame>
  );
}
