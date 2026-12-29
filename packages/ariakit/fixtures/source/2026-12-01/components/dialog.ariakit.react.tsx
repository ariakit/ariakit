import * as ak from "@ariakit/react";
import type { VariantProps } from "clava";
import { splitProps } from "clava";
import { useDescription } from "../react-utils/use-description.react.ts";
import { dialog } from "../styles/dialog.ts";
import { Button } from "./button.ariakit.react.tsx";

/** Shares the open state between a dialog and its button. */
export function DialogProvider(props: ak.DialogProviderProps) {
  return <ak.DialogProvider {...props} />;
}

/** Renders a button that opens the dialog. */
export function DialogDisclosure(props: ak.DialogDisclosureProps) {
  return <ak.DialogDisclosure render={<Button />} {...props} />;
}

export interface DialogProps
  extends ak.DialogProps, VariantProps<typeof dialog> {
  /** One sentence at the end of the dialog. */
  description?: string;
}

/** Renders a modal dialog. */
export function Dialog({ description, children, ...props }: DialogProps) {
  const [variantProps, rest] = splitProps(props, dialog);
  const id = useDescription(description);
  return (
    <ak.Dialog aria-describedby={id} {...dialog.jsx(variantProps)} {...rest}>
      {children}
      {description && <p id={id}>{description}</p>}
    </ak.Dialog>
  );
}

/** Renders the heading that names the dialog. */
export function DialogHeading(props: ak.DialogHeadingProps) {
  return <ak.DialogHeading {...props} />;
}

/** Renders a button that closes the dialog. */
export function DialogDismiss(props: ak.DialogDismissProps) {
  return <ak.DialogDismiss render={<Button />} {...props} />;
}
