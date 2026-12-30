import * as Ariakit from "@ariakit/solid";
import { animate } from "motion";
import { createEffect } from "solid-js";
import "./style.css";

export default function Example() {
  const duration = 0.2;
  const dialog = Ariakit.createDialogStore({ animated: duration * 1000 });
  const open = Ariakit.useStoreState(dialog, "open");
  const content = Ariakit.useStoreState(dialog, "contentElement");

  createEffect(
    () => ({ node: content(), visible: open() }),
    ({ node, visible }) => {
      if (!node) return;
      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      const options = { duration: reduced ? 0 : duration };
      const opacity = visible ? [0, 1] : [1, 0];
      const scale = visible ? [0.95, 1] : [1, 0.95];
      const panel = animate(node, { opacity, scale }, options);
      const backdrop = animate(
        `[data-backdrop="${CSS.escape(node.id)}"]`,
        { opacity },
        options,
      );
      return () => {
        panel.stop();
        backdrop.stop();
      };
    },
  );

  return (
    <>
      <Ariakit.Button onClick={dialog.show} class="button">
        Show modal
      </Ariakit.Button>
      <Ariakit.Dialog
        store={dialog}
        unmountOnHide
        class="dialog"
        backdrop={(props) => <div {...props} class="backdrop" />}
      >
        <Ariakit.DialogHeading class="heading">Success</Ariakit.DialogHeading>
        <p class="description">
          Your payment has been successfully processed. We have emailed your
          receipt.
        </p>
        <Ariakit.DialogDismiss class="button">OK</Ariakit.DialogDismiss>
      </Ariakit.Dialog>
    </>
  );
}
