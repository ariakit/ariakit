import * as Ariakit from "@ariakit/solid";

declare module "@solidjs/web" {
  namespace JSX {
    interface IntrinsicElements {
      "follow-button": HTMLAttributes<HTMLElement>;
    }
  }
}

if (
  typeof customElements !== "undefined" &&
  !customElements.get("follow-button")
) {
  class FollowButton extends HTMLElement {
    constructor() {
      super();
      const shadow = this.attachShadow({ mode: "open" });
      shadow.innerHTML = `
        <style>
          button {
            font: inherit;
            padding: 16px 32px;
          }
        </style>
        <button type="button">Follow</button>
      `;
    }
  }
  customElements.define("follow-button", FollowButton);
}

export default function Example() {
  return (
    <Ariakit.HovercardProvider>
      <Ariakit.HovercardAnchor
        href="https://bsky.app/profile/ariakit.com"
        class="underline"
      >
        @ariakit.com
      </Ariakit.HovercardAnchor>
      <Ariakit.Hovercard
        aria-label="Profile card"
        gutter={8}
        class="rounded border border-black bg-white p-4"
      >
        <Ariakit.HovercardHeading class="font-semibold">
          Ariakit
        </Ariakit.HovercardHeading>
        <p>Toolkit with accessible components.</p>
        <follow-button />
      </Ariakit.Hovercard>
    </Ariakit.HovercardProvider>
  );
}
