import { getWindow } from "@ariakit/utils";
import { CheckIcon, CopyIcon, XIcon } from "lucide-react";
import * as React from "react";
import { hasContent } from "../react-utils/create-render.react.ts";
import type { ButtonProps } from "./button.ariakit.react.tsx";
import { Button, ButtonLabel, ButtonSlot } from "./button.ariakit.react.tsx";
import type { TooltipProps } from "./tooltip.ariakit.react.tsx";
import { Tooltip } from "./tooltip.ariakit.react.tsx";

export interface CopyButtonProps extends Omit<ButtonProps, "recipe" | "value"> {
  /**
   * The text to copy. A function runs on each click, for text that only exists
   * at that moment, such as `location.href` or the content of an editor. It
   * must return a string right away, as Safari rejects a copy that waits for a
   * promise. If it throws, the button reports a failed copy.
   */
  value: string | (() => string);
  /**
   * The accessible name and the tooltip of a button without children. The
   * feedback takes their place while it shows.
   * @default "Copy"
   */
  label?: string;
  /**
   * The text that reports a successful copy.
   * @default "Copied"
   */
  copiedLabel?: string;
  /**
   * The text that reports a failed copy, such as when the page isn't in a
   * secure context or the browser denies access to the clipboard.
   * @default "Couldn't copy"
   */
  failedLabel?: string;
  /**
   * How long the feedback stays, in milliseconds. Each copy restarts the time.
   * @default 2000
   */
  feedbackDuration?: number;
  /**
   * Props for the `Tooltip` of a button without children, such as `placement`.
   * A button with children has no tooltip, because its label is visible.
   */
  tooltip?: Omit<TooltipProps, "children" | "text">;
}

/**
 * A button that copies text to the clipboard and reports the result with its
 * icon, its tooltip or label, and its accessible name. Without children, it's
 * an icon button named by `label`. Children become a visible label, and they
 * name the button. The `Button` variants work.
 * @example
 * <CopyButton value="https://ariakit.com" label="Copy link" />
 * @example
 * <CopyButton value="https://ariakit.com">Copy link</CopyButton>
 */
export function CopyButton({
  value,
  label = "Copy",
  copiedLabel = "Copied",
  failedLabel = "Couldn't copy",
  feedbackDuration = 2000,
  tooltip,
  onClick,
  children,
  ...props
}: CopyButtonProps) {
  // A fresh object restarts the full feedback timer even on consecutive copies.
  // The result stays after that time, so its text doesn't change as it leaves.
  const [feedback, setFeedback] = React.useState({
    shown: false,
    failed: false,
  });
  const { shown, failed } = feedback;
  const hasLabel = hasContent(children);
  const feedbackLabel = failed ? failedLabel : copiedLabel;
  const name = shown ? feedbackLabel : label;

  React.useEffect(() => {
    if (!feedback.shown) return;
    const timeout = setTimeout(
      () => setFeedback({ ...feedback, shown: false }),
      feedbackDuration,
    );
    return () => clearTimeout(timeout);
  }, [feedback, feedbackDuration]);

  const copy = async (element: Element) => {
    try {
      const text = typeof value === "function" ? value() : value;
      await getWindow(element).navigator.clipboard.writeText(text);
      setFeedback({ shown: true, failed: false });
    } catch {
      setFeedback({ shown: true, failed: true });
    }
  };

  return (
    <Tooltip {...tooltip} text={hasLabel ? null : name}>
      <Button
        aria-label={hasLabel ? undefined : name}
        {...props}
        onClick={(event) => {
          onClick?.(event);
          if (event.defaultPrevented) return;
          void copy(event.currentTarget);
        }}
      >
        <ButtonSlot $stack aria-hidden>
          <CopyIcon data-show={!shown} />
          <CheckIcon data-show={shown && !failed} />
          <XIcon data-show={shown && failed} />
        </ButtonSlot>
        {hasLabel && (
          // Only the visible label contributes to the accessible name.
          <ButtonLabel $stack>
            <span data-show={!shown}>
              {/* Children with several elements stay one text. */}
              <span>{children}</span>
            </span>
            <span data-show={shown}>{feedbackLabel}</span>
          </ButtonLabel>
        )}
      </Button>
    </Tooltip>
  );
}
