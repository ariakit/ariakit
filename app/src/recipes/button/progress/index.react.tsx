import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { ProgressCircular } from "@ariakit/ui/components/progress.ariakit.react";
import { IconDownload, IconFolderOpen } from "@tabler/icons-react";
import { getPhoto } from "../../photos.ts";
import { useDownload } from "../use-download.react.ts";

const messages = {
  idle: "",
  downloading: "Downloading the video",
  done: "The video is ready",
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
      $p={4}
      $gap="auto"
      className="flex w-[30rem] max-w-full flex-wrap items-center shadow-sm"
    >
      <div className="flex min-w-0 flex-1 basis-44 items-center gap-3">
        <Frame
          $p="none"
          $rounded="lg"
          render={
            <img {...getPhoto("1470071459604-3b5ec3a7fe05", 72, 44)} alt="" />
          }
          className="h-11 w-18 shrink-0 object-cover"
        />
        <div className="min-w-0">
          <p className="truncate font-medium">Isle of Skye.mp4</p>
          <p className="ak-ink-70 truncate text-sm">4 minutes, 1080p</p>
        </div>
      </div>
      <Button
        $lightnessPush
        aria-description={downloading ? `${quarter}% downloaded` : "128 MB"}
        onClick={() => {
          // An app would open the file here.
          if (status === "done") return;
          if (downloading) return cancel();
          start();
        }}
      >
        <ButtonSlot $stack aria-hidden>
          <IconDownload data-show={status === "idle"} />
          <ProgressCircular
            data-show={downloading}
            value={percent / 100}
            render={<span />}
            $thickness={0.5}
            // The ring moves for as long as one step takes, so it keeps up with
            // the percentage.
            fill={{
              render: <span />,
              className: "ease-linear motion-safe:duration-150",
            }}
          />
          <IconFolderOpen data-show={status === "done"} />
        </ButtonSlot>
        <ButtonLabel $stack>
          <span data-show={status === "idle"}>Download</span>
          <span data-show={downloading}>Cancel</span>
          <span data-show={status === "done"}>Open</span>
        </ButtonLabel>
        <ButtonSlot
          $kind="text"
          $stack
          aria-hidden
          className="ak-ink-70 font-normal tabular-nums"
        >
          {/* The size is the longer text, so it sets the width. */}
          <span data-show={!downloading}>128 MB</span>
          <span data-show={downloading}>{percent}%</span>
        </ButtonSlot>
      </Button>
      <p role="status" className="sr-only">
        {messages[status]}
      </p>
    </Frame>
  );
}
