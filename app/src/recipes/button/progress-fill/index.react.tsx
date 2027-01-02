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
  IconDownload,
  IconRipple,
  IconRotateClockwise,
  IconX,
} from "@tabler/icons-react";
import { useDownload } from "../use-download.react.ts";

const messages = {
  idle: "",
  downloading: "Downloading the update",
  done: "The update is ready",
};

export default function Example() {
  const { status, percent, start, cancel } = useDownload();
  const downloading = status === "downloading";
  // Some screen readers may read each change of a description, so it has few
  // steps.
  const quarter = Math.floor(percent / 25) * 25;
  return (
    <Frame
      $lighten
      $border
      $rounded="2xl"
      $p={5}
      $gap="auto"
      className="grid w-80 max-w-full shadow-sm"
    >
      <div className="flex items-center gap-3">
        <Frame $layer="brand" $rounded="xl" $p={2.5} aria-hidden>
          <IconRipple className="size-7" />
        </Frame>
        <div>
          <HeadingLevel level={3}>
            <Heading $level={4}>Tidepool 3.2</Heading>
          </HeadingLevel>
          <p className="ak-ink-70 text-sm">Released today</p>
        </div>
      </div>
      <List>
        <ListItem>Tide charts work offline</ListItem>
        <ListItem>Alerts before high water</ListItem>
      </List>
      <Button
        $layer="brand"
        // The button gets darker, and the fill brings its color back.
        $darken={downloading ? 1.5 : undefined}
        aria-description={downloading ? `${quarter}% downloaded` : "128 MB"}
        onClick={() => {
          // An app would restart here.
          if (status === "done") return;
          if (downloading) return cancel();
          start();
        }}
        className="relative isolate overflow-clip"
      >
        <ButtonSlot $stack aria-hidden>
          <IconDownload data-show={status === "idle"} />
          <IconX data-show={downloading} />
          <IconRotateClockwise data-show={status === "done"} />
        </ButtonSlot>
        <ButtonLabel $stack $grow>
          <span data-show={status === "idle"}>Update now</span>
          <span data-show={downloading}>Cancel</span>
          <span data-show={status === "done"}>Restart now</span>
        </ButtonLabel>
        {/* The ink utilities keep text readable on the button, but they don't
            know the fill, which is lighter, so this needs more ink. */}
        <ButtonSlot
          $kind="text"
          $stack
          aria-hidden
          className="ak-ink-90 font-normal tabular-nums"
        >
          <span data-show={!downloading}>128 MB</span>
          <span data-show={downloading}>{percent}%</span>
        </ButtonSlot>
        {/* At the end, it would cover the hover color of the button. */}
        {downloading && (
          <Frame
            render={<span />}
            $layer="brand"
            $p="none"
            $rounded="none"
            aria-hidden
            className="absolute inset-y-0 inset-s-0 -z-1 ease-linear motion-safe:transition-[width] motion-safe:duration-150"
            style={{ width: `${percent}%` }}
          />
        )}
      </Button>
      <p role="status" className="sr-only">
        {messages[status]}
      </p>
    </Frame>
  );
}
