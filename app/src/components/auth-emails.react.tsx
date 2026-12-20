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
import { Body, Container, Head, Html, Preview, Text } from "react-email";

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

/**
 * The email for a sign-up and for a new password. The server treats both the
 * same, so the email does not say which one it was.
 */
export function createCodeEmail(email: string, code: string): EmailContent {
  const intro = `Enter this code to confirm ${email} and save your password:`;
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
