import { ButtonLabel } from "@ariakit/ui/components/button.ariakit.react";
import { Nav, NavLink } from "@ariakit/ui/components/nav.ariakit.react";
import {
  Popover,
  PopoverDisclosure,
  PopoverHeading,
  PopoverProvider,
  PopoverScroller,
} from "@ariakit/ui/components/popover.ariakit.react";

export default function Example() {
  return (
    <PopoverProvider placement="bottom-start">
      <PopoverDisclosure $kind="bevel">
        <ButtonLabel>Switch project</ButtonLabel>
      </PopoverDisclosure>
      <Popover
        portal
        $p={2}
        className="flex max-h-[min(var(--popover-available-height),18rem)] w-64 flex-col gap-1 text-sm"
      >
        <PopoverHeading className="px-2 pt-1 text-sm">Projects</PopoverHeading>
        {/* The links are tab stops, and focus on a link scrolls it into view.
            So the area adds no tab stop of its own, also in Firefox. */}
        <PopoverScroller $scrollFade $p={2}>
          <Nav aria-label="Projects">
            {projects.map((project) => (
              <NavLink key={project} href={getHref(project)}>
                {project}
              </NavLink>
            ))}
          </Nav>
        </PopoverScroller>
      </Popover>
    </PopoverProvider>
  );
}

function getHref(project: string) {
  return `#${project.toLowerCase().replaceAll(/\W+/g, "-")}`;
}

const projects = [
  "Billing portal",
  "Brand guidelines",
  "Customer research",
  "Data warehouse",
  "Event registration",
  "Field service app",
  "Help center",
  "Mobile checkout",
  "Partner directory",
  "Quarterly report",
  "Release notes",
  "Store locator",
];
