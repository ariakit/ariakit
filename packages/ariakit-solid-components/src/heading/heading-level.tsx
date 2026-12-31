import type { JSX } from "@solidjs/web";
import { useContext } from "solid-js";
import { HeadingContext } from "./heading-context.tsx";
import type { HeadingLevels } from "./utils.ts";

/**
 * Sets the heading level for descendants without rendering an HTML element.
 * @see https://ariakit.com/components/heading
 * @example
 * ```jsx
 * <HeadingLevel>
 *   <Heading>Heading 1</Heading>
 *   <HeadingLevel>
 *     <Heading>Heading 2</Heading>
 *   </HeadingLevel>
 * </HeadingLevel>
 * ```
 */
export function HeadingLevel(props: HeadingLevelProps) {
  const contextLevel = useContext(HeadingContext);

  const nextLevel = () =>
    Math.max(
      Math.min(props.level || contextLevel() + 1, 6),
      1,
    ) as HeadingLevels;

  return <HeadingContext value={nextLevel}>{props.children}</HeadingContext>;
}

export interface HeadingLevelProps {
  /**
   * The heading level. By default, increases the parent level by one.
   */
  level?: HeadingLevels;
  children?: JSX.Element;
}
