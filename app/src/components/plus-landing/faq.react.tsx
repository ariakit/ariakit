/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import {
  Disclosure,
  DisclosureButton,
  DisclosureContent,
  DisclosureGroup,
} from "@ariakit/ui/components/disclosure.ariakit.react";
import {
  Heading,
  HeadingDescription,
} from "@ariakit/ui/components/heading.ariakit.react";
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { cx } from "clava";
import { CrosshairBox } from "#app/components/crosshair.react.tsx";
import { LICENSE_PATH } from "#app/lib/paths.ts";
import { contentClass } from "./layout.react.tsx";
import { CONTACT_EMAIL, questions } from "./questions.ts";

const contactHref = `mailto:${CONTACT_EMAIL}`;

/** The text, with a link in place of the address. */
function Answer({ children }: { children: string }) {
  const [before, after] = children.split(CONTACT_EMAIL);
  if (after == null) return children;
  return (
    <>
      {before}
      <Link href={contactHref}>{CONTACT_EMAIL}</Link>
      {after}
    </>
  );
}

/**
 * The questions, in two boxes that share a line. The title stays in view next
 * to the list, whose lines go from side to side.
 */
export function Faq() {
  return (
    <section className="min-w-0 px-(--app-gutter)">
      <div
        className={cx(
          // Two parts beside three, as in the footer.
          "grid grid-cols-[minmax(0,1fr)] gap-px lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]",
          contentClass,
        )}
      >
        <CrosshairBox className="p-8 max-sm:p-5">
          <div className="grid content-start gap-2 lg:sticky lg:top-24">
            <Heading $level={1} render={<h2 />}>
              Questions
            </Heading>
            <HeadingDescription>
              Something else? Read the{" "}
              <Link href={LICENSE_PATH}>license agreement</Link>, or{" "}
              <Link href={contactHref}>write to us</Link>
            </HeadingDescription>
          </div>
        </CrosshairBox>
        <CrosshairBox>
          <DisclosureGroup
            $p={8}
            // The box has the lines above and below the list.
            className="border-y-0! max-sm:[--ak-frame-padding:1.25rem]"
          >
            {questions.map(({ question, answer }, index) => (
              // The first answer is open, to show what the list does.
              <Disclosure key={question} defaultOpen={index === 0}>
                <DisclosureButton
                  indicator="plus-end"
                  className="py-5! text-lg font-medium tracking-[-0.015em]"
                >
                  {question}
                </DisclosureButton>
                <DisclosureContent>
                  <Text
                    $ink={70}
                    render={<p />}
                    className="max-w-2xl text-pretty"
                  >
                    <Answer>{answer}</Answer>
                  </Text>
                </DisclosureContent>
              </Disclosure>
            ))}
          </DisclosureGroup>
        </CrosshairBox>
      </div>
    </section>
  );
}
