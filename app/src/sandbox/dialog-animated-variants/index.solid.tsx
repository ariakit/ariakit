import * as Ariakit from "@ariakit/solid";
import type { JSX } from "@solidjs/web";
import { createSignal, createEffect } from "solid-js";

function getTransitionStyle(open: boolean, leave = true) {
  return {
    opacity: open ? 1 : 0,
    "transition-duration": `${open || leave ? 500 : 0}ms`,
    "transition-property": "opacity",
  };
}

function getAnimationStyle(open: boolean) {
  return {
    "animation-duration": "500ms",
    "animation-name": open ? "pulse" : "ping",
  };
}

// The backdrop becomes a section element 50ms after the dialog closes, and a
// div element again when it opens. So Solid replaces the backdrop element
// during its 500ms exit transition.
function TransitionBackdropSwap() {
  const [open, setOpen] = createSignal(false);
  const [swapped, setSwapped] = createSignal(false);
  const backdropClassName =
    "opacity-0 transition-opacity data-enter:opacity-100";

  createEffect(open, (isOpen) => {
    if (isOpen) return;
    const timeout = setTimeout(() => setSwapped(true), 50);
    return () => clearTimeout(timeout);
  });

  return (
    <>
      <Ariakit.Button
        onClick={() => {
          setSwapped(false);
          setOpen(true);
        }}
        class="button"
      >
        TransitionBackdropSwap
      </Ariakit.Button>
      <Ariakit.Dialog
        open={open()}
        backdrop={
          swapped()
            ? (props) => (
                <section
                  {...(props as JSX.IntrinsicElements["section"])}
                  class={backdropClassName}
                />
              )
            : (props) => <div {...props} class={backdropClassName} />
        }
        onClose={() => setOpen(false)}
        class="opacity-0 transition-opacity duration-500 data-enter:opacity-100"
        style={getTransitionStyle(open())}
      >
        <Ariakit.DialogHeading class="heading">
          TransitionBackdropSwap
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss class="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>
    </>
  );
}

// The style reads the open state from the store, so it changes in the same
// render as the dialog shows or hides.
function TransitionStyleMixed() {
  const dialog = Ariakit.createDialogStore();
  const open = Ariakit.useStoreState(dialog, "open");

  return (
    <>
      <Ariakit.Button onClick={dialog.show} class="button">
        TransitionStyleMixed
      </Ariakit.Button>
      {/* A style prop can set longhands next to the shorthand, such as a
          duration that skips the enter transition. Ariakit leaves this mix
          unchanged while the dialog is hidden. */}
      <Ariakit.Dialog
        store={dialog}
        style={{
          opacity: open() ? 1 : 0,
          transition: "opacity 500ms, display 500ms allow-discrete",
          "transition-duration": open() ? "0s" : "500ms",
          "transition-delay": undefined,
        }}
      >
        <Ariakit.DialogHeading class="heading">
          TransitionStyleMixed
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss class="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>
    </>
  );
}

export default function Example() {
  const [transition, setTransition] = createSignal(false);
  const [transitionUnmount, setTransitionUnmount] = createSignal(false);
  const [transitionBackdrop, setTransitionBackdrop] = createSignal(false);
  const [transitionNoModal, setTransitionNoModal] = createSignal(false);
  const [transitionNoLeave, setTransitionNoLeave] = createSignal(false);
  const [transitionDiscrete, setTransitionDiscrete] = createSignal(false);
  const [transitionDiscreteStyle, setTransitionDiscreteStyle] =
    createSignal(false);
  const [transitionStyle, setTransitionStyle] = createSignal(false);
  const [transitionStyleUnset, setTransitionStyleUnset] = createSignal(false);
  const [animation, setAnimation] = createSignal(false);
  const [animationUnmount, setAnimationUnmount] = createSignal(false);
  const [animationBackdrop, setAnimationBackdrop] = createSignal(false);
  const [animationNoModal, setAnimationNoModal] = createSignal(false);
  const [animationLeave, setAnimationLeave] = createSignal(false);
  const [animationUnmountLeave, setAnimationUnmountLeave] = createSignal(false);

  return (
    <div class="wrapper">
      <Ariakit.Button onClick={() => setTransition(true)} class="button">
        Transition
      </Ariakit.Button>
      <Ariakit.Dialog
        open={transition()}
        onClose={() => setTransition(false)}
        class="opacity-0 transition-opacity duration-500 data-enter:opacity-100"
        style={getTransitionStyle(transition())}
      >
        <Ariakit.DialogHeading class="heading">
          Transition
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss class="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>

      <Ariakit.Button
        onClick={() => setTransitionBackdrop(true)}
        class="button"
      >
        TransitionBackdrop
      </Ariakit.Button>
      <Ariakit.Dialog
        open={transitionBackdrop()}
        backdrop={(props) => (
          <div
            {...props}
            class="opacity-0 transition-opacity data-enter:opacity-100"
          />
        )}
        onClose={() => setTransitionBackdrop(false)}
        class="opacity-0 transition-opacity duration-500 data-enter:opacity-100"
        style={getTransitionStyle(transitionBackdrop())}
      >
        <Ariakit.DialogHeading class="heading">
          TransitionBackdrop
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss class="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>

      <TransitionBackdropSwap />

      <Ariakit.DialogProvider
        open={transitionUnmount()}
        setOpen={setTransitionUnmount}
      >
        <Ariakit.Button
          onClick={() => setTransitionUnmount(true)}
          class="button"
        >
          TransitionUnmount
        </Ariakit.Button>
        <Ariakit.Dialog
          unmountOnHide
          class="opacity-0 transition-opacity duration-500 data-enter:opacity-100"
          style={getTransitionStyle(transitionUnmount())}
        >
          <Ariakit.DialogHeading class="heading">
            TransitionUnmount
          </Ariakit.DialogHeading>
          <Ariakit.DialogDismiss class="button">Close</Ariakit.DialogDismiss>
        </Ariakit.Dialog>
      </Ariakit.DialogProvider>

      <Ariakit.Button onClick={() => setTransitionNoModal(true)} class="button">
        TransitionNoModal
      </Ariakit.Button>
      <Ariakit.Dialog
        open={transitionNoModal()}
        modal={false}
        onClose={() => setTransitionNoModal(false)}
        class="opacity-0 transition-opacity duration-500 data-enter:opacity-100"
        style={getTransitionStyle(transitionNoModal())}
      >
        <Ariakit.DialogHeading class="heading">
          TransitionNoModal
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss class="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>

      <Ariakit.Button onClick={() => setTransitionNoLeave(true)} class="button">
        TransitionNoLeave
      </Ariakit.Button>
      <Ariakit.Dialog
        open={transitionNoLeave()}
        onClose={() => setTransitionNoLeave(false)}
        class="opacity-0 transition-opacity duration-500 data-enter:opacity-100 data-leave:duration-0"
        style={getTransitionStyle(transitionNoLeave(), false)}
      >
        <Ariakit.DialogHeading class="heading">
          TransitionNoLeave
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss class="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>

      <Ariakit.Button
        onClick={() => setTransitionDiscrete(true)}
        class="button"
      >
        TransitionDiscrete
      </Ariakit.Button>
      {/* The transition-discrete class lets display
          transition, which Ariakit must not start when it hides the dialog. */}
      <Ariakit.Dialog
        open={transitionDiscrete()}
        onClose={() => setTransitionDiscrete(false)}
        class="opacity-0 transition-[display,opacity] transition-discrete duration-500 data-enter:opacity-100"
      >
        <Ariakit.DialogHeading class="heading">
          TransitionDiscrete
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss class="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>

      <Ariakit.Button
        onClick={() => setTransitionDiscreteStyle(true)}
        class="button"
      >
        TransitionDiscreteStyle
      </Ariakit.Button>
      {/* The style prop, not a class, allows the display transition. */}
      <Ariakit.Dialog
        open={transitionDiscreteStyle()}
        onClose={() => setTransitionDiscreteStyle(false)}
        class="opacity-0 transition-[display,opacity] duration-500 data-enter:opacity-100"
        style={{ "transition-behavior": "allow-discrete" }}
      >
        <Ariakit.DialogHeading class="heading">
          TransitionDiscreteStyle
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss class="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>

      <Ariakit.Button onClick={() => setTransitionStyle(true)} class="button">
        TransitionStyle
      </Ariakit.Button>
      <Ariakit.Dialog
        open={transitionStyle()}
        onClose={() => setTransitionStyle(false)}
        style={{
          opacity: transitionStyle() ? 1 : 0,
          transition: "opacity 500ms, display 500ms allow-discrete",
        }}
      >
        <Ariakit.DialogHeading class="heading">
          TransitionStyle
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss class="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>

      <Ariakit.Button
        onClick={() => setTransitionStyleUnset(true)}
        class="button"
      >
        TransitionStyleUnset
      </Ariakit.Button>
      {/* A style prop can set transition to undefined, such as when the user
          prefers reduced motion, and the class sets the transition. */}
      <Ariakit.Dialog
        open={transitionStyleUnset()}
        onClose={() => setTransitionStyleUnset(false)}
        class="opacity-0 transition-[display,opacity] transition-discrete duration-500 data-enter:opacity-100"
        style={{ transition: undefined }}
      >
        <Ariakit.DialogHeading class="heading">
          TransitionStyleUnset
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss class="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>

      <TransitionStyleMixed />

      <Ariakit.Button onClick={() => setAnimation(true)} class="button">
        Animation
      </Ariakit.Button>
      <Ariakit.Dialog
        open={animation()}
        onClose={() => setAnimation(false)}
        class="data-open:animate-pulse data-open:[--animate-pulse:pulse_500ms_ease_1]"
      >
        <Ariakit.DialogHeading class="heading">Animation</Ariakit.DialogHeading>
        <Ariakit.DialogDismiss class="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>

      <Ariakit.Button onClick={() => setAnimationBackdrop(true)} class="button">
        AnimationBackdrop
      </Ariakit.Button>
      <Ariakit.Dialog
        open={animationBackdrop()}
        backdrop={(props) => (
          <div
            {...props}
            class="data-open:animate-pulse data-open:[--animate-pulse:pulse_500ms_ease_1]"
          />
        )}
        onClose={() => setAnimationBackdrop(false)}
        class="data-open:animate-pulse data-open:[--animate-pulse:pulse_500ms_ease_1]"
      >
        <Ariakit.DialogHeading class="heading">
          AnimationBackdrop
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss class="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>

      <Ariakit.Button onClick={() => setAnimationUnmount(true)} class="button">
        AnimationUnmount
      </Ariakit.Button>
      <Ariakit.Dialog
        open={animationUnmount()}
        unmountOnHide
        onClose={() => setAnimationUnmount(false)}
        class="data-open:animate-pulse data-open:[--animate-pulse:pulse_500ms_ease_1]"
      >
        <Ariakit.DialogHeading class="heading">
          AnimationUnmount
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss class="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>

      <Ariakit.Button onClick={() => setAnimationNoModal(true)} class="button">
        AnimationNoModal
      </Ariakit.Button>
      <Ariakit.Dialog
        open={animationNoModal()}
        modal={false}
        onClose={() => setAnimationNoModal(false)}
        class="data-open:animate-pulse data-open:[--animate-pulse:pulse_500ms_ease_1]"
      >
        <Ariakit.DialogHeading class="heading">
          AnimationNoModal
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss class="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>

      <Ariakit.Button onClick={() => setAnimationLeave(true)} class="button">
        AnimationLeave
      </Ariakit.Button>
      <Ariakit.Dialog
        open={animationLeave()}
        onClose={() => setAnimationLeave(false)}
        class="data-leave:animate-ping data-leave:[--animate-ping:ping_500ms_ease_1] data-open:animate-pulse data-open:[--animate-pulse:pulse_500ms_ease_1]"
        style={getAnimationStyle(animationLeave())}
      >
        <Ariakit.DialogHeading class="heading">
          AnimationLeave
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss class="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>

      <Ariakit.DialogProvider
        open={animationUnmountLeave()}
        setOpen={setAnimationUnmountLeave}
      >
        <Ariakit.Button
          onClick={() => setAnimationUnmountLeave(true)}
          class="button"
        >
          AnimationUnmountLeave
        </Ariakit.Button>
        <Ariakit.Dialog
          unmountOnHide
          class="data-leave:animate-ping data-leave:[--animate-ping:ping_500ms_ease_1] data-open:animate-pulse data-open:[--animate-pulse:pulse_500ms_ease_1]"
          style={getAnimationStyle(animationUnmountLeave())}
        >
          <Ariakit.DialogHeading class="heading">
            AnimationUnmountLeave
          </Ariakit.DialogHeading>
          <Ariakit.DialogDismiss class="button">Close</Ariakit.DialogDismiss>
        </Ariakit.Dialog>
      </Ariakit.DialogProvider>
    </div>
  );
}
