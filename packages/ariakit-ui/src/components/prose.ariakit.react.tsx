import * as ak from "@ariakit/react";
import type { VariantProps } from "clava";
import { splitProps } from "clava";
import { prose } from "../styles/prose.ts";

export interface ProseProps
  extends ak.RoleProps<"div">, VariantProps<typeof prose> {}

/**
 * Renders a content container with consistent vertical spacing and styles for
 * paragraphs and strong emphasis. It sets the space around its direct `Heading`
 * children. A child that isn't text, such as a `CodeBlock`, a `Callout`, or a
 * `Table`, gets the leading of a line of its text above and below it, so it
 * sits as far from the text as two paragraphs. A wrapper of text rows, such as
 * a `div`, counts as a box too. A `my-*` class on the child replaces that
 * space, but a frame's `$m` doesn't. After a `Separator`, the separator sets
 * the top space, which only an important margin class, such as `mt-0!`,
 * replaces. As a direct child of a `ShellMainBody`, it can hold a `ShellPopout`
 * or another main band, which takes its own columns of the shell. Such a
 * `Prose` counts as a level of main bands. The text is 1rem, or the text around
 * it inside a `ShellMain` that sets `$size`.
 * @example
 * <Prose>
 *   <p>Create a project to organize your work.</p>
 *   <p>Each project can have <strong>multiple members</strong>.</p>
 * </Prose>
 */
export function Prose(props: ProseProps) {
  const [variantProps, rest] = splitProps(props, prose);
  return <ak.Role.div {...prose.jsx(variantProps)} {...rest} />;
}
