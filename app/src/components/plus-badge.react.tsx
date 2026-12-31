/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { BadgeProps } from "@ariakit/ui/components/badge.ariakit.react";
import { Badge } from "@ariakit/ui/components/badge.ariakit.react";

/** Marks what needs Ariakit Plus, such as an example or the MCP server. */
export function PlusBadge(props: Omit<BadgeProps, "children">) {
  return (
    <Badge $layer="brand" $lightnessPush={false} $size="xs" $border {...props}>
      Plus
    </Badge>
  );
}
