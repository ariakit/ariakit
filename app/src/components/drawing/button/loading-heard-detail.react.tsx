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
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Code } from "@ariakit/ui/components/code.ariakit.react";
import { DownloadIcon, LoaderCircleIcon, XIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { HeardRow, HeardRows } from "../heard-rows.react.tsx";

/** Long enough to read the line of the button while it loads. */
const DURATION = 4000;

type Status = "idle" | "pending" | "done";

/** Plays the part of a request to a server. */
function useRequest() {
  const [status, setStatus] = useState<Status>("idle");
  useEffect(() => {
    if (status !== "pending") return;
    const timeout = setTimeout(() => setStatus("done"), DURATION);
    return () => clearTimeout(timeout);
  }, [status]);
  const start = () => setStatus("pending");
  return [status, start] as const;
}

const saveMessages = {
  idle: "",
  pending: "Saving your profile",
  done: "Your profile is saved",
};

function SaveButton() {
  const [status, save] = useRequest();
  const pending = status === "pending";
  return (
    <div>
      <Button $border disabled={pending} accessibleWhenDisabled onClick={save}>
        <ButtonLabel $stack>
          <span data-show={!pending}>Save</span>
          <span data-show={pending}>Saving…</span>
        </ButtonLabel>
      </Button>
      <p role="status" className="sr-only">
        {saveMessages[status]}
      </p>
    </div>
  );
}

function SubscribeButton() {
  const [status, subscribe] = useRequest();
  const pending = status === "pending";
  return (
    <Button
      $border
      disabled={pending}
      accessibleWhenDisabled
      onClick={subscribe}
    >
      <ButtonLabel $stack>
        <span data-show={!pending}>Subscribe</span>
        <span data-show={pending} className="items-center">
          <LoaderCircleIcon
            aria-hidden
            className="size-[1.25em] motion-safe:animate-spin"
          />
          <span className="sr-only">Subscribing…</span>
        </span>
      </ButtonLabel>
    </Button>
  );
}

function DownloadButton() {
  const [percent, setPercent] = useState<number | null>(null);
  const downloading = percent != null;

  useEffect(() => {
    if (!downloading) return;
    const interval = setInterval(() => {
      setPercent((percent) => {
        if (percent == null) return null;
        return percent < 100 ? percent + 1 : null;
      });
    }, 100);
    return () => clearInterval(interval);
  }, [downloading]);

  const quarter = Math.floor((percent ?? 0) / 25) * 25;
  return (
    <Button
      $border
      aria-description={downloading ? `${quarter}% downloaded` : "128 MB"}
      onClick={() => setPercent(downloading ? null : 0)}
    >
      <ButtonSlot $stack aria-hidden>
        <DownloadIcon data-show={!downloading} />
        <XIcon data-show={downloading} />
      </ButtonSlot>
      <ButtonLabel $stack>
        <span data-show={!downloading}>Update</span>
        <span data-show={downloading}>Cancel</span>
      </ButtonLabel>
      <ButtonSlot
        $kind="text"
        $stack
        aria-hidden
        className="ak-ink-70 font-normal tabular-nums"
      >
        <span data-show={!downloading}>128 MB</span>
        <span data-show={downloading}>{percent ?? 0}%</span>
      </ButtonSlot>
    </Button>
  );
}

export default function ButtonLoadingHeardDetail() {
  return (
    <HeardRows
      label="What a screen reader reads for a button that loads"
      width="11rem"
    >
      <HeardRow
        element={<SaveButton />}
        selector={["button", "[role=status]"]}
        longest={[
          { name: "Saving…", role: "button", states: ["unavailable"] },
          { role: "status", states: [saveMessages.done] },
        ]}
      >
        The button keeps the focus while it’s disabled, and a hidden status says
        how it went.
      </HeardRow>
      <HeardRow
        element={<SubscribeButton />}
        selector="button"
        longest={{
          name: "Subscribing…",
          role: "button",
          states: ["unavailable"],
        }}
      >
        A spinner has no name, so the button has visually hidden text beside it.
        The result needs a status too, as for Save.
      </HeardRow>
      <HeardRow
        element={<DownloadButton />}
        selector="button"
        longest={{
          name: "Cancel",
          role: "button",
          states: ["100% downloaded"],
        }}
      >
        The percentage is in <Code>aria-description</Code>. It changes only at
        each quarter, so it doesn’t interrupt people all the time. Add a status
        that says only the start and the end.
      </HeardRow>
    </HeardRows>
  );
}
