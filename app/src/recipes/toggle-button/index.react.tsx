import { ButtonGroup } from "@ariakit/ui/components/button-group.ariakit.react";
import {
  Button,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Slider } from "@ariakit/ui/components/slider.ariakit.react";
import {
  IconArrowsShuffle,
  IconPlayerPauseFilled,
  IconPlayerPlayFilled,
  IconPlayerSkipBack,
  IconPlayerSkipForward,
  IconRepeat,
} from "@tabler/icons-react";
import { useState } from "react";
import { getPhoto } from "../photos.ts";

interface Track {
  title: string;
  artist: string;
  /** The length in seconds. */
  duration: number;
  cover: string;
}

const tracks: Track[] = [
  {
    title: "Paper Lanterns",
    artist: "Halo Parade",
    duration: 214,
    cover: "1557672172-298e090bd0f1",
  },
  {
    title: "Slow Harbor",
    artist: "Nina Vale",
    duration: 187,
    cover: "1518837695005-2083093ee35b",
  },
  {
    title: "Glass Garden",
    artist: "The Low Tides",
    duration: 246,
    cover: "1550684848-fac1c5b4e853",
  },
];

const albumOrder = [0, 1, 2];
const shuffledOrder = [0, 2, 1];

function formatTime(seconds: number) {
  const rest = String(seconds % 60).padStart(2, "0");
  return `${Math.floor(seconds / 60)}:${rest}`;
}

export default function Example() {
  const [shuffle, setShuffle] = useState(true);
  const [repeat, setRepeat] = useState(false);
  // An app would play and pause its audio element with this state.
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [time, setTime] = useState(72);

  const order = shuffle ? shuffledOrder : albumOrder;
  const position = order.indexOf(current);
  // Repeat joins the ends of the queue, so there is always a next track.
  const next = order[position + 1] ?? (repeat ? order[0] : undefined);
  const previous = order[position - 1] ?? (repeat ? order.at(-1) : undefined);

  const track = tracks[current];
  if (!track) return null;
  const nextTrack = next == null ? undefined : tracks[next];

  const goTo = (index = current) => {
    setCurrent(index);
    setTime(0);
  };

  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={4}
      render={<section aria-label="Music player" />}
      className="grid w-80 max-w-full gap-4 shadow-lg"
    >
      <Frame
        $p="none"
        render={<img {...getPhoto(track.cover, 288)} alt="" />}
        className="aspect-square w-full object-cover"
      />
      <div className="grid text-center">
        <p className="truncate text-lg font-semibold">{track.title}</p>
        <p className="ak-ink-70 truncate text-sm">{track.artist}</p>
      </div>
      <div className="grid gap-1">
        <Slider
          aria-label="Position"
          aria-valuetext={`${formatTime(time)} of ${formatTime(track.duration)}`}
          max={track.duration}
          value={time}
          onChange={(event) => setTime(event.currentTarget.valueAsNumber)}
          $thumbSize={3}
          track={{ $thickness: 1 }}
        />
        <div
          aria-hidden
          className="ak-ink-70 flex justify-between text-xs tabular-nums"
        >
          <span>{formatTime(time)}</span>
          <span>{formatTime(track.duration)}</span>
        </div>
      </div>
      <ButtonGroup
        aria-label="Playback"
        $p="none"
        $rounded="full"
        $forceRounded
        className="items-center justify-between"
      >
        <Button
          aria-label="Shuffle"
          aria-pressed={shuffle}
          onClick={() => setShuffle(!shuffle)}
          $selectedInvert
          $rounded="full"
        >
          <ButtonSlot>
            <IconArrowsShuffle aria-hidden />
          </ButtonSlot>
        </Button>
        <Button
          aria-label="Previous"
          disabled={previous == null}
          accessibleWhenDisabled
          onClick={() => goTo(previous)}
          $rounded="full"
        >
          <ButtonSlot>
            <IconPlayerSkipBack aria-hidden />
          </ButtonSlot>
        </Button>
        {/* This button changes its name instead, so it has no aria-pressed. */}
        <Button
          aria-label={playing ? "Pause" : "Play"}
          onClick={() => setPlaying(!playing)}
          $layer="brand"
          $rounded="full"
          $p={3}
        >
          <ButtonSlot $stack>
            <IconPlayerPlayFilled aria-hidden data-show={!playing} />
            <IconPlayerPauseFilled aria-hidden data-show={playing} />
          </ButtonSlot>
        </Button>
        <Button
          aria-label="Next"
          disabled={next == null}
          accessibleWhenDisabled
          onClick={() => goTo(next)}
          $rounded="full"
        >
          <ButtonSlot>
            <IconPlayerSkipForward aria-hidden />
          </ButtonSlot>
        </Button>
        <Button
          aria-label="Repeat"
          aria-pressed={repeat}
          onClick={() => setRepeat(!repeat)}
          $selectedInvert
          $rounded="full"
        >
          <ButtonSlot>
            <IconRepeat aria-hidden />
          </ButtonSlot>
        </Button>
      </ButtonGroup>
      <p className="ak-ink-70 truncate text-center text-xs">
        {nextTrack ? `Next: ${nextTrack.title}` : "End of the queue"}
      </p>
    </Frame>
  );
}
