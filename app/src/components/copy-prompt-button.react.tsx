/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { ButtonProps } from "@ariakit/ui/components/button.ariakit.react";
import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { IconCheck, IconCopy, IconEye, IconX } from "@tabler/icons-react";
import type { RefObject } from "react";
import { useEffect, useEffectEvent, useState } from "react";
import type { PlayCopyPromptMotionParams } from "#app/components/copy-prompt-motion.ts";

const FEEDBACK_DURATION = 2000;

const feedbackLabels = { copied: "Copied", failed: "Couldn't copy" };
const feedbackLayers = { copied: "success", failed: "danger" } as const;

export type CopyPromptFeedback = keyof typeof feedbackLabels;

/** What a screen reader says about the result. */
export const copyPromptMessages: Record<CopyPromptFeedback, string> = {
  copied: "Prompt copied",
  failed: "Couldn't copy the prompt",
};

interface CopyPromptResult {
  feedback: CopyPromptFeedback;
  /** Whether it goes from the bar of the card to the panel, which shows it. */
  travels: boolean;
}

export interface CopyPromptParams extends Pick<CopyPromptResult, "travels"> {
  /**
   * For a page that doesn't know yet whether the person can use the prompt. If
   * they can't, nothing is copied.
   */
  allowed?: Promise<boolean>;
}

/**
 * Copies a prompt and keeps the result for a moment. The time starts once a
 * button shows the result. While the person wants the panel, a result that
 * travels waits for it, because the panel can still load.
 */
export function useCopyPrompt(getPrompt: () => string, panelWanted: boolean) {
  // A fresh object restarts the time of the feedback on each copy.
  const [result, setResult] = useState<CopyPromptResult>();
  const travels = panelWanted && !!result?.travels;
  const arrive = () =>
    setResult((result) => result && { ...result, travels: false });
  // A copy that didn't end yet still changes the clipboard, so its result shows
  // after a reset too.
  const reset = () => setResult(undefined);

  useEffect(() => {
    if (!result) return;
    if (travels) return;
    const timeout = setTimeout(() => setResult(undefined), FEEDBACK_DURATION);
    return () => clearTimeout(timeout);
  }, [result, travels]);

  const copy = async ({ travels, allowed }: CopyPromptParams) => {
    try {
      if (!allowed) {
        await navigator.clipboard.writeText(getPrompt());
      } else {
        // Safari only copies in the press itself, so the clipboard waits for
        // the answer, and not this function.
        const text = allowed.then((allowed) => {
          if (!allowed) throw new Error("The person can't use the prompt");
          return new Blob([getPrompt()], { type: "text/plain" });
        });
        // The refusal isn't an error of the page.
        text.catch(() => {});
        await navigator.clipboard.write([
          new ClipboardItem({ "text/plain": text }),
        ]);
      }
      setResult({ feedback: "copied", travels });
    } catch {
      if (allowed && !(await allowed)) return;
      setResult({ feedback: "failed", travels });
    }
  };

  return { feedback: result?.feedback, travels, copy, arrive, reset };
}

export interface PromptArrivalParams {
  /** The button that copied the prompt, while its result is on the way. */
  sourceRef: RefObject<HTMLElement | null> | null;
  /** The button that shows the result once it arrives. */
  targetRef: RefObject<HTMLElement | null>;
  feedback?: CopyPromptFeedback;
  /** Shows the way of a prompt that was copied. */
  play: (params: PlayCopyPromptMotionParams) => Promise<void>;
  onArrive: () => void;
}

/**
 * Brings the result of a copy from one button to another. A failed copy, or one
 * without a button to go to, arrives at once.
 */
export function usePromptArrival({
  sourceRef,
  targetRef,
  feedback,
  play,
  onArrive,
}: PromptArrivalParams) {
  const arrive = useEffectEvent(onArrive);
  useEffect(() => {
    if (!sourceRef) return;
    const controller = new AbortController();
    const { signal } = controller;
    const travel = async () => {
      const [from, to] = [sourceRef.current, targetRef.current];
      if (from && to && feedback === "copied") {
        await play({ from, to, signal });
      }
      if (signal.aborted) return;
      arrive();
    };
    void travel();
    return () => controller.abort();
  }, [sourceRef, targetRef, feedback, play]);
}

export interface CopyPromptButtonProps extends Omit<
  ButtonProps,
  "recipe" | "children"
> {
  feedback?: CopyPromptFeedback;
  /**
   * Whether the panel of the card is open. The button in the bar of the card
   * then goes back to the preview, and it keeps its width.
   */
  open?: boolean;
  /** Hides the label from the screen where the button has no room for it. */
  labelClassName?: string;
}

/**
 * The button that copies the prompt of an example. The color of the result
 * fills it, because a new icon and a new word alone are easy to miss. See
 * `useCopyPrompt`.
 */
export function CopyPromptButton({
  feedback,
  open,
  labelClassName,
  ...props
}: CopyPromptButtonProps) {
  return (
    <Button
      {...props}
      {...(feedback && { $layer: feedbackLayers[feedback], $ink: undefined })}
    >
      <ButtonSlot $stack aria-hidden>
        <IconCopy data-show={!open && !feedback} />
        {open != null && <IconEye data-show={open && !feedback} />}
        <IconCheck data-show={feedback === "copied"} />
        <IconX data-show={feedback === "failed"} />
      </ButtonSlot>
      {/* All labels are always there, so the button keeps its width. Only the
          one that shows names it. */}
      <ButtonLabel $stack className={labelClassName}>
        <span data-show={!open && !feedback}>Copy prompt</span>
        {open != null && (
          <span data-show={open && !feedback}>Show preview</span>
        )}
        <span data-show={feedback === "copied"}>{feedbackLabels.copied}</span>
        <span data-show={feedback === "failed"}>{feedbackLabels.failed}</span>
      </ButtonLabel>
    </Button>
  );
}
