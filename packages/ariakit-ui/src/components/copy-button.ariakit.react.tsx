import { getWindow } from "@ariakit/utils";
import { IconCheck, IconCopy, IconX } from "@tabler/icons-react";
import * as React from "react";
import { hasContent } from "../react-utils/create-render.react.ts";
import type {
  ButtonLabelProps,
  ButtonProps,
  ButtonSlotProps,
} from "./button.ariakit.react.tsx";
import { Button, ButtonLabel, ButtonSlot } from "./button.ariakit.react.tsx";
import type { TooltipProps } from "./tooltip.ariakit.react.tsx";
import { Tooltip } from "./tooltip.ariakit.react.tsx";

interface CopyButtonContextValue {
  /** Whether the feedback of the last copy shows. */
  shown: boolean;
  /** Whether the last copy failed. */
  failed: boolean;
  /** The text that reports the last copy. */
  feedbackLabel?: string;
}

const CopyButtonContext = React.createContext<CopyButtonContextValue>({
  shown: false,
  failed: false,
});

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
  /**
   * Whether the button adds its icon and puts the children in its label. Set
   * `false` to place `CopyButtonIcon` and `CopyButtonLabel` in the children,
   * such as beside a `ButtonSlot` or a `ButtonDescription`. The children then
   * name the button, so always include a `CopyButtonLabel`. Screen readers skip
   * the icon.
   * @default true
   */
  parts?: boolean;
}

/**
 * A button that copies text to the clipboard and reports the result with its
 * icon, its tooltip or label, and its accessible name. Without children, it's
 * an icon button named by `label`. Children become a visible label after the
 * icon, and they name the button. An `aria-label` stays the name after a copy,
 * so screen readers don't get the result from it. The `Button` variants work.
 *
 * To copy from another control, such as the list of a split button, focus and
 * click the copy button with its `ref`, so the result shows in one place.
 * @example
 * <CopyButton value="https://ariakit.com" label="Copy link" />
 * @example
 * <CopyButton value="https://ariakit.com">Copy link</CopyButton>
 * @example
 * <CopyButton value="7F3K-2PLQ" parts={false}>
 *   <ButtonContent>
 *     <CopyButtonLabel>Copy invite code</CopyButtonLabel>
 *     <ButtonDescription>7F3K-2PLQ</ButtonDescription>
 *   </ButtonContent>
 *   <CopyButtonIcon />
 * </CopyButton>
 */
export function CopyButton({
  value,
  label = "Copy",
  copiedLabel = "Copied",
  failedLabel = "Couldn't copy",
  feedbackDuration = 2000,
  tooltip,
  parts = true,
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
  const context = React.useMemo(
    () => ({ shown, failed, feedbackLabel }),
    [shown, failed, feedbackLabel],
  );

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
        <CopyButtonContext.Provider value={context}>
          {parts ? (
            <>
              <CopyButtonIcon />
              {hasLabel && <CopyButtonLabel>{children}</CopyButtonLabel>}
            </>
          ) : (
            children
          )}
        </CopyButtonContext.Provider>
      </Button>
    </Tooltip>
  );
}

export interface CopyButtonIconProps extends Omit<
  ButtonSlotProps,
  "children" | "$stack"
> {}

/**
 * The icon of a `CopyButton`. It changes to a check after a copy and to an X
 * after a failed copy. `CopyButton` adds it before its label. To put it in
 * another place, set `parts={false}` on the button.
 * @example
 * <CopyButton value="https://ariakit.com" parts={false}>
 *   <CopyButtonLabel>Copy link</CopyButtonLabel>
 *   <CopyButtonIcon />
 * </CopyButton>
 */
export function CopyButtonIcon(props: CopyButtonIconProps) {
  const { shown, failed } = React.useContext(CopyButtonContext);
  return (
    <ButtonSlot aria-hidden {...props} $stack>
      <IconCopy data-show={!shown} />
      <IconCheck data-show={shown && !failed} />
      <IconX data-show={shown && failed} />
    </ButtonSlot>
  );
}

export interface CopyButtonLabelProps extends Omit<
  ButtonLabelProps,
  "text" | "$stack"
> {}

/**
 * The text of a `CopyButton` that the feedback replaces after a copy. The
 * longer text sets the width, so the button keeps its size. Only a failed copy
 * can change it, because `failedLabel` takes the place of `copiedLabel` until
 * the next copy. `CopyButton` puts its children in it. To use it beside other
 * elements, set `parts={false}` on the button.
 * @example
 * <CopyButton value="7F3K-2PLQ" parts={false}>
 *   <ButtonContent>
 *     <CopyButtonLabel>Copy invite code</CopyButtonLabel>
 *     <ButtonDescription>7F3K-2PLQ</ButtonDescription>
 *   </ButtonContent>
 *   <CopyButtonIcon />
 * </CopyButton>
 */
export function CopyButtonLabel({ children, ...props }: CopyButtonLabelProps) {
  const { shown, feedbackLabel } = React.useContext(CopyButtonContext);
  return (
    // Only the text that shows contributes to the accessible name.
    <ButtonLabel {...props} $stack>
      <span data-show={!shown}>
        {/* Children with several elements stay one text. */}
        <span>{children}</span>
      </span>
      <span data-show={shown}>{feedbackLabel}</span>
    </ButtonLabel>
  );
}
