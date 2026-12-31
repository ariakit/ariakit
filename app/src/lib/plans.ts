/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { License } from "./license.ts";
import { TEAM_SIZE } from "./license.ts";

/** What a person can get: the free parts of Ariakit, or a license. */
export type PlanName = "free" | License;

export interface Plan {
  name: string;
  /** The people that it is for. */
  detail: string;
  /** The plan that it has too. */
  before?: string;
  items: string[];
}

export const plans: Record<PlanName, Plan> = {
  free: {
    name: "Free",
    detail: "For everyone",
    items: [
      "Ariakit Components",
      "Ariakit Styles",
      "Free examples and UI components",
      "Command line",
      "MIT license",
    ],
  },
  personal: {
    name: "Personal",
    detail: "For you",
    before: "All of Free, and",
    items: [
      "The code of every example",
      "All UI components",
      "MCP server for your agent",
      "Design rules for your agent",
    ],
  },
  team: {
    name: "Team",
    detail: `Up to ${TEAM_SIZE} people`,
    before: "All of Personal, and",
    items: [
      `Seats for ${TEAM_SIZE} people`,
      "Add and remove people at any time",
    ],
  },
};
