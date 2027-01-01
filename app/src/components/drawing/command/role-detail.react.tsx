/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import * as ak from "@ariakit/react";
import { ButtonSlot } from "@ariakit/ui/components/button.ariakit.react";
import { badge, badgeLabel } from "@ariakit/ui/styles/badge";
import { button, buttonLabel } from "@ariakit/ui/styles/button";
import { useRef, useState } from "react";
import { Switch } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { HeardBar, HeardLine } from "../heard.react.tsx";
import { readHeard } from "../heard.ts";
import { useMeasure } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

const results = {
  both: "People hear what it is, and whether it’s on.",
  noState: "Without the state, people always hear that the switch is off.",
  noRole:
    "Without the role, people only hear a text. Nothing says that it’s a switch, and the state has no effect.",
};

export default function CommandRoleDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [checked, setChecked] = useState(true);
  const [hasRole, setHasRole] = useState(true);
  const [hasState, setHasState] = useState(true);
  const heard = useMeasure(stageRef, (stage) => {
    const command = stage.querySelector("[data-part=command]");
    return command && readHeard(command);
  });
  const result = !hasRole ? "noRole" : !hasState ? "noState" : "both";
  return (
    <Drawing label="What a screen reader reads for a switch with its role and its state">
      <DrawingBox>
        <Stage ref={stageRef}>
          <div className="flex justify-center px-4 py-12">
            <ak.Command
              data-part="command"
              role={hasRole ? "switch" : undefined}
              aria-checked={hasState ? checked : undefined}
              onClick={() => setChecked(!checked)}
              render={<div />}
              {...button.jsx({ $lightnessPush: true })}
            >
              <span {...buttonLabel.jsx()}>Airplane mode</span>
              <ButtonSlot $kind="box" aria-hidden>
                <span
                  {...badge.jsx({
                    $kind: checked ? "solid" : "tint",
                    className: "w-10 justify-center",
                  })}
                >
                  <span {...badgeLabel.jsx()}>{checked ? "On" : "Off"}</span>
                </span>
              </ButtonSlot>
            </ak.Command>
          </div>
        </Stage>
        <HeardBar>
          <HeardLine heard={heard} />
        </HeardBar>
      </DrawingBox>
      <DrawingControls>
        <div className="flex flex-wrap gap-x-8 gap-y-3">
          <Switch label="role" checked={hasRole} onChange={setHasRole} />
          <Switch
            label="aria-checked"
            checked={hasState}
            onChange={setHasState}
          />
        </div>
        <DrawingStatus texts={Object.values(results)}>
          {results[result]}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}
