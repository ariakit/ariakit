import { Button } from "@ariakit/solid/button";
import { Focusable } from "@ariakit/solid/focusable";
import type { ComponentProps } from "@solidjs/web";
import { createEffect, createSignal } from "solid-js";

function StatusButton(props: ComponentProps<"button">) {
  return (
    <button {...props}>
      {props["data-focus-visible"] ? "Focused by keyboard" : "Not focused"}
    </button>
  );
}

function ReportLink() {
  let link: HTMLAnchorElement | undefined;
  const [loaded, setLoaded] = createSignal(false);
  const [hidden, setHidden] = createSignal(false);

  createEffect(loaded, (ready) => {
    if (ready) {
      link?.focus();
    }
  });

  return (
    <>
      <Button onClick={() => setTimeout(() => setLoaded(true))}>
        Load report
      </Button>
      <div hidden={hidden()}>
        <Focusable<"a">
          ref={(element) => {
            link = element;
          }}
          disabled={!loaded()}
          onKeyDown={(event) => setHidden(event.key === "Escape")}
          render={(props) => <a {...props} href="#report" />}
        >
          Open report
        </Focusable>
      </div>
    </>
  );
}

export default function Example() {
  const [linkDisabled, setLinkDisabled] = createSignal(false);
  const [focusable, setFocusable] = createSignal(true);

  return (
    <div class="flex flex-col items-start gap-4 p-4">
      <Focusable
        role="group"
        aria-label="Project card"
        style={{ padding: "1rem" }}
      >
        <Button>Open project</Button>
      </Focusable>
      <Button render={StatusButton} />
      <Focusable<"a">
        disabled={linkDisabled()}
        onClick={() => setLinkDisabled(true)}
        render={(props) => <a {...props} href="#archive" />}
      >
        Archive project
      </Focusable>
      <Button focusable={focusable()} onClick={() => setFocusable(false)}>
        Leave project
      </Button>
      <ReportLink />
    </div>
  );
}
