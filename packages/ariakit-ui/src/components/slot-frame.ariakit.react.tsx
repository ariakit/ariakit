import * as ak from "@ariakit/react";
import type { VariantProps } from "clava";
import { splitProps } from "clava";
import {
  slotFrame,
  slotFrameContent,
  slotFrameSlot,
  slotFrameText,
} from "../styles/slot-frame.ts";

export interface SlotFrameProps
  extends ak.RoleProps<"div">, VariantProps<typeof slotFrame> {}

/**
 * Renders a static row of slots and text, such as a logo or a title with an
 * icon. Its gaps and the margins of its slots follow its padding, so an icon
 * sits as far from the side as from the top, like the icon of a button with the
 * same padding.
 * @example
 * <SlotFrame $p={2} className="font-semibold">
 *   <SlotFrameSlot>
 *     <IconBook aria-hidden />
 *   </SlotFrameSlot>
 *   <SlotFrameText>Field Notes</SlotFrameText>
 * </SlotFrame>
 */
export function SlotFrame(props: SlotFrameProps) {
  const [variantProps, rest] = splitProps(props, slotFrame);
  return <ak.Role.div {...slotFrame.jsx(variantProps)} {...rest} />;
}

export interface SlotFrameSlotProps
  extends ak.RoleProps<"span">, VariantProps<typeof slotFrameSlot> {}

/**
 * An icon or other content beside the text of a `SlotFrame`. Pass `aria-hidden`
 * when the slot is decorative.
 * @example
 * <SlotFrame $p={2}>
 *   <SlotFrameSlot aria-hidden>
 *     <IconHexagon />
 *   </SlotFrameSlot>
 *   <SlotFrameText>Acme</SlotFrameText>
 * </SlotFrame>
 */
export function SlotFrameSlot(props: SlotFrameSlotProps) {
  const [variantProps, rest] = splitProps(props, slotFrameSlot);
  return <ak.Role.span {...slotFrameSlot.jsx(variantProps)} {...rest} />;
}

export interface SlotFrameContentProps
  extends ak.RoleProps<"div">, VariantProps<typeof slotFrameContent> {}

/**
 * Stacks the text of a `SlotFrame`, such as a name and a description. It fills
 * the free space in the row, so the slots after it sit at the end, and it
 * spaces the lines with the gaps of the frame. Give a slot beside two lines
 * `$rowSpan={2}`.
 * @example
 * <SlotFrame $p="none">
 *   <SlotFrameSlot $kind="box" $rowSpan={2}>
 *     <Avatar>MC</Avatar>
 *   </SlotFrameSlot>
 *   <SlotFrameContent>
 *     <SlotFrameText>Maya Chen</SlotFrameText>
 *     <SlotFrameText $size="sm" $ink={70}>@maya</SlotFrameText>
 *   </SlotFrameContent>
 * </SlotFrame>
 */
export function SlotFrameContent(props: SlotFrameContentProps) {
  const [variantProps, rest] = splitProps(props, slotFrameContent);
  return <ak.Role.div {...slotFrameContent.jsx(variantProps)} {...rest} />;
}

export interface SlotFrameTextProps
  extends ak.RoleProps<"span">, VariantProps<typeof slotFrameText> {}

/**
 * The text of a `SlotFrame`. Use `$truncate` to keep it on one line, `$grow` to
 * push the slots after it to the end of the row, and `$stack` to keep the width
 * when the text changes.
 * @example
 * <SlotFrame $p={2}>
 *   <SlotFrameText $truncate $grow>Field Notes</SlotFrameText>
 * </SlotFrame>
 * @example
 * <SlotFrame $p={2}>
 *   <SlotFrameText $stack>
 *     <span data-show={!saved}>Save</span>
 *     <span data-show={saved}>Saved</span>
 *   </SlotFrameText>
 * </SlotFrame>
 */
export function SlotFrameText(props: SlotFrameTextProps) {
  const [variantProps, rest] = splitProps(props, slotFrameText);
  return <ak.Role.span {...slotFrameText.jsx(variantProps)} {...rest} />;
}
