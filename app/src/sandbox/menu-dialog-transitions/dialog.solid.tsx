import * as Ariakit from "@ariakit/solid";
import type { JSX } from "@solidjs/web";

export interface DialogProps {
  children?: JSX.Element;
  title: string;
  animated?: boolean;
  open?: boolean;
  backdrop?: boolean;
  onClose?: () => void;
  onUnmount?: () => void;
  initialFocus?: Ariakit.DialogProps["initialFocus"];
  finalFocus?: Ariakit.DialogProps["finalFocus"];
  autoFocusOnHide?: Ariakit.DialogProps["autoFocusOnHide"];
}

export function Dialog(props: DialogProps) {
  const dialog = Ariakit.createDialogStore({
    get animated() {
      return props.animated;
    },
    get open() {
      return props.open;
    },
    setOpen(open) {
      if (!open) {
        props.onClose?.();
      }
    },
    setMounted(mounted) {
      if (!mounted) {
        props.onUnmount?.();
      }
    },
  });

  return (
    <Ariakit.Dialog
      store={dialog}
      data-animated={props.animated ? "" : undefined}
      class="dialog fixed top-0 left-1/2 [transform:translate3d(-50%,64px,0)] data-animated:opacity-0 [&[data-animated]]:[transform:translate3d(-50%,32px,0)] data-animated:transition-[opacity,transform] data-enter:opacity-100 [&[data-enter]]:[transform:translate3d(-50%,64px,0)]"
      backdrop={props.backdrop}
      initialFocus={props.initialFocus}
      finalFocus={props.finalFocus}
      autoFocusOnHide={props.autoFocusOnHide}
    >
      <header class="header">
        <Ariakit.DialogHeading class="heading">
          {props.title}
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss class="button secondary dismiss" />
      </header>
      {props.children}
    </Ariakit.Dialog>
  );
}
