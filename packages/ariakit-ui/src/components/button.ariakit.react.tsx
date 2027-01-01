import * as ak from "@ariakit/react";
import type { RecipeLike, VariantProps, VariantPropsWithRecipe } from "clava";
import { splitProps } from "clava";
import type * as React from "react";
import {
  appendOptionalChild,
  createOptionalRender,
  prependOptionalSeparator,
} from "../react-utils/create-render.react.ts";
import {
  button,
  buttonBar,
  buttonContent,
  buttonDescription,
  buttonLabel,
  buttonSeparator,
  buttonSlot,
} from "../styles/button.ts";

export type ButtonProps<
  R extends RecipeLike<typeof button, R> = typeof button,
> = ak.ButtonProps &
  VariantPropsWithRecipe<typeof button, R> & {
    /**
     * The recipe applied in place of `button`. It must supply every `button`
     * variant.
     */
    recipe?: R;
    /**
     * A bar that marks the button while checked or current, as `true`, an
     * element, or `ButtonBar` props. Rendered after the children. Children of a
     * `render` element replace it, so pass them to the button instead.
     */
    bar?: boolean | React.ReactElement | ButtonBarProps;
    /**
     * A separator before the button, as `true`, an element, or
     * `ButtonSeparator` props. It renders as a sibling of the button, hidden
     * from assistive technologies. Pass `!!index` when mapping the buttons of a
     * `ButtonGroup` to separate each button from the one before it.
     */
    separator?: boolean | React.ReactElement | ButtonSeparatorProps;
  };

/**
 * A button with shared control styles. Unless it is a segment, with
 * `$kind="segmented"`, it has no pressed look of its own, so a toggle button
 * with `aria-pressed` needs `$selectedInvert`, `$selectedLayer`, or
 * `$selectedOffset`.
 *
 * Set `aria-pressed` to `true` or `false`, and keep the name of a toggle button
 * the same in both states, because `aria-pressed` already says the state. Leave
 * out `aria-pressed` when the name changes, such as from Play to Pause. A
 * button with the name of what it opens, such as Menu, takes `aria-expanded` in
 * its place, and a setting, such as Show sidebar, takes `aria-pressed`. Don't
 * set both. When a visible number changes with the state, such as the likes of
 * a post, leave it out of the name, and give it in `aria-description`.
 * @example
 * <Button>Save changes</Button>
 * @example
 * // A link that stands on its own, outside of a sentence.
 * <Button render={<a href="/signup" />}>Sign up</Button>
 * @example
 * <ButtonGroup aria-label="Edit history">
 *   <Button>Undo</Button>
 *   <Button separator>Redo</Button>
 * </ButtonGroup>
 * @example
 * // An action at the end of a card shows its box at rest, so the box lines up
 * // with the text above it.
 * <Button $lightnessPush>View invoice history</Button>
 */
export function Button<R extends RecipeLike<typeof button, R> = typeof button>({
  recipe,
  $disabled,
  bar,
  separator,
  ...props
}: ButtonProps<R>) {
  const styles = recipe ?? button;
  const [variantProps, rest] = splitProps(props, styles);
  const disabled =
    props.disabled ||
    props["aria-disabled"] === true ||
    props["aria-disabled"] === "true";
  const barElement = createOptionalRender(ButtonBar, bar === true ? {} : bar);
  return prependOptionalSeparator(
    ButtonSeparator,
    separator,
    <ak.Button
      {...styles.jsx({ ...variantProps, $disabled: $disabled ?? disabled })}
      {...rest}
    >
      {appendOptionalChild(props.children, barElement)}
    </ak.Button>,
  );
}

export interface ButtonBarProps
  extends ak.RoleProps<"span">, VariantProps<typeof buttonBar> {}

/**
 * A thin bar that marks a checked or current button. Pass it, or its props, to
 * the `bar` prop of `Button` so it renders as the last child.
 * @example
 * <ButtonGroup aria-label="Views">
 *   <Button render={<a href="/list" />} aria-current="page" bar>
 *     List
 *   </Button>
 *   <Button render={<a href="/grid" />} bar={<ButtonBar $offset="halfway" />}>
 *     Grid
 *   </Button>
 * </ButtonGroup>
 */
export function ButtonBar(props: ButtonBarProps) {
  const [variantProps, rest] = splitProps(props, buttonBar);
  return (
    <ak.Role.span aria-hidden {...buttonBar.jsx(variantProps)} {...rest} />
  );
}

export interface ButtonSeparatorProps
  extends ak.RoleProps<"div">, VariantProps<typeof buttonSeparator> {}

/**
 * A visual divider between grouped buttons. Pass it, or its props, to the
 * `separator` prop of `Button` or `RadioCard` so it renders before the control,
 * hidden from assistive technologies.
 * @example
 * <ButtonGroup aria-label="Edit history">
 *   <Button>Undo</Button>
 *   <Button separator={<ButtonSeparator $kind="slash" />}>Redo</Button>
 * </ButtonGroup>
 */
export function ButtonSeparator(props: ButtonSeparatorProps) {
  const [variantProps, rest] = splitProps(props, buttonSeparator);
  return <ak.Role.div {...buttonSeparator.jsx(variantProps)} {...rest} />;
}

export interface ButtonContentProps
  extends ak.RoleProps<"span">, VariantProps<typeof buttonContent> {}

/**
 * Stacks a button label and description.
 * @example
 * <Button>
 *   <ButtonContent>
 *     <ButtonLabel>Download</ButtonLabel>
 *     <ButtonDescription>PDF document</ButtonDescription>
 *   </ButtonContent>
 * </Button>
 */
export function ButtonContent(props: ButtonContentProps) {
  const [variantProps, rest] = splitProps(props, buttonContent);
  return <ak.Role.span {...buttonContent.jsx(variantProps)} {...rest} />;
}

export interface ButtonLabelProps
  extends ak.RoleProps<"span">, VariantProps<typeof buttonLabel> {
  /**
   * The label text, rendered when `children` is omitted. A current segment
   * shows its label in a heavier weight only when this is set, because the text
   * reserves the heavier width in advance and keeps the segment size. Keep it
   * equal to the visible text of custom `children`.
   */
  text?: string;
}

/**
 * The main text of a button. Truncates to one line by default; set
 * `$truncate={false}` to let it wrap. Set `$stack` to keep the width of a
 * button whose label changes.
 * @example
 * <Button>
 *   <ButtonLabel>Save changes</ButtonLabel>
 * </Button>
 * @example
 * <Button onClick={save}>
 *   <ButtonLabel $stack>
 *     <span data-show={!saved}>Save</span>
 *     <span data-show={saved}>Saved</span>
 *   </ButtonLabel>
 * </Button>
 * @example
 * <ButtonGroup aria-label="Pages" $kind="segmented">
 *   <Button $kind="segmented" render={<a href="/first" aria-current="page" />}>
 *     <ButtonLabel text="First" />
 *   </Button>
 *   <Button $kind="segmented" render={<a href="/second" />}>
 *     <ButtonLabel text="Second" />
 *   </Button>
 * </ButtonGroup>
 */
export function ButtonLabel({
  text,
  children = text,
  ...props
}: ButtonLabelProps) {
  const [variantProps, rest] = splitProps(props, buttonLabel);
  return (
    <ak.Role.span data-text={text} {...buttonLabel.jsx(variantProps)} {...rest}>
      {children}
    </ak.Role.span>
  );
}

export interface ButtonDescriptionProps
  extends ak.RoleProps<"span">, VariantProps<typeof buttonDescription> {}

/**
 * Secondary text below a button label. Truncates to one line by default; set
 * `$truncate={false}` to let it wrap.
 * @example
 * <Button>
 *   <ButtonContent>
 *     <ButtonLabel>Download</ButtonLabel>
 *     <ButtonDescription>PDF document</ButtonDescription>
 *   </ButtonContent>
 * </Button>
 */
export function ButtonDescription(props: ButtonDescriptionProps) {
  const [variantProps, rest] = splitProps(props, buttonDescription);
  return <ak.Role.span {...buttonDescription.jsx(variantProps)} {...rest} />;
}

export interface ButtonSlotProps
  extends ak.RoleProps<"span">, VariantProps<typeof buttonSlot> {}

/**
 * An icon or other content beside a button label. Pass `aria-hidden` when the
 * entire slot is decorative.
 * @example
 * <Button>
 *   <ButtonSlot aria-hidden>+</ButtonSlot>
 *   <ButtonLabel>Add item</ButtonLabel>
 * </Button>
 */
export function ButtonSlot(props: ButtonSlotProps) {
  const [variantProps, rest] = splitProps(props, buttonSlot);
  return <ak.Role.span {...buttonSlot.jsx(variantProps)} {...rest} />;
}
