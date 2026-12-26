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
import { cx } from "clava";
import { CheckIcon, CopyIcon, EyeIcon, XIcon } from "lucide-react";
import { useEffect, useState } from "react";

const FEEDBACK_DURATION = 2000;

const feedbackLabels = { copied: "Copied", failed: "Couldn't copy" };
const feedbackIcons = { copied: CheckIcon, failed: XIcon };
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
  const Icon = feedback && feedbackIcons[feedback];
  return (
    <Button
      {...props}
      {...(feedback && { $layer: feedbackLayers[feedback], $ink: undefined })}
    >
      {/* The result covers the label, so the button keeps its width. Only the
          one that shows names it. */}
      <ButtonSlot aria-hidden className={cx(feedback && "invisible")}>
        {open ? <EyeIcon /> : <CopyIcon />}
      </ButtonSlot>
      <ButtonLabel
        $truncate={false}
        className={cx(
          "grid text-start *:[grid-area:1/1]",
          feedback && "invisible",
          labelClassName,
        )}
      >
        <span className={cx((open || feedback) && "invisible")}>
          Copy prompt
        </span>
        {open != null && (
          <span className={cx((!open || feedback) && "invisible")}>
            Show preview
          </span>
        )}
      </ButtonLabel>
      {Icon && (
        <span className="ui-slot-frame-floating absolute inset-0 flex items-center justify-center gap-[0.4em]">
          <Icon
            aria-hidden
            className="size-[1.15em] flex-none transition-[scale] duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-safe:starting:scale-0"
          />
          <span className={labelClassName}>{feedbackLabels[feedback]}</span>
        </span>
      )}
    </Button>
  );
}
