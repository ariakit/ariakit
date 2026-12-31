/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Input, InputField } from "@ariakit/ui/components/input.ariakit.react";
import type { ReactNode } from "react";
import { ContrastDrawing } from "../contrast.react.tsx";

function Field({ children }: { children: ReactNode }) {
  return <InputField className="w-full max-w-64">{children}</InputField>;
}

export default function EdgeDetail() {
  return (
    <ContrastDrawing
      label="The contrast of the edges of text fields with the page"
      kind="edge"
      defaultPage={97}
      samples={[
        {
          name: "<Input />",
          tone: "guide",
          children: (
            <Field>
              <Input
                data-sample
                aria-label="Field with the default edge"
                defaultValue="Neutral"
              />
            </Field>
          ),
        },
        {
          name: "$edge=“warning”",
          children: (
            <Field>
              <Input
                data-sample
                aria-label="Field with a warning edge"
                defaultValue="Warning"
                $edge="warning"
              />
            </Field>
          ),
        },
        {
          name: "$edgeContrast={false}",
          tone: "quiet",
          children: (
            <Field>
              <Input
                data-sample
                aria-label="Field without enough contrast"
                defaultValue="Quiet"
                $edgeContrast={false}
              />
            </Field>
          ),
        },
      ]}
    />
  );
}
