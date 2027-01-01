/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Slider,
  SliderField,
  SliderLabel,
  SliderValue,
} from "@ariakit/ui/components/slider.ariakit.react";
import { useState } from "react";
import { getPhoto } from "#app/recipes/photos.ts";
import { DoDontDrawing } from "../do-dont.react.tsx";

const format = {
  minimumFractionDigits: 1,
  signDisplay: "exceptZero",
} as const;

interface PhotoEditorProps {
  onPhoto?: boolean;
}

function PhotoEditor({ onPhoto }: PhotoEditorProps) {
  const [exposure, setExposure] = useState(0.2);
  const slider = (
    <Slider
      $thumbSize={6}
      fill={{ $contrast: true }}
      thumb={{ $split: true, $filled: true, $contrast: true }}
    />
  );
  return (
    <Frame
      $lighten
      $border
      $rounded="xl"
      $p={4}
      className="w-72 max-w-full text-sm shadow-sm"
    >
      <SliderField
        min={-2}
        max={2}
        step={0.1}
        value={exposure}
        setValue={setExposure}
        format={format}
        locales="en-US"
      >
        <div className="relative col-span-full mb-2">
          <img
            {...getPhoto("1501785888041-af3ef285b470", 256, 160)}
            alt="A rowing boat on a green lake between steep mountains"
            loading="lazy"
            className="h-40 w-full rounded-lg object-cover"
            // One step of exposure doubles the light.
            style={{ filter: `brightness(${2 ** exposure})` }}
          />
          {onPhoto && (
            <div className="absolute inset-x-4 bottom-4">{slider}</div>
          )}
        </div>
        <SliderLabel>Exposure</SliderLabel>
        <SliderValue />
        {!onPhoto && slider}
      </SliderField>
    </Frame>
  );
}

export default function SliderGapDetail() {
  return (
    <DoDontDrawing
      label="A split slider below a photo, and the same slider on the photo"
      do={{
        text: "Put the slider on a plain surface. The track seems to end before the thumb.",
        children: <PhotoEditor />,
      }}
      dont={{
        text: "Put the slider on a picture. The gap turns into a ring around the thumb.",
        children: <PhotoEditor onPhoto />,
      }}
    />
  );
}
