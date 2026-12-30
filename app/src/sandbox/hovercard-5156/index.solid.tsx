import * as Ariakit from "@ariakit/solid";

export default function Example() {
  return (
    <Ariakit.HovercardProvider>
      <Ariakit.HovercardAnchor href="https://ariakit.org" class="underline">
        @ariakit
      </Ariakit.HovercardAnchor>
      <Ariakit.HovercardDisclosure class="px-1">
        <Ariakit.VisuallyHidden>More details</Ariakit.VisuallyHidden>
        <span aria-hidden="true">▾</span>
      </Ariakit.HovercardDisclosure>
      <Ariakit.Hovercard
        portal
        gutter={8}
        class="max-w-72 rounded-lg bg-white p-4 shadow-lg"
      >
        <Ariakit.HovercardHeading class="font-semibold">
          Ariakit
        </Ariakit.HovercardHeading>
        <p>Toolkit for building accessible web apps.</p>
      </Ariakit.Hovercard>
    </Ariakit.HovercardProvider>
  );
}
