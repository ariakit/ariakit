import * as ak from "@ariakit/react";
import type { VariantProps } from "clava";
import { splitProps } from "clava";
import * as React from "react";
import { createOptionalRender } from "../react-utils/create-render.react.ts";
import {
  DescriptionContext,
  useDescription,
  useDescribedBy,
  useLabelDescription,
} from "../react-utils/use-description.react.ts";
import {
  checkbox,
  checkboxCard,
  checkboxCardCheck,
  checkboxCardContent,
  checkboxCardDescription,
  checkboxCardGrid,
  checkboxCardLabel,
  checkboxCardLabelRow,
  checkboxCardSlot,
  checkboxContent,
  checkboxDescription,
  checkboxField,
  checkboxGroup,
  checkboxGroupDescription,
  checkboxGroupLabel,
  checkboxLabel,
  checkboxList,
} from "../styles/checkbox.ts";

type CheckboxMark = VariantProps<typeof checkbox>["$mark"];

/**
 * Returns the input props that a mark implies. A role prop stays out of the
 * other marks, because an undefined role would remove the role of a non-native
 * checkbox.
 */
function getMarkProps(mark: CheckboxMark, role?: React.AriaRole) {
  if (mark !== "switch") return;
  // Preserve the switch role when the caller passes undefined.
  return { role: role ?? "switch" };
}

export interface CheckboxProps
  extends ak.CheckboxProps, VariantProps<typeof checkbox> {}

/**
 * Native checkbox drawn by CSS. The checked, mixed and disabled looks come from
 * the input's own state, so it works on its own, inside a `CheckboxField` or in
 * a table cell. `checked="mixed"` draws a dash. `$mark="switch"` draws a switch
 * and sets the `switch` role by default.
 * @example
 * <label>
 *   <Checkbox defaultChecked />
 *   Email updates
 * </label>
 */
export function Checkbox(props: CheckboxProps) {
  const [variantProps, rest] = splitProps(props, checkbox);
  return (
    <ak.Checkbox
      {...checkbox.jsx(variantProps)}
      {...rest}
      {...getMarkProps(variantProps.$mark, rest.role)}
    />
  );
}

export interface CheckboxFieldProps
  extends
    ak.CheckboxProps,
    VariantProps<typeof checkboxField>,
    Pick<VariantProps<typeof checkbox>, "$mark"> {}

/**
 * Label row holding a `Checkbox` before its children, which it stacks so a
 * `CheckboxDescription` lands under the `CheckboxLabel`. The label text names
 * the checkbox, and the description describes it before any `aria-describedby`
 * passed to the field. Variant props style the row; every other prop reaches
 * the input, such as `$mark="switch"` to make a switch. With its check mark,
 * the field suits a conventional form, between other fields. In a layout, such
 * as for filters or a list of tasks, use a `CheckboxCard`, also with
 * `$kind="row"`, or a switch. These also work in a conventional form.
 * @example
 * <CheckboxField name="updates">
 *   <CheckboxLabel>Email updates</CheckboxLabel>
 *   <CheckboxDescription>Receive product news.</CheckboxDescription>
 * </CheckboxField>
 * @example
 * // Unlike a `CheckboxCard`, a checked row gets no tinted surface.
 * <CheckboxField name="digest" $mark="switch">
 *   <CheckboxLabel>Weekly digest</CheckboxLabel>
 *   <CheckboxDescription>A summary of team activity.</CheckboxDescription>
 * </CheckboxField>
 */
export function CheckboxField({ children, ...props }: CheckboxFieldProps) {
  const [variantProps, rest] = splitProps(props, checkboxField);
  const { id, describedBy, context } = useLabelDescription(rest);
  // Labels cannot match :disabled, so mirror the input state.
  return (
    <DescriptionContext.Provider value={context}>
      <label
        htmlFor={id}
        {...checkboxField.jsx({
          ...variantProps,
          $disabled: variantProps.$disabled ?? rest.disabled,
        })}
      >
        <Checkbox {...rest} id={id} aria-describedby={describedBy} />
        <span {...checkboxContent.jsx()}>{children}</span>
      </label>
    </DescriptionContext.Provider>
  );
}

export interface CheckboxLabelProps
  extends ak.RoleProps<"span">, VariantProps<typeof checkboxLabel> {}

/**
 * Label text of a `CheckboxField`. Must be nested inside a `CheckboxField`.
 * @example
 * <CheckboxField>
 *   <CheckboxLabel>Email updates</CheckboxLabel>
 * </CheckboxField>
 */
export function CheckboxLabel(props: CheckboxLabelProps) {
  const [variantProps, rest] = splitProps(props, checkboxLabel);
  return <ak.Role.span {...checkboxLabel.jsx(variantProps)} {...rest} />;
}

export interface CheckboxDescriptionProps
  extends ak.RoleProps<"span">, VariantProps<typeof checkboxDescription> {}

/**
 * Secondary text below a `CheckboxField` label. The checkbox takes it as its
 * accessible description, so it stays out of the checkbox's name. A field takes
 * one description; put more secondary text in the same description. A
 * description with its own `id` describes the checkbox only after hydration.
 * The description is hidden from assistive technologies while it describes, so
 * keep links and other interactive content outside the field. Must be nested
 * inside a `CheckboxField`.
 * @example
 * <CheckboxField>
 *   <CheckboxLabel>Email updates</CheckboxLabel>
 *   <CheckboxDescription>Receive product news.</CheckboxDescription>
 * </CheckboxField>
 */
export function CheckboxDescription(props: CheckboxDescriptionProps) {
  const [variantProps, rest] = splitProps(props, checkboxDescription);
  const { id, describes } = useDescription(rest.id);
  // A hidden element still describes the input that references it.
  return (
    <ak.Role.span
      aria-hidden={describes || undefined}
      {...checkboxDescription.jsx(variantProps)}
      {...rest}
      id={id}
    />
  );
}

export interface CheckboxCardProps
  extends
    ak.CheckboxProps,
    VariantProps<typeof checkboxCard>,
    Pick<VariantProps<typeof checkboxCardCheck>, "$mark"> {}

const CheckboxCardMarkContext = React.createContext<CheckboxMark>(undefined);

/**
 * Card-like label wrapping an Ariakit Checkbox kept out of sight, styled from
 * the input's checked, mixed and disabled state. The card's content names the
 * checkbox, and a `CheckboxCardDescription` describes it before any
 * `aria-describedby` passed to the card. `$mark` sets the mark of its
 * `CheckboxCardCheck`, and `$mark="switch"` also sets the `switch` role on the
 * input by default. A checked card gets a tinted surface, so it looks selected.
 * Without a `CheckboxCardCheck`, the edge of the checked card gets a second
 * pixel. With `$kind="row"`, the card has no edge and no surface at rest, for a
 * list that people tick off, and `$strike` draws a line through a done label.
 * For rows of settings inside a card, use `CheckboxField` with
 * `$mark="switch"`.
 * @example
 * <CheckboxCard name="updates">
 *   <CheckboxCardCheck />
 *   <CheckboxCardLabel>Email updates</CheckboxCardLabel>
 * </CheckboxCard>
 * @example
 * <CheckboxList $gap={0}>
 *   <CheckboxCard name="tasks" value="chairs" $kind="row" $strike>
 *     <CheckboxCardCheck />
 *     <CheckboxCardLabel>Set out the chairs</CheckboxCardLabel>
 *   </CheckboxCard>
 * </CheckboxList>
 */
export function CheckboxCard({ children, $mark, ...props }: CheckboxCardProps) {
  const [variantProps, rest] = splitProps(props, checkboxCard);
  const { id, describedBy, context } = useLabelDescription(rest);
  // Labels cannot match :disabled, so mirror the input state.
  return (
    <DescriptionContext.Provider value={context}>
      <label
        htmlFor={id}
        {...checkboxCard.jsx({
          ...variantProps,
          $disabled: variantProps.$disabled ?? rest.disabled,
        })}
      >
        <ak.Checkbox
          {...rest}
          {...getMarkProps($mark, rest.role)}
          id={id}
          aria-describedby={describedBy}
        />
        <CheckboxCardMarkContext.Provider value={$mark}>
          {children}
        </CheckboxCardMarkContext.Provider>
      </label>
    </DescriptionContext.Provider>
  );
}

export interface CheckboxCardCheckProps
  extends
    ak.RoleProps<"span">,
    Omit<VariantProps<typeof checkboxCardCheck>, "$mark"> {
  /**
   * The mark of this check. It takes the `$mark` of its card by default. To
   * draw a switch, set `$mark="switch"` on the card, which owns the input and
   * also sets its role.
   */
  $mark?: Exclude<CheckboxMark, "switch">;
}

/**
 * The drawn check of a card, reflecting the input's state. With `$floating`, it
 * sits on the top-end corner, and shows only while the card is checked. Pass a
 * child element to replace the drawn mark. Must be nested inside a
 * `CheckboxCard`.
 * @example
 * <CheckboxCard defaultChecked>
 *   <CheckboxCardCheck />
 *   <CheckboxCardLabel>Email updates</CheckboxCardLabel>
 * </CheckboxCard>
 */
export function CheckboxCardCheck(props: CheckboxCardCheckProps) {
  const [variantProps, rest] = splitProps(props, checkboxCardCheck);
  const cardMark = React.useContext(CheckboxCardMarkContext);
  // Decorative: the input announces the state.
  return (
    <ak.Role.span
      aria-hidden
      {...checkboxCardCheck.jsx({
        ...variantProps,
        $mark: variantProps.$mark ?? cardMark,
      })}
      {...rest}
    />
  );
}

export interface CheckboxCardSlotProps
  extends ak.RoleProps<"span">, VariantProps<typeof checkboxCardSlot> {}

/**
 * Slot for icons or other adornments. Put a `Badge` in a slot with
 * `$kind="box"`. Must be nested inside a `CheckboxCard`.
 * @example
 * <CheckboxCard>
 *   <CheckboxCardSlot aria-hidden>★</CheckboxCardSlot>
 *   <CheckboxCardLabel>Featured updates</CheckboxCardLabel>
 * </CheckboxCard>
 */
export function CheckboxCardSlot(props: CheckboxCardSlotProps) {
  const [variantProps, rest] = splitProps(props, checkboxCardSlot);
  return <ak.Role.span {...checkboxCardSlot.jsx(variantProps)} {...rest} />;
}

export interface CheckboxCardContentProps
  extends ak.RoleProps<"span">, VariantProps<typeof checkboxCardContent> {}

/**
 * Wrapper that stacks the card's label and description. Must be nested inside a
 * `CheckboxCard`.
 * @example
 * <CheckboxCard>
 *   <CheckboxCardContent>
 *     <CheckboxCardLabel>Email updates</CheckboxCardLabel>
 *     <CheckboxCardDescription>Receive product news.</CheckboxCardDescription>
 *   </CheckboxCardContent>
 * </CheckboxCard>
 */
export function CheckboxCardContent(props: CheckboxCardContentProps) {
  const [variantProps, rest] = splitProps(props, checkboxCardContent);
  return <ak.Role.span {...checkboxCardContent.jsx(variantProps)} {...rest} />;
}

export interface CheckboxCardLabelRowProps
  extends ak.RoleProps<"span">, VariantProps<typeof checkboxCardLabelRow> {}

/**
 * Row that puts the card's label and slots, such as a badge, on one line, so
 * the description takes the full width below them. A slot wraps below the label
 * when the row runs out of room. Must be nested inside a `CheckboxCardContent`.
 * @example
 * <CheckboxCard>
 *   <CheckboxCardContent>
 *     <CheckboxCardLabelRow>
 *       <CheckboxCardLabel>Email updates</CheckboxCardLabel>
 *       <CheckboxCardSlot $kind="box">
 *         <Badge $kind="solid">New</Badge>
 *       </CheckboxCardSlot>
 *     </CheckboxCardLabelRow>
 *     <CheckboxCardDescription>Receive product news.</CheckboxCardDescription>
 *   </CheckboxCardContent>
 * </CheckboxCard>
 */
export function CheckboxCardLabelRow(props: CheckboxCardLabelRowProps) {
  const [variantProps, rest] = splitProps(props, checkboxCardLabelRow);
  return <ak.Role.span {...checkboxCardLabelRow.jsx(variantProps)} {...rest} />;
}

export interface CheckboxCardLabelProps
  extends ak.RoleProps<"span">, VariantProps<typeof checkboxCardLabel> {}

/**
 * Main text of the card. Must be nested inside a `CheckboxCard`. Truncates to
 * one line by default; set `$truncate={false}` to let it wrap.
 * @example
 * <CheckboxCard>
 *   <CheckboxCardLabel>Email updates</CheckboxCardLabel>
 * </CheckboxCard>
 */
export function CheckboxCardLabel(props: CheckboxCardLabelProps) {
  const [variantProps, rest] = splitProps(props, checkboxCardLabel);
  return <ak.Role.span {...checkboxCardLabel.jsx(variantProps)} {...rest} />;
}

export interface CheckboxCardDescriptionProps
  extends ak.RoleProps<"span">, VariantProps<typeof checkboxCardDescription> {}

/**
 * Secondary text below the label. The checkbox takes it as its accessible
 * description, so it stays out of the checkbox's name. A card takes one
 * description, and a description with its own `id` describes the checkbox only
 * after hydration. It is hidden from assistive technologies while it describes,
 * so keep interactive content out of it. Must be nested inside a
 * `CheckboxCard`. Truncates to one line by default; set `$truncate={false}` to
 * let it wrap.
 * @example
 * <CheckboxCard>
 *   <CheckboxCardContent>
 *     <CheckboxCardLabel>Email updates</CheckboxCardLabel>
 *     <CheckboxCardDescription>Receive product news.</CheckboxCardDescription>
 *   </CheckboxCardContent>
 * </CheckboxCard>
 */
export function CheckboxCardDescription(props: CheckboxCardDescriptionProps) {
  const [variantProps, rest] = splitProps(props, checkboxCardDescription);
  const { id, describes } = useDescription(rest.id);
  // A hidden element still describes the input that references it.
  return (
    <ak.Role.span
      aria-hidden={describes || undefined}
      {...checkboxCardDescription.jsx(variantProps)}
      {...rest}
      id={id}
    />
  );
}

export interface CheckboxCardGridProps
  extends ak.RoleProps<"div">, VariantProps<typeof checkboxCardGrid> {}

/**
 * Packs `CheckboxCard`s into equal rows, as many columns as `$minItemSize`
 * allows. Its `$gap` spaces the cards, and the `auto` default takes two thirds
 * of the group gap. It adds no role, so put it in a `CheckboxGroup` to name the
 * cards with a legend.
 * @example
 * <CheckboxGroup label="Notifications">
 *   <CheckboxCardGrid>
 *     <CheckboxCard value="email">Email</CheckboxCard>
 *     <CheckboxCard value="sms">Text message</CheckboxCard>
 *   </CheckboxCardGrid>
 * </CheckboxGroup>
 */
export function CheckboxCardGrid(props: CheckboxCardGridProps) {
  const [variantProps, rest] = splitProps(props, checkboxCardGrid);
  return <ak.Role.div {...checkboxCardGrid.jsx(variantProps)} {...rest} />;
}

export interface CheckboxGroupProps
  extends ak.RoleProps<"fieldset">, VariantProps<typeof checkboxGroup> {
  /**
   * Legend content, a `CheckboxGroupLabel` element, or `CheckboxGroupLabel`
   * props. The legend names the fieldset. An element of another type replaces
   * it and names the group only if it renders a `CheckboxGroupLabel` or a
   * `legend`. Omitted by default; use `aria-label` or `aria-labelledby` to name
   * a group without a visible label.
   */
  label?: React.ReactNode | CheckboxGroupLabelProps;
  /**
   * Description content, a `CheckboxGroupDescription` element, or
   * `CheckboxGroupDescription` props. It goes right after the legend and
   * describes the group before any `aria-describedby` passed to the group. An
   * element of another type replaces it and describes the group only if it
   * renders a `CheckboxGroupDescription`. Omitted by default.
   */
  description?: React.ReactNode | CheckboxGroupDescriptionProps;
}

/**
 * A fieldset that groups `CheckboxField`s or `CheckboxCard`s under a legend
 * with the text style of an `InputLabel`. It stacks its `label`, its
 * `description`, its checkboxes, and an error with the group gap, which `$gap`
 * sets. Set `$gap` in place of a gap class, because the description and the
 * items do not follow a class. Put the checkboxes in a `CheckboxList` or a
 * `CheckboxCardGrid`, whose gap is two thirds of the group gap by default, so
 * the legend stays further from the checkboxes than they are from each other.
 * `disabled` disables every checkbox in it. Each checkbox keeps its own state;
 * wrap them in the `CheckboxProvider` of `@ariakit/react` to share an array
 * value.
 * @example
 * <CheckboxGroup label="Notify me about">
 *   <CheckboxList>
 *     <CheckboxField name="notify" value="comments">Comments</CheckboxField>
 *     <CheckboxField name="notify" value="mentions">Mentions</CheckboxField>
 *   </CheckboxList>
 * </CheckboxGroup>
 */
export function CheckboxGroup({
  label,
  description,
  children,
  ...props
}: CheckboxGroupProps) {
  const [variantProps, rest] = splitProps(props, checkboxGroup);
  const { describedBy, context } = useDescribedBy(rest["aria-describedby"]);
  const labelElement = createOptionalRender(CheckboxGroupLabel, label);
  const descriptionElement = createOptionalRender(
    CheckboxGroupDescription,
    description,
  );
  return (
    <DescriptionContext.Provider value={context}>
      <ak.Role.fieldset
        {...checkboxGroup.jsx(variantProps)}
        {...rest}
        aria-describedby={describedBy}
      >
        {labelElement}
        {descriptionElement}
        {children}
      </ak.Role.fieldset>
    </DescriptionContext.Provider>
  );
}

export interface CheckboxGroupLabelProps
  extends ak.RoleProps<"legend">, VariantProps<typeof checkboxGroupLabel> {}

/**
 * The legend of a `CheckboxGroup`, with the same text style as an `InputLabel`.
 * It names the group as a direct child of the fieldset. The group's `label`
 * prop puts it first.
 * @example
 * <CheckboxGroup
 *   label={<CheckboxGroupLabel $truncate>Notify me about</CheckboxGroupLabel>}
 * >
 *   <CheckboxList>
 *     <CheckboxField name="notify" value="comments">Comments</CheckboxField>
 *   </CheckboxList>
 * </CheckboxGroup>
 */
export function CheckboxGroupLabel(props: CheckboxGroupLabelProps) {
  const [variantProps, rest] = splitProps(props, checkboxGroupLabel);
  return <ak.Role.legend {...checkboxGroupLabel.jsx(variantProps)} {...rest} />;
}

export interface CheckboxGroupDescriptionProps
  extends ak.RoleProps<"div">, VariantProps<typeof checkboxGroupDescription> {}

/**
 * Secondary text of a checkbox group, such as a hint about all of its
 * checkboxes. The group takes it as its accessible description. Right after the
 * legend, it sits close under it. A group takes one description. Must be nested
 * inside a `CheckboxGroup`; its `description` prop puts it after the legend.
 * @example
 * <CheckboxGroup label="Topics" description="Pick up to three.">
 *   <CheckboxList>
 *     <CheckboxField name="topics" value="design">Design</CheckboxField>
 *     <CheckboxField name="topics" value="sales">Sales</CheckboxField>
 *   </CheckboxList>
 * </CheckboxGroup>
 */
export function CheckboxGroupDescription(props: CheckboxGroupDescriptionProps) {
  const [variantProps, rest] = splitProps(props, checkboxGroupDescription);
  const { id } = useDescription(rest.id);
  return (
    <ak.Role.div
      {...checkboxGroupDescription.jsx(variantProps)}
      {...rest}
      id={id}
    />
  );
}

export interface CheckboxListProps
  extends ak.RoleProps<"div">, VariantProps<typeof checkboxList> {}

/**
 * Stacks the `CheckboxField`s or `CheckboxCard`s of a `CheckboxGroup`. Its
 * `$gap` spaces the checkboxes, and the `auto` default takes two thirds of the
 * group gap. Layout classes replace the column, such as to put chips in a row
 * that wraps. It adds no role.
 * @example
 * <CheckboxGroup label="Notify me about">
 *   <CheckboxList>
 *     <CheckboxField name="notify" value="comments">Comments</CheckboxField>
 *     <CheckboxField name="notify" value="mentions">Mentions</CheckboxField>
 *   </CheckboxList>
 * </CheckboxGroup>
 */
export function CheckboxList(props: CheckboxListProps) {
  const [variantProps, rest] = splitProps(props, checkboxList);
  return <ak.Role.div {...checkboxList.jsx(variantProps)} {...rest} />;
}
