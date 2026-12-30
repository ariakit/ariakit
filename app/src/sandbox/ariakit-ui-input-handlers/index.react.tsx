/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import {
  Input,
  InputGroup,
  InputSlot,
} from "@ariakit/ui/components/input.ariakit.react";
import { useState } from "react";

export default function Example() {
  const [status, setStatus] = useState("");
  return (
    <div className="grid gap-4">
      <InputGroup
        onMouseDown={() => setStatus("Copying")}
        onClick={(event) => {
          // A click beside the text only copies the link.
          event.preventDefault();
          setStatus("Copied");
        }}
      >
        <InputSlot>https://</InputSlot>
        <Input aria-label="Invite link" defaultValue="example.com/invite" />
      </InputGroup>
      <p role="status">{status}</p>
    </div>
  );
}
