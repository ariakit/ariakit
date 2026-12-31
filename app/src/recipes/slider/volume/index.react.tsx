import {
  Button,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Slider } from "@ariakit/ui/components/slider.ariakit.react";
import { Volume1, Volume2, VolumeX } from "lucide-react";
import { useState } from "react";

function getVolumeIcon(volume: number) {
  if (volume === 0) return <VolumeX />;
  if (volume < 50) return <Volume1 />;
  return <Volume2 />;
}

export default function Example() {
  const [volume, setVolume] = useState(58);
  // The volume that the button brings back.
  const [lastVolume, setLastVolume] = useState(volume);
  const muted = volume === 0;

  // Call this before a change starts, because a drag to zero passes every small
  // volume on its way.
  const saveVolume = () => {
    if (muted) return;
    setLastVolume(volume);
  };

  return (
    <div className="flex w-[12rem] max-w-full items-center gap-2">
      <Button
        aria-label="Mute"
        aria-pressed={muted}
        $size="sm"
        onClick={() => {
          saveVolume();
          setVolume(muted ? lastVolume : 0);
        }}
      >
        <ButtonSlot>{getVolumeIcon(volume)}</ButtonSlot>
      </Button>
      <Slider
        aria-label="Volume"
        aria-valuetext={`${volume}%`}
        value={volume}
        onPointerDown={saveVolume}
        onKeyDown={(event) => {
          if (event.repeat) return;
          // A key press during a drag is not the start of a change.
          if (event.currentTarget.matches(":active")) return;
          saveVolume();
        }}
        onChange={(event) => setVolume(event.currentTarget.valueAsNumber)}
        thumb={{ $hole: true }}
        track={{ $shape: "wedge" }}
      />
    </div>
  );
}
