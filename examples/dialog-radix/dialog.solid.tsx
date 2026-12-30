import * as Ariakit from "@ariakit/solid";
import { omit } from "solid-js";

// Solid uses render callbacks for composition. The dialog owns the portal and
// mounts its overlay and content together for the exit transition.
interface RootProps extends Omit<Ariakit.DialogProviderProps, "setOpen"> {
  onOpenChange?: (open: boolean) => void;
}

export function Root(props: RootProps) {
  return (
    <Ariakit.DialogProvider
      {...omit(props, "onOpenChange")}
      setOpen={props.onOpenChange}
    />
  );
}

export function Trigger(props: Ariakit.DialogDisclosureProps) {
  const store = Ariakit.useDialogContext();
  const open = Ariakit.useStoreState(store, "open");
  return (
    <Ariakit.DialogDisclosure
      {...props}
      data-state={open() ? "open" : "closed"}
    />
  );
}

export function Overlay(props: Ariakit.RoleProps) {
  return (
    <div {...props} data-state={props["data-enter"] ? "open" : "closed"} />
  );
}

interface ContentProps extends Ariakit.DialogProps {
  forceMount?: boolean;
  onOpenAutoFocus?: (event: Event) => void;
  onCloseAutoFocus?: (event: Event) => void;
  onEscapeKeyDown?: (event: KeyboardEvent) => void;
  onInteractOutside?: (event: Event) => void;
}

export function Content(props: ContentProps) {
  const rest = omit(
    props,
    "forceMount",
    "onOpenAutoFocus",
    "onCloseAutoFocus",
    "onEscapeKeyDown",
    "onInteractOutside",
  );
  function autoFocus(type: string, callback?: (event: Event) => void) {
    const event = new CustomEvent(type, { cancelable: true });
    callback?.(event);
    return !event.defaultPrevented;
  }
  return (
    <Ariakit.Dialog
      {...rest}
      unmountOnHide={!props.forceMount}
      alwaysVisible={props.forceMount}
      autoFocusOnShow={() =>
        autoFocus("focusScope.autoFocusOnMount", props.onOpenAutoFocus)
      }
      autoFocusOnHide={() =>
        autoFocus("focusScope.autoFocusOnUnmount", props.onCloseAutoFocus)
      }
      hideOnEscape={(event) => {
        props.onEscapeKeyDown?.(event);
        return !event.defaultPrevented;
      }}
      hideOnInteractOutside={(event) => {
        props.onInteractOutside?.(event);
        return !event.defaultPrevented;
      }}
      render={(html) => (
        <div {...html} data-state={html["data-enter"] ? "open" : "closed"} />
      )}
    />
  );
}

export {
  DialogDismiss as Close,
  DialogHeading as Title,
  DialogDescription as Description,
} from "@ariakit/solid";
