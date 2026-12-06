import {
  Callout,
  CalloutTitle,
} from "@ariakit/ui/components/callout.ariakit.react";

export default function Example() {
  return (
    <div className="grid w-120 max-w-full gap-3">
      {/* A custom title replaces the type word, which stays in a hidden text
          for screen readers. */}
      <Callout type="tip">
        <CalloutTitle>Match the card radius</CalloutTitle>
        <p>Give nested cards a smaller radius, so their corners line up.</p>
      </Callout>
      {/* An empty title shows the type word. $show={false} hides it for
          sighted readers only. */}
      <Callout type="note">
        <CalloutTitle $show={false} />
        <p>Changes to the team name show up for everyone in a few minutes.</p>
      </Callout>
    </div>
  );
}
