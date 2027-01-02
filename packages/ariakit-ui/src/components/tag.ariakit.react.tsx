import * as ak from "@ariakit/react";
import { Tag as AkTag } from "@ariakit/react-components/tag/tag";
import type { TagProps as AkTagProps } from "@ariakit/react-components/tag/tag";
import { TagControl as AkTagControl } from "@ariakit/react-components/tag/tag-control";
import type { TagControlProps as AkTagControlProps } from "@ariakit/react-components/tag/tag-control";
import { TagInput as AkTagInput } from "@ariakit/react-components/tag/tag-input";
import type { TagInputProps as AkTagInputProps } from "@ariakit/react-components/tag/tag-input";
import { TagLabel as AkTagLabel } from "@ariakit/react-components/tag/tag-label";
import type { TagLabelProps as AkTagLabelProps } from "@ariakit/react-components/tag/tag-label";
import { TagList as AkTagList } from "@ariakit/react-components/tag/tag-list";
import type { TagListProps as AkTagListProps } from "@ariakit/react-components/tag/tag-list";
import { TagProvider as AkTagProvider } from "@ariakit/react-components/tag/tag-provider";
import { TagRemove as AkTagRemove } from "@ariakit/react-components/tag/tag-remove";
import type { TagRemoveProps as AkTagRemoveProps } from "@ariakit/react-components/tag/tag-remove";
import type { VariantProps } from "clava";
import { splitProps } from "clava";
import type * as React from "react";
import { createOptionalRender } from "../react-utils/create-render.react.ts";
import {
  tag,
  tagControl,
  tagControlContent,
  tagInput,
  tagLabel,
  tagList,
  tagRemove,
  tagSlot,
  tagText,
} from "../styles/tag.ts";

// The Ariakit tag components are experimental, so they aren't in @ariakit/react
// yet. Keep @ariakit/react-components at the version that @ariakit/react uses,
// so that a combobox and its tags share their state.
export type { TagProviderProps } from "@ariakit/react-components/tag/tag-provider";

/**
 * Shares the values and the text of a tag field with its components. For
 * suggestions, put a `ComboboxProvider` inside it, and the two share the text
 * and the chosen values.
 * @example
 * <TagProvider defaultValues={["travel"]}>
 *   <TagLabel>Keywords</TagLabel>
 *   <TagControl>
 *     <TagList>
 *       <Tag value="travel" />
 *     </TagList>
 *     <TagInput />
 *   </TagControl>
 * </TagProvider>
 */
export const TagProvider = AkTagProvider;

export interface TagLabelProps
  extends AkTagLabelProps, VariantProps<typeof tagLabel> {}

/**
 * The visible label of a tag field. It names the field, the list of tags, and
 * the text input.
 * @example
 * <TagProvider>
 *   <TagLabel>Keywords</TagLabel>
 *   <TagControl>
 *     <TagInput />
 *   </TagControl>
 * </TagProvider>
 */
export function TagLabel(props: TagLabelProps) {
  const [variantProps, rest] = splitProps(props, tagLabel);
  return <AkTagLabel {...tagLabel.jsx(variantProps)} {...rest} />;
}

export interface TagControlProps
  extends
    AkTagControlProps,
    Omit<VariantProps<typeof tagControl>, "$disabled"> {
  /**
   * What goes before the tags, such as an icon in an `InputSlot`. It stays
   * beside the first line of tags.
   */
  start?: React.ReactNode;
}

/**
 * A field that holds a `TagList` and a `TagInput`, and grows with the tags. A
 * press on its surface focuses the input. In a `ComboboxProvider`, pass
 * `render={<PopoverAnchor />}` from `@ariakit/react`, so the popup is as wide
 * as the field and not as the text input.
 * @example
 * <TagControl>
 *   <TagList>
 *     <Tag value="travel" />
 *   </TagList>
 *   <TagInput placeholder="Add a keyword" />
 * </TagControl>
 * @example
 * <TagControl
 *   start={
 *     <InputSlot aria-hidden>
 *       <IconFilter />
 *     </InputSlot>
 *   }
 * >
 *   <TagList>
 *     <Tag value="open" />
 *   </TagList>
 *   <TagInput />
 * </TagControl>
 */
export function TagControl({ start, children, ...props }: TagControlProps) {
  const [variantProps, rest] = splitProps(props, tagControl);
  return (
    <AkTagControl {...tagControl.jsx(variantProps)} {...rest}>
      {start}
      <div {...tagControlContent.jsx()}>{children}</div>
    </AkTagControl>
  );
}

export interface TagListProps
  extends AkTagListProps, VariantProps<typeof tagList> {}

/**
 * The list of the tags in a `TagControl`. Put the `TagInput` after it and not
 * inside, because the list holds only tags.
 * @example
 * <TagList>
 *   {values.map((value) => (
 *     <Tag key={value} value={value} />
 *   ))}
 * </TagList>
 */
export function TagList(props: TagListProps) {
  const [variantProps, rest] = splitProps(props, tagList);
  return <AkTagList {...tagList.jsx(variantProps)} {...rest} />;
}

export interface TagProps extends AkTagProps, VariantProps<typeof tag> {
  /**
   * The mark that removes the tag. Pass an element or `TagRemove` props to
   * change it, or `false` to leave it out. Backspace and Delete still remove
   * the tag then, unless `removeOnKeyPress` is `false`.
   * @default true
   */
  remove?: boolean | React.ReactElement | TagRemoveProps;
}

/**
 * A value in a `TagList`. It shows its `value` when children are omitted, and a
 * mark that removes it. It takes the brand color while it has focus, from the
 * arrow keys or a press, and then Backspace and Delete remove it too. Custom
 * children can use `TagSlot` and `TagText`.
 * @example
 * <Tag value="travel" />
 * @example
 * <Tag value="maya@example.com">
 *   <TagSlot $kind="box">
 *     <Avatar />
 *   </TagSlot>
 *   <TagText>Maya Chen</TagText>
 * </Tag>
 */
export function Tag({ remove = true, ...props }: TagProps) {
  const [variantProps, rest] = splitProps(props, tag);
  const content = rest.children ?? rest.value;
  return (
    <AkTag {...tag.jsx(variantProps)} {...rest}>
      {typeof content === "string" || typeof content === "number" ? (
        <TagText>{content}</TagText>
      ) : (
        content
      )}
      {createOptionalRender(TagRemove, remove === true ? {} : remove)}
    </AkTag>
  );
}

export interface TagTextProps
  extends ak.RoleProps<"span">, VariantProps<typeof tagText> {}

/**
 * The text of a tag, aligned to the height of its capitals. A text that is
 * longer than the field ends with an ellipsis. `Tag` adds it around plain text.
 * @example
 * <Tag value="docs">
 *   <TagSlot aria-hidden>★</TagSlot>
 *   <TagText>Docs</TagText>
 * </Tag>
 */
export function TagText(props: TagTextProps) {
  const [variantProps, rest] = splitProps(props, tagText);
  return <ak.Role.span {...tagText.jsx(variantProps)} {...rest} />;
}

export interface TagSlotProps
  extends ak.RoleProps<"span">, VariantProps<typeof tagSlot> {}

/**
 * An icon, an avatar, or other content beside the text of a tag. Use a `box`
 * slot for an avatar.
 * @example
 * <Tag value="docs">
 *   <TagSlot aria-hidden>★</TagSlot>
 *   <TagText>Docs</TagText>
 * </Tag>
 */
export function TagSlot(props: TagSlotProps) {
  const [variantProps, rest] = splitProps(props, tagSlot);
  return <ak.Role.span {...tagSlot.jsx(variantProps)} {...rest} />;
}

export interface TagRemoveProps
  extends AkTagRemoveProps, VariantProps<typeof tagRemove> {}

/**
 * The mark that removes a tag with a pointer. `Tag` renders one after its
 * children, so pass it, or its props, to the `remove` prop of `Tag` to change
 * it. Screen readers skip it, because the keys remove the tag itself, but on a
 * touch screen it's a button with a name. Children replace the icon. With a
 * fill, such as `$lightnessOffset`, the mark is a box whose corners follow the
 * tag.
 * @example
 * <Tag value="travel" remove={{ $ink: 80 }} />
 * @example
 * <Tag
 *   value="travel"
 *   remove={{ $lightnessOffset: true, children: <IconX aria-hidden /> }}
 * />
 */
export function TagRemove(props: TagRemoveProps) {
  const [variantProps, rest] = splitProps(props, tagRemove);
  return <AkTagRemove {...tagRemove.jsx(variantProps)} {...rest} />;
}

export interface TagInputProps
  extends AkTagInputProps, Omit<VariantProps<typeof tagInput>, "$disabled"> {}

/**
 * The text input of a tag field. A delimiter, such as a comma, turns the text
 * before it into a tag. Backspace at the start of the text removes the last
 * tag, and Left moves to it. For suggestions, pass it to the `render` prop of a
 * `ComboboxInput`.
 * @example
 * <TagControl>
 *   <TagList>
 *     <Tag value="travel" />
 *   </TagList>
 *   <TagInput delimiter="," />
 * </TagControl>
 * @example
 * <ComboboxInput autoSelect render={<TagInput delimiter="," />} />
 */
export function TagInput(props: TagInputProps) {
  const [variantProps, rest] = splitProps(props, tagInput);
  return <AkTagInput {...tagInput.jsx(variantProps)} {...rest} />;
}
