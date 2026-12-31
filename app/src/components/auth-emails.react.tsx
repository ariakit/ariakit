/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { ReactElement, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Body, Container, Head, Html, Link, Preview, Text } from "react-email";
import type { License } from "#app/lib/license.ts";

export interface EmailContent {
  /**
   * Cloudflare's activity log keeps the subject, so it must not hold a code.
   */
  subject: string;
  html: string;
  text: string;
}

interface EmailLayoutProps {
  preview: string;
  children: ReactNode;
}

function EmailLayout({ preview, children }: EmailLayoutProps) {
  return (
    <Html lang="en">
      <Head />
      <Preview>{preview}</Preview>
      <Body style={{ fontFamily: "system-ui, 'Segoe UI', sans-serif" }}>
        <Container>{children}</Container>
      </Body>
    </Html>
  );
}

// The `render` function of React Email also formats the HTML, and the code for
// that is larger than all other code that the emails need.
function renderEmail(element: ReactElement) {
  return `<!doctype html>${renderToStaticMarkup(element)}`;
}

/** What a person does with the code of an email. */
export type CodePurpose = "sign-in" | "password";

export interface CodeEmailParams {
  email: string;
  code: string;
  purpose: CodePurpose;
}

/**
 * The email with a code. The first sign-in of an address also creates its
 * account, and the server treats both the same, so the email does not say which
 * one it was.
 */
export function createCodeEmail({
  email,
  code,
  purpose,
}: CodeEmailParams): EmailContent {
  const intro =
    purpose === "sign-in"
      ? `Enter this code to sign in as ${email}:`
      : `Enter this code to save a new password for ${email}:`;
  const lifetime = "The code works for 10 minutes. Do not give it to anyone.";
  const ignore = "If you did not ask for this code, you can ignore this email.";
  return {
    subject: "Your Ariakit code",
    text: [intro, code, lifetime, ignore].join("\n\n"),
    html: renderEmail(
      <EmailLayout preview={`Your Ariakit code is ${code}`}>
        <Text>{intro}</Text>
        <Text style={{ fontSize: 32, lineHeight: "40px", fontWeight: 600 }}>
          {code}
        </Text>
        <Text>{lifetime}</Text>
        <Text>{ignore}</Text>
      </EmailLayout>,
    ),
  };
}

export interface InvitationEmailParams {
  /** The invited address. */
  email: string;
  /** The short name of the invitation, which the account page shows too. */
  reference: string;
  /** The address of the owner of the team. */
  owner: string;
  /** The address of the account page, which shows the invitation. */
  url: string;
}

/**
 * The email for an invitation to a team. It leaves out the name of the team,
 * because the owner writes that name, and nobody must send their own text from
 * our address.
 */
export function createInvitationEmail({
  email,
  reference,
  owner,
  url,
}: InvitationEmailParams): EmailContent {
  const intro = `${owner} invites you to their Ariakit Plus team.`;
  const steps = `To answer, continue with ${email}:`;
  const match = `Your account shows this invitation with the reference ${reference}.`;
  const lifetime = "The invitation works for 7 days.";
  const ignore = "If you do not know this person, you can ignore this email.";
  return {
    subject: "You are invited to Ariakit Plus",
    text: [intro, steps, url, match, lifetime, ignore].join("\n\n"),
    html: renderEmail(
      <EmailLayout preview={intro}>
        <Text>{intro}</Text>
        <Text>
          {steps}
          <br />
          <Link href={url}>{url}</Link>
        </Text>
        <Text>{match}</Text>
        <Text>{lifetime}</Text>
        <Text>{ignore}</Text>
      </EmailLayout>,
    ),
  };
}

export interface RefusedPaymentEmailParams {
  license: License;
  /** The address of the checkout of the license. */
  url: string;
}

const licenseNames: Record<License, string> = {
  personal: "Personal",
  team: "Team",
};

/**
 * The email for a payment that waited and then failed. Stripe sends the receipt
 * of a payment that worked, and nothing about this one. A bank can refuse a
 * payment, and a buyer can also not send the money in time, so the email does
 * not say which one it was.
 */
export function createRefusedPaymentEmail({
  license,
  url,
}: RefusedPaymentEmailParams): EmailContent {
  const name = `Ariakit Plus ${licenseNames[license]}`;
  const intro = `We did not receive the payment for ${name}, so your license did not start.`;
  const steps = "You can try again:";
  return {
    subject: "Your Ariakit Plus payment did not go through",
    text: [intro, steps, url].join("\n\n"),
    html: renderEmail(
      <EmailLayout preview={intro}>
        <Text>{intro}</Text>
        <Text>
          {steps}
          <br />
          <Link href={url}>{url}</Link>
        </Text>
      </EmailLayout>,
    ),
  };
}
