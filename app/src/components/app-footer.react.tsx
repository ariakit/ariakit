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
  Nav,
  NavGroup,
  NavGroupLabel,
  NavLink,
  NavList,
} from "@ariakit/ui/components/nav.ariakit.react";
import { ShellFooter } from "@ariakit/ui/components/shell.ariakit.react";
import { cx } from "clava";
import { appNavLinkProps } from "#app/components/app-navigation.react.tsx";
import { CrosshairBox } from "#app/components/crosshair.react.tsx";
import { Logotype } from "#app/icons/logo.react.tsx";
import type { AppLink, AppNavigationSection } from "#app/lib/app.ts";
import { CHECKOUT_PATH, newDocumentProps } from "#app/lib/paths.ts";

type FooterLink = Pick<AppLink, "href" | "label">;

const communityLinks: FooterLink[] = [
  { label: "GitHub", href: "https://github.com/ariakit/ariakit" },
  {
    label: "Discussions",
    href: "https://github.com/ariakit/ariakit/discussions",
  },
  { label: "Discord", href: "https://discord.gg/WyHvnXsvMs" },
  { label: "Bluesky", href: "https://bsky.app/profile/ariakit.com" },
];

/**
 * Returns the guides of all sections. Two sections can have a guide with the
 * same name, which the first one keeps, because the names alone wouldn't tell
 * them apart.
 */
function getGuides(sections: AppNavigationSection[]) {
  const guides = new Map<string, FooterLink>();
  for (const { groups } of sections) {
    for (const group of groups) {
      if (group.label !== "Guides") continue;
      for (const link of group.links) {
        const name = link.label.toLowerCase();
        if (guides.has(name)) continue;
        guides.set(name, link);
      }
    }
  }
  return [...guides.values()];
}

function getLinkProps({ href }: FooterLink) {
  if (href === CHECKOUT_PATH) return newDocumentProps;
  if (!href.startsWith("https://")) return;
  return { target: "_blank", rel: "noopener noreferrer" };
}

interface FooterGroupProps {
  title: string;
  links: FooterLink[];
  className?: string;
}

function FooterGroup({ title, links, className }: FooterGroupProps) {
  return (
    <CrosshairBox className={cx("p-3 pb-6", className)}>
      <Nav landmark={false} list={false} $p="none" $gap={0} $itemPadding={1}>
        <NavGroup>
          <NavGroupLabel>{title}</NavGroupLabel>
          <NavList>
            {links.map((link) => (
              <NavLink
                key={link.href}
                href={link.href}
                text={link.label}
                {...appNavLinkProps}
                {...getLinkProps(link)}
              />
            ))}
          </NavList>
        </NavGroup>
      </Nav>
    </CrosshairBox>
  );
}

export interface AppFooterProps {
  sections: AppNavigationSection[];
  /** The other pages of the site. */
  links: AppLink[];
}

/**
 * The end of every page: the name of the site drawn with thin lines, and its
 * links, in boxes that share their lines. It renders without script.
 */
export function AppFooter({ sections, links }: AppFooterProps) {
  const pages = [...sections, ...links];
  return (
    <ShellFooter $border={false} $px="none" className="block! text-base">
      <div className="mx-(--app-gutter) mb-(--app-gutter) grid grid-cols-2 gap-px ui-shell-4xl:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
        <CrosshairBox className="col-span-full flex min-h-56 flex-col justify-between overflow-visible ui-shell-4xl:col-span-1">
          <div className="grid flex-1 place-items-center px-6 py-8">
            {/* The strokes keep their width at every size. */}
            <Logotype
              size="100%"
              className="h-auto w-full max-w-lg overflow-visible fill-none! stroke-[color-mix(in_oklab,var(--ak-text)_45%,var(--ak-layer))] *:[vector-effect:non-scaling-stroke]"
            />
          </div>
          <p className="ak-ink-70 px-5 pb-4 text-sm">© Ariakit FZ-LLC</p>
        </CrosshairBox>
        <nav aria-label="Footer" className="contents">
          <FooterGroup title="Library" links={pages} />
          <FooterGroup title="Guides" links={getGuides(sections)} />
          <FooterGroup
            title="Community"
            links={communityLinks}
            // On a phone, it's alone in its row.
            className="ui-shell-max-4xl:col-span-full"
          />
        </nav>
      </div>
    </ShellFooter>
  );
}
