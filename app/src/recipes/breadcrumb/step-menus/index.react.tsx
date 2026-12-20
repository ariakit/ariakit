import {
  Breadcrumb,
  BreadcrumbCurrent,
  BreadcrumbItem,
  BreadcrumbLink,
} from "@ariakit/ui/components/breadcrumb.ariakit.react";
import {
  ComboboxItem,
  ComboboxPopover,
  ComboboxProvider,
  ComboboxSelect,
} from "@ariakit/ui/components/combobox.ariakit.react";
import { useSyncExternalStore } from "react";

const DEFAULT_SECTION = "Projects";
const sections = [DEFAULT_SECTION, "Areas", "Reading list"];

function getHref(section: string) {
  return `#${section.toLowerCase().replaceAll(" ", "-")}`;
}

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function getSection() {
  const section = sections.find((name) => getHref(name) === location.hash);
  return section ?? DEFAULT_SECTION;
}

function getServerSection() {
  return DEFAULT_SECTION;
}

export default function Example() {
  // The hash stands in for the current route. Back updates this step and
  // opening a link in another tab leaves it alone.
  const section = useSyncExternalStore(subscribe, getSection, getServerSection);
  return (
    <Breadcrumb aria-label="Breadcrumb">
      <BreadcrumbLink href="#field-notes">Field Notes</BreadcrumbLink>
      <BreadcrumbItem separator>
        <BreadcrumbCurrent item={false}>{section}</BreadcrumbCurrent>
        {/* Keep the value controlled by the page. A default value would let
            typing on the closed button change the selection without
            navigating. */}
        <ComboboxProvider selectedValue={section}>
          <ComboboxSelect
            aria-label="Switch section"
            displayValue=""
            $lightnessPush
            $border={false}
            $p={0.5}
          />
          <ComboboxPopover>
            {sections.map((name) => (
              <ComboboxItem
                key={name}
                value={name}
                render={<a href={getHref(name)} />}
              />
            ))}
          </ComboboxPopover>
        </ComboboxProvider>
      </BreadcrumbItem>
    </Breadcrumb>
  );
}
