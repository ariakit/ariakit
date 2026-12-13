import * as Ariakit from "@ariakit/react";
import { useEffect, useState } from "react";

function getTransitionStyle(open: boolean, leave = true) {
  return {
    opacity: open ? 1 : 0,
    transitionDuration: `${open || leave ? 500 : 0}ms`,
    transitionProperty: "opacity",
  };
}

function getAnimationStyle(open: boolean) {
  return {
    animationDuration: "500ms",
    animationName: open ? "pulse" : "ping",
  };
}

// The backdrop becomes a section element 50ms after the dialog closes, and a
// div element again when it opens. So React replaces the backdrop element
// during its 500ms exit transition.
function TransitionBackdropSwap() {
  const [open, setOpen] = useState(false);
  const [swapped, setSwapped] = useState(false);
  const backdropClassName =
    "opacity-0 transition-opacity data-enter:opacity-100";

  useEffect(() => {
    if (open) return;
    const timeout = setTimeout(() => setSwapped(true), 50);
    return () => clearTimeout(timeout);
  }, [open]);

  return (
    <>
      <Ariakit.Button
        onClick={() => {
          setSwapped(false);
          setOpen(true);
        }}
        className="button"
      >
        TransitionBackdropSwap
      </Ariakit.Button>
      <Ariakit.Dialog
        open={open}
        backdrop={
          swapped ? (
            <section className={backdropClassName} />
          ) : (
            <div className={backdropClassName} />
          )
        }
        onClose={() => setOpen(false)}
        className="opacity-0 transition-opacity duration-500 data-enter:opacity-100"
        style={getTransitionStyle(open)}
      >
        <Ariakit.DialogHeading className="heading">
          TransitionBackdropSwap
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss className="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>
    </>
  );
}

export default function Example() {
  const [transition, setTransition] = useState(false);
  const [transitionUnmount, setTransitionUnmount] = useState(false);
  const [transitionBackdrop, setTransitionBackdrop] = useState(false);
  const [transitionNoModal, setTransitionNoModal] = useState(false);
  const [transitionNoLeave, setTransitionNoLeave] = useState(false);
  const [transitionDiscrete, setTransitionDiscrete] = useState(false);
  const [transitionDiscreteStyle, setTransitionDiscreteStyle] = useState(false);
  const [transitionStyle, setTransitionStyle] = useState(false);
  const [transitionStyleUnset, setTransitionStyleUnset] = useState(false);
  const [transitionStyleMixed, setTransitionStyleMixed] = useState(false);
  const [animation, setAnimation] = useState(false);
  const [animationUnmount, setAnimationUnmount] = useState(false);
  const [animationBackdrop, setAnimationBackdrop] = useState(false);
  const [animationNoModal, setAnimationNoModal] = useState(false);
  const [animationLeave, setAnimationLeave] = useState(false);
  const [animationUnmountLeave, setAnimationUnmountLeave] = useState(false);
  return (
    <div className="wrapper">
      <Ariakit.Button onClick={() => setTransition(true)} className="button">
        Transition
      </Ariakit.Button>
      <Ariakit.Dialog
        open={transition}
        onClose={() => setTransition(false)}
        className="opacity-0 transition-opacity duration-500 data-enter:opacity-100"
        style={getTransitionStyle(transition)}
      >
        <Ariakit.DialogHeading className="heading">
          Transition
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss className="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>

      <Ariakit.Button
        onClick={() => setTransitionBackdrop(true)}
        className="button"
      >
        TransitionBackdrop
      </Ariakit.Button>
      <Ariakit.Dialog
        open={transitionBackdrop}
        backdrop={
          <div className="opacity-0 transition-opacity data-enter:opacity-100" />
        }
        onClose={() => setTransitionBackdrop(false)}
        className="opacity-0 transition-opacity duration-500 data-enter:opacity-100"
        style={getTransitionStyle(transitionBackdrop)}
      >
        <Ariakit.DialogHeading className="heading">
          TransitionBackdrop
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss className="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>

      <TransitionBackdropSwap />

      <Ariakit.DialogProvider
        open={transitionUnmount}
        setOpen={setTransitionUnmount}
      >
        <Ariakit.Button
          onClick={() => setTransitionUnmount(true)}
          className="button"
        >
          TransitionUnmount
        </Ariakit.Button>
        <Ariakit.Dialog
          unmountOnHide
          className="opacity-0 transition-opacity duration-500 data-enter:opacity-100"
          style={getTransitionStyle(transitionUnmount)}
        >
          <Ariakit.DialogHeading className="heading">
            TransitionUnmount
          </Ariakit.DialogHeading>
          <Ariakit.DialogDismiss className="button">
            Close
          </Ariakit.DialogDismiss>
        </Ariakit.Dialog>
      </Ariakit.DialogProvider>

      <Ariakit.Button
        onClick={() => setTransitionNoModal(true)}
        className="button"
      >
        TransitionNoModal
      </Ariakit.Button>
      <Ariakit.Dialog
        open={transitionNoModal}
        modal={false}
        onClose={() => setTransitionNoModal(false)}
        className="opacity-0 transition-opacity duration-500 data-enter:opacity-100"
        style={getTransitionStyle(transitionNoModal)}
      >
        <Ariakit.DialogHeading className="heading">
          TransitionNoModal
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss className="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>

      <Ariakit.Button
        onClick={() => setTransitionNoLeave(true)}
        className="button"
      >
        TransitionNoLeave
      </Ariakit.Button>
      <Ariakit.Dialog
        open={transitionNoLeave}
        onClose={() => setTransitionNoLeave(false)}
        className="opacity-0 transition-opacity duration-500 data-enter:opacity-100 data-leave:duration-0"
        style={getTransitionStyle(transitionNoLeave, false)}
      >
        <Ariakit.DialogHeading className="heading">
          TransitionNoLeave
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss className="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>

      <Ariakit.Button
        onClick={() => setTransitionDiscrete(true)}
        className="button"
      >
        TransitionDiscrete
      </Ariakit.Button>
      {/* As in the React template, transition-discrete lets display
          transition, which Ariakit must not start when it hides the dialog. */}
      <Ariakit.Dialog
        open={transitionDiscrete}
        onClose={() => setTransitionDiscrete(false)}
        className="opacity-0 transition-[display,opacity] transition-discrete duration-500 data-enter:opacity-100"
      >
        <Ariakit.DialogHeading className="heading">
          TransitionDiscrete
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss className="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>

      <Ariakit.Button
        onClick={() => setTransitionDiscreteStyle(true)}
        className="button"
      >
        TransitionDiscreteStyle
      </Ariakit.Button>
      {/* The style prop, not a class, allows the display transition. */}
      <Ariakit.Dialog
        open={transitionDiscreteStyle}
        onClose={() => setTransitionDiscreteStyle(false)}
        className="opacity-0 transition-[display,opacity] duration-500 data-enter:opacity-100"
        style={{ transitionBehavior: "allow-discrete" }}
      >
        <Ariakit.DialogHeading className="heading">
          TransitionDiscreteStyle
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss className="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>

      <Ariakit.Button
        onClick={() => setTransitionStyle(true)}
        className="button"
      >
        TransitionStyle
      </Ariakit.Button>
      <Ariakit.Dialog
        open={transitionStyle}
        onClose={() => setTransitionStyle(false)}
        style={{
          opacity: transitionStyle ? 1 : 0,
          transition: "opacity 500ms, display 500ms allow-discrete",
        }}
      >
        <Ariakit.DialogHeading className="heading">
          TransitionStyle
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss className="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>

      <Ariakit.Button
        onClick={() => setTransitionStyleUnset(true)}
        className="button"
      >
        TransitionStyleUnset
      </Ariakit.Button>
      {/* A style prop can set transition to undefined, such as when the user
          prefers reduced motion, and the class sets the transition. */}
      <Ariakit.Dialog
        open={transitionStyleUnset}
        onClose={() => setTransitionStyleUnset(false)}
        className="opacity-0 transition-[display,opacity] transition-discrete duration-500 data-enter:opacity-100"
        style={{ transition: undefined }}
      >
        <Ariakit.DialogHeading className="heading">
          TransitionStyleUnset
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss className="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>

      <Ariakit.Button
        onClick={() => setTransitionStyleMixed(true)}
        className="button"
      >
        TransitionStyleMixed
      </Ariakit.Button>
      {/* A style prop can set longhands after the shorthand, such as when it
          merges a shared transition with its own values, a zero delay, and an
          optional timing function. The class also allows a display
          transition. */}
      <Ariakit.Dialog
        open={transitionStyleMixed}
        onClose={() => setTransitionStyleMixed(false)}
        className="transition-[display,opacity] transition-discrete duration-500"
        style={{
          opacity: transitionStyleMixed ? 1 : 0,
          transition: "opacity, display",
          transitionProperty: "opacity, display",
          transitionBehavior: "allow-discrete",
          transitionDuration: "500ms",
          transitionDelay: "0s",
          transitionTimingFunction: undefined,
        }}
      >
        <Ariakit.DialogHeading className="heading">
          TransitionStyleMixed
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss className="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>

      <Ariakit.Button onClick={() => setAnimation(true)} className="button">
        Animation
      </Ariakit.Button>
      <Ariakit.Dialog
        open={animation}
        onClose={() => setAnimation(false)}
        className="data-open:animate-pulse data-open:[--animate-pulse:pulse_500ms_ease_1]"
      >
        <Ariakit.DialogHeading className="heading">
          Animation
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss className="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>

      <Ariakit.Button
        onClick={() => setAnimationBackdrop(true)}
        className="button"
      >
        AnimationBackdrop
      </Ariakit.Button>
      <Ariakit.Dialog
        open={animationBackdrop}
        backdrop={
          <div className="data-open:animate-pulse data-open:[--animate-pulse:pulse_500ms_ease_1]" />
        }
        onClose={() => setAnimationBackdrop(false)}
        className="data-open:animate-pulse data-open:[--animate-pulse:pulse_500ms_ease_1]"
      >
        <Ariakit.DialogHeading className="heading">
          AnimationBackdrop
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss className="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>

      <Ariakit.Button
        onClick={() => setAnimationUnmount(true)}
        className="button"
      >
        AnimationUnmount
      </Ariakit.Button>
      <Ariakit.Dialog
        open={animationUnmount}
        unmountOnHide
        onClose={() => setAnimationUnmount(false)}
        className="data-open:animate-pulse data-open:[--animate-pulse:pulse_500ms_ease_1]"
      >
        <Ariakit.DialogHeading className="heading">
          AnimationUnmount
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss className="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>

      <Ariakit.Button
        onClick={() => setAnimationNoModal(true)}
        className="button"
      >
        AnimationNoModal
      </Ariakit.Button>
      <Ariakit.Dialog
        open={animationNoModal}
        modal={false}
        onClose={() => setAnimationNoModal(false)}
        className="data-open:animate-pulse data-open:[--animate-pulse:pulse_500ms_ease_1]"
      >
        <Ariakit.DialogHeading className="heading">
          AnimationNoModal
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss className="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>

      <Ariakit.Button
        onClick={() => setAnimationLeave(true)}
        className="button"
      >
        AnimationLeave
      </Ariakit.Button>
      <Ariakit.Dialog
        open={animationLeave}
        onClose={() => setAnimationLeave(false)}
        className="data-leave:animate-ping data-leave:[--animate-ping:ping_500ms_ease_1] data-open:animate-pulse data-open:[--animate-pulse:pulse_500ms_ease_1]"
        style={getAnimationStyle(animationLeave)}
      >
        <Ariakit.DialogHeading className="heading">
          AnimationLeave
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss className="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>

      <Ariakit.DialogProvider
        open={animationUnmountLeave}
        setOpen={setAnimationUnmountLeave}
      >
        <Ariakit.Button
          onClick={() => setAnimationUnmountLeave(true)}
          className="button"
        >
          AnimationUnmountLeave
        </Ariakit.Button>
        <Ariakit.Dialog
          unmountOnHide
          className="data-leave:animate-ping data-leave:[--animate-ping:ping_500ms_ease_1] data-open:animate-pulse data-open:[--animate-pulse:pulse_500ms_ease_1]"
          style={getAnimationStyle(animationUnmountLeave)}
        >
          <Ariakit.DialogHeading className="heading">
            AnimationUnmountLeave
          </Ariakit.DialogHeading>
          <Ariakit.DialogDismiss className="button">
            Close
          </Ariakit.DialogDismiss>
        </Ariakit.Dialog>
      </Ariakit.DialogProvider>
    </div>
  );
}
