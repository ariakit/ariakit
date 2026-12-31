import * as Ariakit from "@ariakit/solid";
import { omit } from "solid-js";

export interface DialogProps extends Ariakit.DialogProps {
  animated?: boolean;
}

export function Dialog(props: DialogProps) {
  const dialog = Ariakit.createDialogStore({
    get animated() {
      return props.animated;
    },
  });
  const dataAnimated = () => (props.animated ? "" : undefined);
  return (
    <Ariakit.Dialog
      backdrop={(attrs) => (
        <div
          {...attrs}
          data-animated={dataAnimated()}
          class="backdrop fixed inset-0 bg-black/20 data-animated:opacity-0 data-animated:transition-opacity data-animated:data-enter:opacity-100"
        />
      )}
      class="dialog fixed inset-x-4 top-[10vh] z-50 mx-auto flex h-fit max-h-[80vh] max-w-md flex-col gap-4 overflow-auto rounded bg-white p-6 data-animated:opacity-0 data-animated:transition-opacity data-animated:data-enter:opacity-100"
      data-animated={dataAnimated()}
      {...omit(props, "animated")}
      store={dialog}
    />
  );
}

export function DialogHeading(props: Ariakit.DialogHeadingProps) {
  return <Ariakit.DialogHeading class="heading" {...props} />;
}

export function DialogDismiss(props: Ariakit.DialogDismissProps) {
  return <Ariakit.DialogDismiss class="button" {...props} />;
}

export function Button(props: Ariakit.ButtonProps) {
  return <Ariakit.Button class="button" {...props} />;
}
