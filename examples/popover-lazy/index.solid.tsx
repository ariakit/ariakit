import * as Ariakit from "@ariakit/solid";
import { createEffect, createSignal, lazy, Loading } from "solid-js";
import { Spinner } from "./spinner.solid.tsx";
import "./style.css";

const Popover = lazy(() => import("./popover.solid.ts"));

export default function Example() {
  const [open, setOpen] = createSignal(false);
  const [loading, setLoading] = createSignal(false);

  // Show the spinner only after 150ms. Once visible, keep it for at least 350ms
  // so that finishing the download doesn't cause a flash.
  createEffect(open, (isOpen) => {
    if (!isOpen) return;
    let canceled = false;
    let visibleUntil = 0;
    let timer = setTimeout(() => {
      visibleUntil = Date.now() + 350;
      setLoading(true);
    }, 150);
    void Popover.preload().then(() => {
      if (canceled) return;
      clearTimeout(timer);
      if (visibleUntil) {
        timer = setTimeout(() => setLoading(false), visibleUntil - Date.now());
      }
    });
    return () => {
      canceled = true;
      clearTimeout(timer);
      setLoading(false);
    };
  });

  return (
    <Ariakit.PopoverProvider open={open()} setOpen={setOpen}>
      <Ariakit.PopoverDisclosure class="button">
        Accept invite
        {loading() ? <Spinner /> : <Ariakit.PopoverDisclosureArrow />}
      </Ariakit.PopoverDisclosure>
      <Loading>
        {open() && (
          <Popover class="popover">
            <Ariakit.PopoverArrow class="arrow" />
            <Ariakit.PopoverHeading class="heading">
              Team meeting
            </Ariakit.PopoverHeading>
            <Ariakit.PopoverDescription>
              We are going to discuss what we have achieved on the project.
            </Ariakit.PopoverDescription>
            <div>
              <p>12 Jan 2022 18:00 to 19:00</p>
              <p>Alert 10 minutes before start</p>
            </div>
            <Ariakit.Button class="button">Accept</Ariakit.Button>
          </Popover>
        )}
      </Loading>
    </Ariakit.PopoverProvider>
  );
}
