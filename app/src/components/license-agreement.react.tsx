/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { IconCheck, IconX } from "@tabler/icons-react";
import { cx } from "clava";
import type { ReactNode } from "react";
import { Fragment } from "react";
import { CrosshairBox } from "#app/components/crosshair.react.tsx";
import { contentClass } from "#app/components/plus-landing/layout.react.tsx";
import { CONTACT_EMAIL } from "#app/components/plus-landing/questions.ts";
import { padClass, Title } from "#app/components/plus-page/parts.react.tsx";
import { TEAM_SIZE } from "#app/lib/license.ts";

/** Change the day with each change of the text. */
const UPDATED_AT = new Date("2026-12-31T00:00:00Z");

const dayFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  month: "short",
  day: "numeric",
  year: "numeric",
});

const contact = <Link href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</Link>;

interface PointsProps {
  items: string[];
  allowed: boolean;
}

function Points({ items, allowed }: PointsProps) {
  const Icon = allowed ? IconCheck : IconX;
  return (
    <ul className="grid gap-3">
      {items.map((item) => (
        <li key={item} className="flex gap-3">
          <Icon
            aria-hidden
            stroke={1.8}
            className={cx(
              "mt-[0.25em] size-[1.1em] shrink-0",
              allowed ? "text-brand" : "ak-ink-60",
            )}
          />
          <span className="min-w-0 text-pretty">{item}</span>
        </li>
      ))}
    </ul>
  );
}

const canItems = [
  "Use the Materials in as many projects as you want: your own, the ones of your employer, and the ones of your clients.",
  "Change them to fit your project.",
  "Sell what you build, such as an app or a website.",
  "Let your agents read the Materials, and write code for your projects with them.",
  "Teach what you learned, such as in a course or a book, without the code of the Materials.",
  "Publish the code of a project, also as open source, when the Materials are only a part of an app or a website that works on its own.",
];

const cannotItems = [
  "Share your account or your seat with another person.",
  "Give away or sell the Materials on their own, changed or not, such as in a component library, a theme, a template, or a starter kit.",
  "Let the people who use your product build their own projects with the Materials, such as in a website builder.",
  "Make a product that competes with Ariakit Plus.",
  "Train an AI model with the Materials, or give them to other people through an agent, a prompt, or a data set.",
];

interface Section {
  id: string;
  title: string;
  /** The section in one sentence, which is not a part of the agreement. */
  summary: string;
  body: ReactNode;
}

const sections: Section[] = [
  {
    id: "covers",
    title: "What it covers",
    summary: "Everything that needs Plus.",
    body: (
      <>
        <p>
          This agreement is between you and Ariakit FZ-LLC (“Ariakit”). It
          covers the examples, UI components, styles, and design rules of
          Ariakit Plus (the “Materials”), wherever you get them: on the site,
          with the command line, or through the MCP server.
        </p>
        <p>
          The free parts of Ariakit have the MIT license, and this agreement
          does not change it.
        </p>
      </>
    ),
  },
  {
    id: "who",
    title: "Who can use it",
    summary: `One person with Personal, and up to ${TEAM_SIZE} people with Team.`,
    body: (
      <>
        <p>
          <strong className="font-medium">Personal</strong> is for one person,
          on all machines of that person, at work and at home.
        </p>
        <p>
          <strong className="font-medium">Team</strong> is for up to {TEAM_SIZE}{" "}
          people, who each have a seat. The owner of the team gives the seats,
          and can give a seat to another person at any time. A person who leaves
          stops using the Materials, and what they built stays with the team.
        </p>
        <p>
          A contractor who works with the Materials needs a seat, or a license
          of their own.
        </p>
      </>
    ),
  },
  {
    id: "can",
    title: "What you can do",
    summary: "Build and sell as many projects as you want, also for clients.",
    body: <Points allowed items={canItems} />,
  },
  {
    id: "cannot",
    title: "What you cannot do",
    summary: "Pass the Materials on, or compete with Ariakit Plus.",
    body: <Points allowed={false} items={cannotItems} />,
  },
  {
    id: "payment",
    title: "Payment and refunds",
    summary: "You pay once, and can get it back in the first 14 days.",
    body: (
      <>
        <p>
          You pay once, and get all updates of Ariakit Plus. In the first 14
          days, you can get your money back: send an email with the reason to{" "}
          {contact}. The license ends with the refund.
        </p>
        <p>
          When you move from Personal to Team, what you paid for Personal comes
          off the price, in the same currency. Your Personal license ends when
          your team starts.
        </p>
      </>
    ),
  },
  {
    id: "end",
    title: "When it ends",
    summary: "Not by itself. Only when somebody breaks these rules.",
    body: (
      <p>
        The license has no end date. If you break this agreement, we ask you to
        correct it. If you do not do so within 30 days, your license ends, and
        you stop using the Materials in new projects.
      </p>
    ),
  },
  {
    id: "warranty",
    title: "No warranty",
    summary: "You get the Materials as they are.",
    body: (
      <>
        <p>
          The Materials come “as is”, without a warranty of any kind. As far as
          the law allows, Ariakit is not liable for damages that come from their
          use.
        </p>
        <p>Do you have a question about this agreement? Write to {contact}.</p>
      </>
    ),
  },
];

/**
 * The agreement of the paid licenses, with each part in one sentence beside it.
 * It renders without script.
 */
export function LicenseAgreement() {
  return (
    <div className="min-w-0 px-(--app-gutter)">
      <div className={cx("grid grid-cols-1 gap-12 max-sm:gap-9", contentClass)}>
        <Title lead={`Last updated on ${dayFormat.format(UPDATED_AT)}`}>
          License agreement
        </Title>
        <div className="grid grid-cols-1 gap-px lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          {sections.map(({ id, title, summary, body }, index) => (
            <Fragment key={id}>
              <CrosshairBox id={id} className={cx("scroll-mt-16", padClass)}>
                {/* The sentence stays beside a long part. */}
                <div className="grid gap-2 lg:sticky lg:top-24">
                  <h2 className="text-xl font-medium tracking-[-0.025em]">
                    <Text $ink={60} className="me-1 tabular-nums">
                      {index + 1}
                    </Text>{" "}
                    {title}
                  </h2>
                  <Text $ink={70} render={<p />} className="text-pretty">
                    {summary}
                  </Text>
                </div>
              </CrosshairBox>
              <CrosshairBox className={padClass}>
                <div className="grid max-w-[42rem] content-start gap-4 text-pretty">
                  {body}
                </div>
              </CrosshairBox>
            </Fragment>
          ))}
        </div>
      </div>
    </div>
  );
}
