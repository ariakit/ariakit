/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { TEAM_SIZE } from "#app/lib/license.ts";

export const CONTACT_EMAIL = "contact@ariakit.com";

export interface Question {
  question: string;
  answer: string;
}

export const questions: Question[] = [
  {
    question: "What is free?",
    answer:
      "The Ariakit component library, and every UI component and example without a Plus mark. They have the MIT license.",
  },
  {
    question: "What does Plus add?",
    answer:
      "The code of every example, all UI components and styles, the MCP server, and the design rules for your agent.",
  },
  {
    question: "Is it a subscription?",
    answer: "No. It is a one-time payment with lifetime updates.",
  },
  {
    question: "Can I use it for client work?",
    answer:
      "Yes, in unlimited projects, also for clients and in products that you sell. You cannot resell the examples and components themselves, such as in a template.",
  },
  {
    question: "Which agents does it work with?",
    answer:
      "Claude Code, Codex, VS Code, Grok Build, OpenCode, and other editors that can run an MCP server.",
  },
  {
    question: "How does the Team license work?",
    answer: `You manage the team in your account, with up to ${TEAM_SIZE} people. When someone leaves, you can give the seat to another person.`,
  },
  {
    question: "Can I move from Personal to Team?",
    answer:
      "Yes. What you paid for Personal comes off the price of Team, in the same currency.",
  },
  {
    question: "Can I get a refund?",
    answer: `Yes, in the first 14 days. Send an email with the reason to ${CONTACT_EMAIL}.`,
  },
];
