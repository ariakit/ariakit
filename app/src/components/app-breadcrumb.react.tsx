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
  Breadcrumb,
  BreadcrumbCurrent,
  BreadcrumbLink,
  BreadcrumbSlot,
  BreadcrumbText,
} from "@ariakit/ui/components/breadcrumb.ariakit.react";
import { House } from "lucide-react";
import type { AppTrail } from "#app/lib/trail.ts";
import { homeStep } from "#app/lib/trail.ts";

export interface AppBreadcrumbProps {
  trail: AppTrail;
  /** The title below the trail. */
  title: string;
}

/**
 * The trail above the title of a page. It renders the whole list in React,
 * because Astro would wrap children written in an Astro file in an element
 * between the list and its items. The trail leaves out the name of the page
 * when the title already says it.
 */
export function AppBreadcrumb({ trail, title }: AppBreadcrumbProps) {
  return (
    <Breadcrumb aria-label="Breadcrumb">
      <BreadcrumbLink
        href={homeStep.href}
        aria-label={homeStep.label}
        $hoverOffset
      >
        <BreadcrumbSlot>
          <House />
        </BreadcrumbSlot>
      </BreadcrumbLink>
      {trail.steps.map((step) =>
        step.href ? (
          <BreadcrumbLink key={step.label} href={step.href} separator>
            {step.label}
          </BreadcrumbLink>
        ) : (
          <BreadcrumbText key={step.label} separator>
            {step.label}
          </BreadcrumbText>
        ),
      )}
      {trail.current !== title && (
        <BreadcrumbCurrent separator>{trail.current}</BreadcrumbCurrent>
      )}
    </Breadcrumb>
  );
}
