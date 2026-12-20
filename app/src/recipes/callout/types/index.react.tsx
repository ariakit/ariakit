import { Callout } from "@ariakit/ui/components/callout.ariakit.react";

export default function Example() {
  return (
    // Give the query container a width. Inline-size containment ignores the
    // callouts, so the container can collapse when sized to its content.
    <div className="@container/types w-3xl max-w-full">
      <div className="grid gap-3 @[34rem]/types:grid-cols-2">
        <Callout type="note">
          <p>The import runs in the background. You can leave this page.</p>
        </Callout>
        <Callout type="tip">
          <p>Drag a file onto the page to add it to the project.</p>
        </Callout>
        <Callout type="important">
          <p>Each project keeps its files for 30 days after you delete them.</p>
        </Callout>
        <Callout type="warning">
          <p>The link works for anyone who has it, also outside your team.</p>
        </Callout>
        <Callout type="caution">
          <p>Archived projects stop their scheduled jobs.</p>
        </Callout>
      </div>
    </div>
  );
}
