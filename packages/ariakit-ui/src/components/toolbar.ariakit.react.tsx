import * as ak from "@ariakit/react";
import type { VariantProps } from "clava";
import { splitProps } from "clava";
import * as React from "react";
import {
  toolbar,
  toolbarGroup,
  toolbarItem,
  toolbarLabel,
  toolbarSeparator,
  toolbarSlot,
} from "../styles/toolbar.ts";

export interface ToolbarProps
  extends ak.ToolbarProps, VariantProps<typeof toolbar> {}

interface ToolbarRootProps extends ak.RoleProps {
  variantProps: VariantProps<typeof toolbar>;
}

function ToolbarRoot({ variantProps, style, ...props }: ToolbarRootProps) {
  // ak.Toolbar sets aria-orientation from the orientation of its own store,
  // which the prop, a store, or a ToolbarProvider can set.
  const vertical = props["aria-orientation"] === "vertical";
  const $layout = variantProps.$layout ?? (vertical ? "vertical" : undefined);
  const recipeProps = toolbar.jsx({ ...variantProps, $layout });
  // ak.Toolbar can add a style of its own, such as pointer-events while it is
  // disabled, which must not replace the style of the recipe.
  return (
    <ak.Role
      {...recipeProps}
      {...props}
      style={{ ...recipeProps.style, ...style }}
    />
  );
}

/**
 * A row of controls with one Tab stop, where the arrow keys move between the
 * items. It is flush by default, so its items line up with the content around
 * it. `$border`, or `$layer` with `$darken`, gives it a surface. `$size` sets
 * the size of the items. With `orientation="vertical"`, the items stack and the
 * Up and Down arrow keys move between them. `$layout="vertical"`, or a store or
 * `ToolbarProvider` with the vertical orientation, does the same.
 * @example
 * <Toolbar aria-label="Formatting">
 *   <ToolbarToggle aria-label="Bold">
 *     <ToolbarSlot><BoldIcon /></ToolbarSlot>
 *   </ToolbarToggle>
 *   <ToolbarSeparator />
 *   <ToolbarItem>
 *     <ToolbarLabel>Insert link</ToolbarLabel>
 *   </ToolbarItem>
 * </Toolbar>
 */
export function Toolbar({ orientation, ...props }: ToolbarProps) {
  const [variantProps, rest] = splitProps(props, toolbar);
  return (
    <ak.Toolbar
      orientation={
        orientation ??
        (variantProps.$layout === "vertical" ? "vertical" : undefined)
      }
      {...rest}
      render={<ToolbarRoot variantProps={variantProps} render={props.render} />}
    />
  );
}

export interface ToolbarItemProps
  extends ak.ToolbarItemProps, VariantProps<typeof toolbarItem> {}

/**
 * A button in a `Toolbar`, or with `render`, another control with the look of a
 * button, such as a menu button. A disabled item leaves the arrow key order
 * unless it has `accessibleWhenDisabled`. An icon-only item needs a name from
 * `aria-label`.
 * @example
 * <ToolbarItem aria-label="Undo" onClick={undo}>
 *   <ToolbarSlot><Undo2Icon /></ToolbarSlot>
 * </ToolbarItem>
 */
export function ToolbarItem(props: ToolbarItemProps) {
  const [variantProps, rest] = splitProps(props, toolbarItem);
  return <ak.ToolbarItem {...toolbarItem.jsx(variantProps)} {...rest} />;
}

export interface ToolbarToggleProps extends ToolbarItemProps {
  /** Whether the toggle is pressed. Use it with `setPressed`. */
  pressed?: boolean;
  /**
   * Whether the toggle is pressed at first, when `pressed` isn't set.
   * @default false
   */
  defaultPressed?: boolean;
  /** Called with the next pressed state when the toggle is clicked. */
  setPressed?: (pressed: boolean) => void;
}

/**
 * A toolbar item that turns a setting on and off, such as Bold. It tells its
 * state with `aria-pressed`, and a click flips it. Keep its name the same in
 * both states. Pass `pressed` and `setPressed` to control the state, or
 * `defaultPressed` to set the first state.
 * @example
 * <ToolbarToggle aria-label="Bold" pressed={bold} setPressed={setBold}>
 *   <ToolbarSlot><BoldIcon /></ToolbarSlot>
 * </ToolbarToggle>
 */
export function ToolbarToggle({
  pressed: pressedProp,
  defaultPressed = false,
  setPressed: setPressedProp,
  ...props
}: ToolbarToggleProps) {
  const [ownPressed, setOwnPressed] = React.useState(defaultPressed);
  const pressed = pressedProp ?? ownPressed;
  const onClickProp = props.onClick;
  const onClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    onClickProp?.(event);
    if (event.defaultPrevented) return;
    setOwnPressed(!pressed);
    setPressedProp?.(!pressed);
  };
  return <ToolbarItem aria-pressed={pressed} {...props} onClick={onClick} />;
}

export interface ToolbarGroupProps
  extends ak.GroupProps, VariantProps<typeof toolbarGroup> {}

/**
 * A named group of items in a `Toolbar`, such as the text styles of an editor.
 * It has no surface of its own, and it stacks its items in a vertical toolbar.
 * Put a `ToolbarSeparator` between two groups.
 * @example
 * <ToolbarGroup aria-label="Text style">
 *   <ToolbarToggle aria-label="Bold" />
 *   <ToolbarToggle aria-label="Italic" />
 * </ToolbarGroup>
 */
export function ToolbarGroup(props: ToolbarGroupProps) {
  const [variantProps, rest] = splitProps(props, toolbarGroup);
  const store = ak.useToolbarContext();
  const orientation = ak.useStoreState(store, "orientation");
  return (
    <ak.Group
      {...toolbarGroup.jsx({
        $layout: orientation === "vertical" ? "vertical" : undefined,
        ...variantProps,
      })}
      {...rest}
    />
  );
}

export interface ToolbarRadioGroupProps
  extends
    Omit<ToolbarGroupProps, "value" | "defaultValue">,
    Pick<
      ak.RadioProviderProps,
      "store" | "value" | "defaultValue" | "setValue"
    > {}

/**
 * A group of `ToolbarRadio` items where one is checked, such as the text
 * alignment of an editor. It has the `radiogroup` role and holds the checked
 * value. Pass `value` and `setValue` to control it, or `defaultValue` to set
 * the first value. The radios stay items of the toolbar: the arrow keys move
 * through them without checking them, Space checks one, and the toolbar keeps
 * one Tab stop.
 * @example
 * <ToolbarRadioGroup aria-label="Alignment" defaultValue="start">
 *   <ToolbarRadio value="start" aria-label="Align left">
 *     <ToolbarSlot><AlignLeftIcon /></ToolbarSlot>
 *   </ToolbarRadio>
 *   <ToolbarRadio value="center" aria-label="Align center">
 *     <ToolbarSlot><AlignCenterIcon /></ToolbarSlot>
 *   </ToolbarRadio>
 * </ToolbarRadioGroup>
 */
export function ToolbarRadioGroup({
  store,
  value,
  defaultValue,
  setValue,
  ...props
}: ToolbarRadioGroupProps) {
  return (
    <ak.RadioProvider
      store={store}
      value={value}
      defaultValue={defaultValue}
      setValue={setValue}
    >
      {/* A plain element: the RadioGroup composite would take the arrow keys
          from the toolbar and add a Tab stop. */}
      <ToolbarGroup role="radiogroup" {...props} />
    </ak.RadioProvider>
  );
}

export interface ToolbarRadioProps
  extends
    Omit<ToolbarItemProps, "value" | "checked">,
    Pick<ak.RadioProps, "value" | "checked"> {}

/**
 * A toolbar item in a `ToolbarRadioGroup` that is checked when the group value
 * is its `value`. It renders a button with the `radio` role. A checked radio
 * stays checked when it's clicked again.
 * @example
 * <ToolbarRadio value="start" aria-label="Align left">
 *   <ToolbarSlot><AlignLeftIcon /></ToolbarSlot>
 * </ToolbarRadio>
 */
export function ToolbarRadio({
  value,
  checked,
  render,
  ...props
}: ToolbarRadioProps) {
  const [variantProps, rest] = splitProps(props, toolbarItem);
  return (
    <ak.ToolbarItem
      {...toolbarItem.jsx(variantProps)}
      {...rest}
      render={
        <ak.Radio
          value={value}
          checked={checked}
          // The radio store keeps its own Tab stop on the checked radio, which
          // can differ from the toolbar's. Only the toolbar's Tab stop applies.
          tabbable
          // Until it mounts, a radio takes an element without a type for a
          // native radio input, so the button would miss its role.
          type={render ? undefined : "button"}
          render={render ?? <button />}
        />
      }
    />
  );
}

export interface ToolbarSeparatorProps
  extends ak.ToolbarSeparatorProps, VariantProps<typeof toolbarSeparator> {}

/**
 * A line between two groups of items in a `Toolbar`. The line is as far from
 * the icon on each side as two icons in a group are from each other. In a
 * vertical toolbar, it is a short horizontal line.
 * @example
 * <Toolbar aria-label="Formatting">
 *   <ToolbarItem aria-label="Undo" />
 *   <ToolbarSeparator />
 *   <ToolbarItem aria-label="Link" />
 * </Toolbar>
 */
export function ToolbarSeparator({
  render = <div />,
  ...props
}: ToolbarSeparatorProps) {
  const [variantProps, rest] = splitProps(props, toolbarSeparator);
  return (
    <ak.ToolbarSeparator
      {...toolbarSeparator.jsx(variantProps)}
      {...rest}
      render={render}
    />
  );
}

export interface ToolbarSlotProps
  extends ak.RoleProps<"span">, VariantProps<typeof toolbarSlot> {}

/**
 * An icon or other content beside the label of a toolbar item.
 * @example
 * <ToolbarItem aria-label="Undo">
 *   <ToolbarSlot><Undo2Icon /></ToolbarSlot>
 * </ToolbarItem>
 */
export function ToolbarSlot(props: ToolbarSlotProps) {
  const [variantProps, rest] = splitProps(props, toolbarSlot);
  return <ak.Role.span {...toolbarSlot.jsx(variantProps)} {...rest} />;
}

export interface ToolbarLabelProps
  extends ak.RoleProps<"span">, VariantProps<typeof toolbarLabel> {
  /**
   * The label text, rendered when `children` is omitted. A pressed or checked
   * item shows its label in a heavier weight only when this is set, because the
   * text reserves the heavier width in advance and keeps the item size.
   */
  text?: string;
}

/**
 * The text of a toolbar item. Truncates to one line by default; set
 * `$truncate={false}` to let it wrap.
 * @example
 * <ToolbarItem>
 *   <ToolbarSlot><ArchiveIcon /></ToolbarSlot>
 *   <ToolbarLabel>Archive</ToolbarLabel>
 * </ToolbarItem>
 */
export function ToolbarLabel({
  text,
  children = text,
  ...props
}: ToolbarLabelProps) {
  const [variantProps, rest] = splitProps(props, toolbarLabel);
  return (
    <ak.Role.span
      data-text={text}
      {...toolbarLabel.jsx(variantProps)}
      {...rest}
    >
      {children}
    </ak.Role.span>
  );
}
