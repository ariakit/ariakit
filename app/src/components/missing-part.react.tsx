/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { ReactNode } from "react";

interface MissingPartProps {
  children?: ReactNode;
  className?: string;
  id?: string;
  /** Code as HTML, which Code Block takes in place of children. */
  html?: string;
  /** The command of each package manager, which the install block takes. */
  commands?: Array<{ html: string }>;
  /** The number that Rolling Number takes in place of children. */
  value?: number;
  format?: Intl.NumberFormatOptions;
}

// The other props are for the part, so an element doesn't know them.
const domProps = /^(?:id|className|children|aria-hidden|data-.*)$/;

/**
 * Takes the place of a component with Ariakit Plus that the site uses, in a
 * checkout without the private folder. It shows only the content.
 */
export function MissingPart({
  html,
  commands,
  value,
  format,
  ...props
}: MissingPartProps) {
  // The install block also starts with the first command.
  const code = html ?? commands?.[0]?.html;
  const entries = Object.entries(props);
  const rest = Object.fromEntries(
    entries.filter(([name]) => domProps.test(name)),
  );
  if (typeof value === "number") {
    const text = new Intl.NumberFormat("en-US", format).format(value);
    return <div {...rest}>{text}</div>;
  }
  if (code == null) return <div {...rest} />;
  return (
    <div {...rest}>
      <pre
        className="overflow-x-auto"
        dangerouslySetInnerHTML={{ __html: code }}
      />
    </div>
  );
}
