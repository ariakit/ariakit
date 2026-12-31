import * as Ariakit from "@ariakit/solid";

// The tab list has no tab panels because routed tabs render their panel from
// the destination page.
export default function Example() {
  return (
    <div class="flex flex-col items-start gap-4">
      <Ariakit.Focusable<"a">
        render={(props) => <a {...props} href="?link=enabled" />}
      >
        Enabled link
      </Ariakit.Focusable>
      <Ariakit.Focusable<"a">
        disabled
        render={(props) => <a {...props} href="?link=disabled" />}
      >
        Disabled link
      </Ariakit.Focusable>
      <Ariakit.Focusable<"a">
        disabled
        accessibleWhenDisabled
        render={(props) => <a {...props} href="?link=accessible" />}
      >
        Accessible disabled link
      </Ariakit.Focusable>
      <Ariakit.TabProvider defaultSelectedId="overview">
        <Ariakit.TabList aria-label="Sections">
          <Ariakit.Tab<"a">
            id="overview"
            render={(props) => <a {...props} href="?tab=overview" />}
          >
            Overview
          </Ariakit.Tab>
          <Ariakit.Tab<"a">
            id="billing"
            disabled
            render={(props) => <a {...props} href="?tab=billing" />}
          >
            Billing
          </Ariakit.Tab>
        </Ariakit.TabList>
      </Ariakit.TabProvider>
    </div>
  );
}
