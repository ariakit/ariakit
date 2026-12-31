/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { ContrastDrawing } from "#app/components/drawing/contrast.react.tsx";

export default function EdgeContrast() {
  return (
    <ContrastDrawing
      label="The contrast of the edge of a field on a page"
      kind="edge"
      defaultPage={97}
      samples={[
        {
          name: "ak-frame-border",
          tone: "quiet",
          children: (
            <div
              data-sample
              className="ak-layer ak-layer-lighten-6 ak-frame ak-frame-lg/2 ak-frame-border w-full max-w-64 ps-3"
            >
              A card
            </div>
          ),
        },
        {
          name: "ak-frame-border ak-edge-contrast",
          children: (
            <div
              data-sample
              className="ak-layer ak-layer-lighten-6 ak-frame ak-frame-lg/2 ak-frame-border ak-edge-contrast w-full max-w-64 ps-3"
            >
              A field
            </div>
          ),
        },
      ]}
    />
  );
}
