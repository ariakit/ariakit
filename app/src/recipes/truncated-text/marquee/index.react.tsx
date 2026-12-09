import {
  Button,
  ButtonContent,
  ButtonDescription,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Tooltip } from "@ariakit/ui/components/tooltip.ariakit.react";
import { TruncatedText } from "@ariakit/ui/components/truncated-text.ariakit.react";
import { MusicIcon } from "lucide-react";
import { useId } from "react";

interface Track {
  title: string;
  artist: string;
}

const tracks: Track[] = [
  { title: "Low Tide", artist: "Harbor Lights" },
  {
    title: "Everything We Left Behind in the Summer House by the Lake",
    artist: "Lantern Coast and the Evening Choir",
  },
  { title: "Northbound", artist: "Mira Okafor" },
  {
    title: "A Slow Walk Home Through the Rain After the Last Train",
    artist: "Juniper Street",
  },
];

export default function Example() {
  const headingId = useId();
  return (
    // Drag the corner to make the panel narrower or wider.
    <Frame
      render={<section aria-labelledby={headingId} />}
      $lighten
      $border
      $rounded="xl"
      $p={2}
      className="grid w-64 max-w-full min-w-40 resize-x grid-cols-1 gap-1 overflow-hidden"
    >
      <h2 id={headingId} className="px-2 pt-1 text-sm font-medium">
        Up next
      </h2>
      <ul className="grid grid-cols-1">
        {tracks.map((track) => (
          <li key={track.title} className="grid">
            {/* The texts move while the tooltip would show, in place of its
                popup, which shows them only with reduced motion, when they
                don't move. */}
            <Tooltip
              text={
                <>
                  <strong>{track.title}</strong>
                  <br />
                  {track.artist}
                </>
              }
              placement="right"
              fitViewport
            >
              <Button className="min-w-0 justify-start">
                <ButtonSlot aria-hidden>
                  <MusicIcon />
                </ButtonSlot>
                {/* Both texts move at one speed, so the shorter one stops
                    first. Each fades the ends that it cuts off. */}
                <ButtonContent>
                  <TruncatedText $fade marquee render={<ButtonLabel />}>
                    {track.title}
                  </TruncatedText>
                  <TruncatedText $fade marquee render={<ButtonDescription />}>
                    {track.artist}
                  </TruncatedText>
                </ButtonContent>
              </Button>
            </Tooltip>
          </li>
        ))}
      </ul>
    </Frame>
  );
}
