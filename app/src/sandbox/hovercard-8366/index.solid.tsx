import * as ak from "@ariakit/solid";
import { Portal } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { createContext, createSignal, Show, useContext } from "solid-js";

// The page styles don't reach a shadow root, so the elements in it use inline
// styles.
const cardStyle = {
  display: "flex",
  "flex-direction": "column",
  "align-items": "flex-start",
  gap: "8px",
  padding: "16px",
  border: "1px solid",
  background: "white",
  color: "black",
} satisfies JSX.CSSProperties;

// The element in the shadow root that a nested hovercard renders in, so it
// stays in the shadow root, such as for the styles of a web component.
const ShadowPortalContext = createContext<HTMLElement | null>(null);

interface ShadowHostProps {
  name: string;
  children: JSX.Element;
}

// Renders the children in an open shadow root, like a web component does.
function ShadowHost(props: ShadowHostProps) {
  const [containers, setContainers] = createSignal<{
    content: HTMLDivElement;
    portal: HTMLDivElement;
  }>();

  const setHost = (host: HTMLDivElement) => {
    const shadow = host.shadowRoot ?? host.attachShadow({ mode: "open" });
    const content = host.ownerDocument.createElement("div");
    const portal = host.ownerDocument.createElement("div");
    content.dataset.shadowContainer = "";
    portal.dataset.shadowPortal = "";
    shadow.replaceChildren(content, portal);
    setContainers({ content, portal });
  };

  return (
    <div ref={setHost} data-shadow-host={props.name}>
      <Show when={containers()} keyed>
        {({ content, portal }) => (
          <Portal mount={content}>
            <ShadowPortalContext value={portal}>
              {props.children}
            </ShadowPortalContext>
          </Portal>
        )}
      </Show>
    </div>
  );
}

function ProfileHovercard() {
  return (
    <ak.HovercardProvider placement="bottom-start">
      <ak.HovercardAnchor href="#profile">Profile</ak.HovercardAnchor>
      <ak.Hovercard style={cardStyle}>
        <ak.HovercardHeading>Profile</ak.HovercardHeading>
        <ak.Button>Follow</ak.Button>
      </ak.Hovercard>
    </ak.HovercardProvider>
  );
}

function TeamHovercard() {
  const portalElement = useContext(ShadowPortalContext);

  return (
    <ak.HovercardProvider placement="bottom-start">
      <ak.HovercardAnchor href="#team">Team</ak.HovercardAnchor>
      <ak.Hovercard style={cardStyle}>
        <ak.HovercardHeading>Team</ak.HovercardHeading>
        <ak.HovercardProvider placement="right-start">
          <ak.HovercardAnchor href="#member">Member</ak.HovercardAnchor>
          <ak.Hovercard portal portalElement={portalElement} style={cardStyle}>
            <ak.HovercardHeading>Member</ak.HovercardHeading>
            <ak.Button>Message</ak.Button>
          </ak.Hovercard>
        </ak.HovercardProvider>
      </ak.Hovercard>
    </ak.HovercardProvider>
  );
}

export default function Example() {
  return (
    <div class="flex items-start gap-96">
      <ShadowHost name="profile">
        <ProfileHovercard />
      </ShadowHost>
      <ShadowHost name="team">
        <TeamHovercard />
      </ShadowHost>
    </div>
  );
}
