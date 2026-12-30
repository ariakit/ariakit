/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { BoundingBox } from "@ariakit/ui/components/bounding-box.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import {
  Example,
  ExampleGrid,
} from "#app/components/ariakit-ui-example.react.tsx";

export default function BoundingBoxExamples() {
  return (
    <ExampleGrid>
      <Example
        title="Corners"
        description="The squares center on the corners of the outline, past the box."
        code={`<BoundingBox $corners className="absolute inset-0" />`}
      >
        <div className="relative p-4">
          <Text>Ships in two days.</Text>
          <BoundingBox $corners className="absolute inset-0" />
        </div>
      </Example>
      <Example
        title="Edges of a scroll container"
        description="The box is wider than its scroll container. The squares stick to the edges of the container, so they show whole."
        code={`<BoundingBox $corners className="absolute inset-0" />`}
      >
        <div className="w-full overflow-x-auto py-2">
          <div className="relative w-240 p-4">
            <Text>Ships in two days.</Text>
            <BoundingBox $corners className="absolute inset-0" />
          </div>
        </div>
      </Example>
      <Example
        title="Translated parent"
        description="The parent is centered with a translation in a scroll container that is a little wider, as on a narrow screen. Without the translation, the parent would pass the end of the container. The squares stay on the corners."
        code={`<BoundingBox $corners $sticky={false} className="absolute inset-0" />`}
      >
        <div className="relative h-18 w-full overflow-x-auto">
          <div className="absolute top-2 left-1/2 w-[calc(100%-1rem)] -translate-x-1/2 p-4">
            <Text>Ships in two days.</Text>
            <BoundingBox
              $corners
              $sticky={false}
              className="absolute inset-0"
            />
          </div>
        </div>
      </Example>
    </ExampleGrid>
  );
}
