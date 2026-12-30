import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";
import "./style.css";

export default function Example() {
  const [open, setOpen] = createSignal(false);
  return (
    <>
      <Ariakit.Button onClick={() => setOpen(true)} class="button">
        View recipe
      </Ariakit.Button>
      <Ariakit.Dialog
        open={open()}
        onClose={() => setOpen(false)}
        backdrop={(props) => <div {...props} class="backdrop" />}
        class="dialog"
      >
        <Ariakit.DialogHeading class="heading">
          Homemade Cake
        </Ariakit.DialogHeading>
        <p>
          Begin by mixing sugar and butter together. Whisk well until light and
          fluffy with a manual whisker or a fork. Once done, add the beaten eggs
          and blend well. Beat further so that the mixture turns white and
          creamy.
        </p>
        <Ariakit.MenuProvider>
          <Ariakit.MenuButton class="button">Share</Ariakit.MenuButton>
          <Ariakit.Menu portal class="menu">
            <Ariakit.MenuItem class="menu-item">Bluesky</Ariakit.MenuItem>
            <Ariakit.MenuItem class="menu-item">Facebook</Ariakit.MenuItem>
            <Ariakit.MenuItem class="menu-item">Email</Ariakit.MenuItem>
          </Ariakit.Menu>
        </Ariakit.MenuProvider>
      </Ariakit.Dialog>
    </>
  );
}
