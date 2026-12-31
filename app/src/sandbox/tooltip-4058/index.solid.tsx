import * as ak from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { frame } from "@ariakit/ui/styles/frame";
import { link } from "@ariakit/ui/styles/link";
import { popover } from "@ariakit/ui/styles/popover";
import { tooltip } from "@ariakit/ui/styles/tooltip";
import { Portal } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { createSignal, Show } from "solid-js";
import { styles } from "../styles.solid.ts";

declare module "@solidjs/web" {
  namespace JSX {
    interface IntrinsicElements {
      "copy-link-button": HTMLAttributes<HTMLElement>;
    }
  }
}

// A design system button that renders its own button in a shadow root.
if (
  typeof customElements !== "undefined" &&
  !customElements.get("copy-link-button")
) {
  class CopyLinkButton extends HTMLElement {
    constructor() {
      super();
      const shadow = this.attachShadow({ mode: "open" });

      // Safari doesn't focus a clicked button without a tabindex.
      shadow.innerHTML = `
        <style>
          button {
            font: inherit;
            padding: 4px 12px;
          }
        </style>
        <button type="button" tabindex="0">Copy link</button>
      `;
    }
  }
  customElements.define("copy-link-button", CopyLinkButton);
}

const lines = Array.from({ length: 24 }, (_, index) => index + 1);

const textStyles = [
  "Bold",
  "Italic",
  "Underline",
  "Strikethrough",
  "Code",
  "Quote",
  "Heading",
  "List",
];

interface PanelProps {
  label: string;
  children: JSX.Element;
}

/** A scroll container with the given content above some filler lines. */
function Panel(props: PanelProps) {
  return (
    <div
      role="region"
      aria-label={props.label}
      tabindex={0}
      {...styles(frame, {
        $border: true,
        $rounded: "xl",
        $p: 4,
        class: "h-60 overflow-y-auto",
      })}
    >
      {props.children}
      {lines.map((line) => (
        <p>
          {props.label} line {line}
        </p>
      ))}
    </div>
  );
}

interface TooltipButtonProps extends ak.TooltipProviderProps {
  label: string;
  description: string;
  tooltipProps?: ak.TooltipProps;
}

function TooltipButton({
  label,
  description,
  tooltipProps,
  ...props
}: TooltipButtonProps) {
  return (
    <ak.TooltipProvider {...props}>
      <ak.TooltipAnchor<"button">
        render={(props) => (
          <button {...props} type="button" {...styles(button)} />
        )}
      >
        {label}
      </ak.TooltipAnchor>
      <ak.Tooltip {...styles(tooltip)} {...tooltipProps}>
        {description}
      </ak.Tooltip>
    </ak.TooltipProvider>
  );
}

function NativeDialog() {
  let dialogRef: HTMLDialogElement | undefined;

  return (
    <>
      <ak.Button
        {...styles(button, { $border: true })}
        onClick={() => dialogRef?.showModal()}
      >
        Open native dialog
      </ak.Button>
      <dialog
        ref={(element) => {
          dialogRef = element;
        }}
        aria-label="Native dialog"
        {...styles(frame, {
          $layer: true,
          $border: true,
          $rounded: "xl",
          $p: 4,
        })}
      >
        {/* The dialog is in the top layer, so the tooltip renders inside it
            instead of in a portal. */}
        <Panel label="Pinned">
          <TooltipButton
            label="Pin"
            description="Pin to the top"
            tooltipProps={{ portal: false }}
          />
        </Panel>
        <ak.Button
          {...styles(button, { $border: true })}
          onClick={() => dialogRef?.close()}
        >
          Close
        </ak.Button>
      </dialog>
    </>
  );
}

interface ShadowRootProps {
  children: JSX.Element;
}

/**
 * Returns a ref callback for a host element, and a container inside the open
 * shadow root of that host.
 */
function createShadowContainer() {
  const [container, setContainer] = createSignal<HTMLDivElement>();

  const setHost = (host: HTMLDivElement) => {
    const shadow = host.shadowRoot ?? host.attachShadow({ mode: "open" });
    const element = host.ownerDocument.createElement("div");
    element.dataset.shadowContainer = "";
    shadow.replaceChildren(element);
    setContainer(element);
  };

  return [setHost, container] as const;
}

/** Renders its children inside an open shadow root. */
function ShadowRoot(props: ShadowRootProps) {
  const [setHost, container] = createShadowContainer();

  return (
    <>
      <div ref={setHost} />
      <Show when={container()} keyed>
        {(mount) => <Portal mount={mount}>{props.children}</Portal>}
      </Show>
    </>
  );
}

/** A hovercard and its scroll container inside an open shadow root. */
function ShadowProfile() {
  return (
    <ShadowRoot>
      {/* Page styles don't reach into the shadow root, so the panel and the
          card set the styles their behavior needs inline. */}
      <div
        role="region"
        aria-label="Shadow contributors"
        tabindex={0}
        style={{ height: "160px", "overflow-y": "auto", border: "1px solid" }}
      >
        <ak.HovercardProvider>
          <ak.HovercardAnchor href="#shadow">@shadow</ak.HovercardAnchor>
          <ak.Hovercard
            style={{ background: "white", border: "1px solid", padding: "8px" }}
          >
            <ak.HovercardHeading>Shadow profile</ak.HovercardHeading>
            <copy-link-button />
          </ak.Hovercard>
        </ak.HovercardProvider>
        {lines.map((line) => (
          <p>Shadow line {line}</p>
        ))}
      </div>
    </ShadowRoot>
  );
}

/** A notification whose dismiss button removes itself on click. */
function Notification() {
  const [dismissed, setDismissed] = createSignal(false);

  return (
    <ak.TooltipProvider>
      {dismissed() ? (
        <p>Notification dismissed</p>
      ) : (
        <ak.TooltipAnchor<"button">
          onClick={() => setDismissed(true)}
          render={(props) => (
            <button {...props} type="button" {...styles(button)} />
          )}
        >
          Dismiss
        </ak.TooltipAnchor>
      )}
      <ak.Tooltip {...styles(tooltip)}>Dismiss this notification</ak.Tooltip>
    </ak.TooltipProvider>
  );
}

export default function Example() {
  // An overlay layer inside a shadow root, like one that a design system uses
  // to keep page styles away from its popups.
  const [setOverlayHost, overlay] = createShadowContainer();

  return (
    <div class="flex flex-col gap-8 p-4">
      <TooltipButton label="Share" description="Share this page" />
      <Notification />
      {/* The space above the panel keeps a tooltip that follows its anchor out
          of the panel in view. */}
      <div class="mt-40">
        <Panel label="Bookmarks">
          <p>Hover the button, then scroll this panel with the mouse wheel.</p>
          <TooltipButton label="Bookmark" description="Add to bookmarks" />
        </Panel>
      </div>
      <Panel label="Formatting">
        {/* Firefox puts scroll containers in the tab order. The buttons
            already reach every part of this row. */}
        <div
          role="group"
          aria-label="Text styles"
          tabindex={-1}
          class="flex w-64 gap-2 overflow-x-auto pb-2 *:shrink-0"
        >
          {textStyles.map((style) => (
            <TooltipButton label={style} description={`${style} text`} />
          ))}
        </div>
      </Panel>
      <Panel label="Archive">
        <TooltipButton
          label="Archive"
          description="Move to archive"
          tooltipProps={{ hideWhenAnchorHidden: false }}
        />
      </Panel>
      <Panel label="Contributors">
        <ak.HovercardProvider>
          <ak.HovercardAnchor href="#ariakit" {...styles(link)}>
            @ariakit
          </ak.HovercardAnchor>
          <ak.Hovercard {...styles(popover)}>
            <ak.HovercardHeading>Ariakit</ak.HovercardHeading>
            <div class="flex gap-2">
              <ak.Button {...styles(button, { $border: true })}>
                Follow
              </ak.Button>
              <ak.PopoverProvider>
                <ak.PopoverDisclosure {...styles(button, { $border: true })}>
                  Share profile
                </ak.PopoverDisclosure>
                {/* Page styles don't reach into the overlay layer. */}
                <ak.Popover
                  portal
                  portalElement={overlay()}
                  style={{
                    background: "white",
                    border: "1px solid",
                    padding: "8px",
                  }}
                >
                  <ak.PopoverHeading>Share profile</ak.PopoverHeading>
                  <copy-link-button />
                </ak.Popover>
              </ak.PopoverProvider>
              <ak.MenuProvider>
                <ak.MenuButton {...styles(button, { $border: true })}>
                  Profile actions
                </ak.MenuButton>
                <ak.Menu portal {...styles(popover)}>
                  <ak.MenuItem {...styles(button)}>
                    Copy profile link
                  </ak.MenuItem>
                </ak.Menu>
              </ak.MenuProvider>
            </div>
          </ak.Hovercard>
        </ak.HovercardProvider>
      </Panel>
      <Panel label="Filters">
        <ak.PopoverProvider>
          <ak.PopoverDisclosure {...styles(button, { $border: true })}>
            Filter
          </ak.PopoverDisclosure>
          <ak.Popover autoFocusOnShow={false} {...styles(popover)}>
            Filter options
          </ak.Popover>
        </ak.PopoverProvider>
      </Panel>
      <Panel label="Sorting">
        <ak.PopoverProvider>
          <ak.PopoverDisclosure {...styles(button, { $border: true })}>
            Sort
          </ak.PopoverDisclosure>
          <ak.Popover
            autoFocusOnShow={false}
            hideWhenAnchorHidden
            {...styles(popover)}
          >
            Sort options
          </ak.Popover>
        </ak.PopoverProvider>
      </Panel>
      <Panel label="Actions">
        <ak.MenuProvider>
          <ak.MenuButton {...styles(button, { $border: true })}>
            More actions
          </ak.MenuButton>
          <ak.Menu autoFocusOnShow={false} {...styles(popover)}>
            <ak.MenuItem {...styles(button)}>Rename</ak.MenuItem>
            <ak.MenuItem {...styles(button)}>Delete</ak.MenuItem>
          </ak.Menu>
        </ak.MenuProvider>
      </Panel>
      <ShadowProfile />
      <NativeDialog />
      <div ref={setOverlayHost} />
    </div>
  );
}
