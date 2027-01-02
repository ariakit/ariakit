import * as ak from "@ariakit/react";
import { IconX } from "@tabler/icons-react";
import type { VariantProps } from "clava";
import { splitProps } from "clava";
import type { ComponentProps } from "react";
import { hasContent } from "../react-utils/create-render.react.ts";
import {
  dialog,
  dialogClose,
  dialogDescription,
  dialogDisclosure,
  dialogDismiss,
  dialogHeader,
  dialogHeaderContent,
  dialogHeaderSlot,
  dialogHeading,
  dialogScroller,
} from "../styles/dialog.ts";
import { ButtonSlot } from "./button.ariakit.react.tsx";

export interface DialogProviderProps extends ak.DialogProviderProps {}

/**
 * Shares open state between a dialog and its disclosure button.
 * @example
 * <DialogProvider>
 *   <DialogDisclosure>View details</DialogDisclosure>
 *   <Dialog aria-label="Project details">
 *     <p>The project is ready.</p>
 *     <DialogDismiss>Close</DialogDismiss>
 *   </Dialog>
 * </DialogProvider>
 */
export function DialogProvider(props: DialogProviderProps) {
  return <ak.DialogProvider {...props} />;
}

export interface DialogDisclosureProps
  extends ak.DialogDisclosureProps, VariantProps<typeof dialogDisclosure> {}

/**
 * Renders a button that opens or closes its dialog.
 * @example
 * <DialogProvider>
 *   <DialogDisclosure>View details</DialogDisclosure>
 *   <Dialog aria-label="Project details">
 *     <p>The project is ready.</p>
 *     <DialogDismiss>Close</DialogDismiss>
 *   </Dialog>
 * </DialogProvider>
 */
export function DialogDisclosure(props: DialogDisclosureProps) {
  const [variantProps, rest] = splitProps(props, dialogDisclosure);
  return (
    <ak.DialogDisclosure {...dialogDisclosure.jsx(variantProps)} {...rest} />
  );
}

export interface DialogProps
  extends ak.DialogProps, VariantProps<typeof dialog> {}

/**
 * Renders a modal dialog with focus management. By default, it's in a portal
 * outside a `Shell`, so it doesn't take the text size of the shell. Set the
 * size on the dialog, such as with `className="text-sm"`. A closed dialog keeps
 * its elements in the page, so set `unmountOnHide` when it holds much content.
 *
 * A dialog that fits its content has no layout of its own, so set one, such as
 * `className="flex flex-col gap-4"`. It has a maximum height, but it doesn't
 * scroll. Put content that can get long in a `DialogScroller`.
 * @example
 * <DialogProvider>
 *   <DialogDisclosure>View details</DialogDisclosure>
 *   <Dialog aria-label="Project details">
 *     <p>The project is ready.</p>
 *     <DialogDismiss>Close</DialogDismiss>
 *   </Dialog>
 * </DialogProvider>
 */
export function Dialog(props: DialogProps) {
  const [variantProps, rest] = splitProps(props, dialog);
  return <ak.Dialog {...dialog.jsx(variantProps)} {...rest} />;
}

export interface DialogHeadingProps
  extends ak.DialogHeadingProps, VariantProps<typeof dialogHeading> {}

/**
 * Renders a heading that gives its dialog an accessible name.
 * @example
 * <DialogProvider defaultOpen>
 *   <Dialog>
 *     <DialogHeading>Project details</DialogHeading>
 *     <p>The project is ready.</p>
 *   </Dialog>
 * </DialogProvider>
 */
export function DialogHeading(props: DialogHeadingProps) {
  const [variantProps, rest] = splitProps(props, dialogHeading);
  return <ak.DialogHeading {...dialogHeading.jsx(variantProps)} {...rest} />;
}

export interface DialogDescriptionProps
  extends ak.DialogDescriptionProps, VariantProps<typeof dialogDescription> {}

/**
 * Renders text that describes its dialog to assistive technology.
 * @example
 * <DialogProvider defaultOpen>
 *   <Dialog aria-label="Archive project">
 *     <DialogDescription>You can restore it later.</DialogDescription>
 *     <DialogDismiss>Cancel</DialogDismiss>
 *   </Dialog>
 * </DialogProvider>
 */
export function DialogDescription(props: DialogDescriptionProps) {
  const [variantProps, rest] = splitProps(props, dialogDescription);
  return (
    <ak.DialogDescription {...dialogDescription.jsx(variantProps)} {...rest} />
  );
}

export interface DialogDismissProps
  extends ak.DialogDismissProps, VariantProps<typeof dialogDismiss> {}

/**
 * Renders a button that closes its dialog, after its `onClick` runs. Without
 * children, it shows an icon in a square button named "Dismiss popup".
 * @example
 * <DialogProvider defaultOpen>
 *   <Dialog aria-label="Project details">
 *     <DialogDismiss />
 *     <p>The project is ready.</p>
 *   </Dialog>
 * </DialogProvider>
 */
export function DialogDismiss({ children, ...props }: DialogDismissProps) {
  const [variantProps, rest] = splitProps(props, dialogDismiss);
  // For empty children, use a slot to keep the button square. The decorative
  // icon can't name the button, so provide a fallback label.
  const iconOnly = !hasContent(children);
  const fallbackLabel = iconOnly ? "Dismiss popup" : undefined;
  return (
    <ak.DialogDismiss
      {...dialogDismiss.jsx(variantProps)}
      {...rest}
      // Preserve the fallback when the caller passes undefined.
      aria-label={rest["aria-label"] ?? fallbackLabel}
    >
      {iconOnly ? (
        <ButtonSlot>
          <IconX aria-hidden />
        </ButtonSlot>
      ) : (
        children
      )}
    </ak.DialogDismiss>
  );
}

export interface DialogCloseProps
  extends ak.DialogDismissProps, VariantProps<typeof dialogClose> {}

/**
 * Renders an icon button that closes its dialog, named "Dismiss popup" unless
 * it has an `aria-label`. Put it at the end of a `DialogHeader`, where it stays
 * beside the first line of the title. The first line of a title much larger
 * than the dialog text is taller than the button, so the icon is then above the
 * middle of it.
 *
 * Without a fill or a border, it takes the room of one line of text, and its
 * hover surface reaches into the padding around it, except toward the title. In
 * a bar of a `Shell`, set `$p={2}` on the bar, so the surface is as far from
 * the top as from the side, and `$px={4}`, so the title lines up with a
 * `ShellMain` with `$p={4}`. With a fill or a border, the button keeps its
 * margin.
 * @example
 * <DialogProvider defaultOpen>
 *   <Dialog>
 *     <DialogHeader>
 *       <DialogHeaderContent>
 *         <DialogHeading>Project details</DialogHeading>
 *       </DialogHeaderContent>
 *       <DialogClose />
 *     </DialogHeader>
 *     <p>The project is ready.</p>
 *   </Dialog>
 * </DialogProvider>
 */
export function DialogClose({ children, ...props }: DialogCloseProps) {
  const [variantProps, rest] = splitProps(props, dialogClose);
  // Empty children, such as an optional icon that is null, render the default
  // icon too, so the button keeps a name.
  const defaultIcon = !hasContent(children);
  const fallbackLabel = defaultIcon ? "Dismiss popup" : undefined;
  return (
    <ak.DialogDismiss
      {...dialogClose.jsx(variantProps)}
      {...rest}
      // Preserve the fallback when the caller passes undefined.
      aria-label={rest["aria-label"] ?? fallbackLabel}
    >
      <ButtonSlot>{defaultIcon ? <IconX aria-hidden /> : children}</ButtonSlot>
    </ak.DialogDismiss>
  );
}

export interface DialogHeaderProps
  extends ak.RoleProps<"div">, VariantProps<typeof dialogHeader> {}

/**
 * Renders a row for the title, the description, and the close button of a
 * dialog. Put the heading and the description in a `DialogHeaderContent`, an
 * icon before it in a `DialogHeaderSlot`, and a `DialogClose` after it.
 * @example
 * <DialogProvider defaultOpen>
 *   <Dialog>
 *     <DialogHeader>
 *       <DialogHeaderContent>
 *         <DialogHeading>Project details</DialogHeading>
 *         <DialogDescription>The project is ready.</DialogDescription>
 *       </DialogHeaderContent>
 *       <DialogClose />
 *     </DialogHeader>
 *   </Dialog>
 * </DialogProvider>
 */
export function DialogHeader(props: DialogHeaderProps) {
  const [variantProps, rest] = splitProps(props, dialogHeader);
  return <ak.Role.div {...dialogHeader.jsx(variantProps)} {...rest} />;
}

export interface DialogHeaderSlotProps
  extends ak.RoleProps<"div">, VariantProps<typeof dialogHeaderSlot> {}

/**
 * Renders an icon, an avatar, or a picture beside the title of a dialog, in a
 * `DialogHeader`.
 * @example
 * <DialogHeader>
 *   <DialogHeaderSlot $layer="brand" $size="xl" $rowSpan={2}>
 *     <IconUserPlus aria-hidden />
 *   </DialogHeaderSlot>
 *   <DialogHeaderContent>
 *     <DialogHeading>Invite people</DialogHeading>
 *     <DialogDescription>They can see every project.</DialogDescription>
 *   </DialogHeaderContent>
 * </DialogHeader>
 */
export function DialogHeaderSlot(props: DialogHeaderSlotProps) {
  const [variantProps, rest] = splitProps(props, dialogHeaderSlot);
  return <ak.Role.div {...dialogHeaderSlot.jsx(variantProps)} {...rest} />;
}

export interface DialogHeaderContentProps
  extends ak.RoleProps<"div">, VariantProps<typeof dialogHeaderContent> {}

/**
 * Renders the heading and the description of a dialog in a `DialogHeader`.
 * @example
 * <DialogHeader>
 *   <DialogHeaderContent>
 *     <DialogHeading>Project details</DialogHeading>
 *     <DialogDescription>The project is ready.</DialogDescription>
 *   </DialogHeaderContent>
 *   <DialogClose />
 * </DialogHeader>
 */
export function DialogHeaderContent(props: DialogHeaderContentProps) {
  const [variantProps, rest] = splitProps(props, dialogHeaderContent);
  return <ak.Role.div {...dialogHeaderContent.jsx(variantProps)} {...rest} />;
}

export interface DialogScrollerProps
  extends ComponentProps<"div">, VariantProps<typeof dialogScroller> {}

/**
 * Renders a scrollable viewport for long dialog content. Give the dialog a flex
 * column layout so the viewport can shrink within its maximum height. A dialog
 * with `$height` and a side sheet already have this layout.
 *
 * To fill a dialog with a `Shell`, set `$p="none"` and a height or a side sheet
 * placement on the dialog, and put the shell in the scroller. The bars and the
 * sidebars of the shell then stick to the dialog, not to the window.
 * @example
 * <DialogProvider defaultOpen>
 *   <Dialog aria-label="Terms" className="flex flex-col">
 *     <DialogScroller>
 *       <p>Read the terms before you continue.</p>
 *     </DialogScroller>
 *     <DialogDismiss>Close</DialogDismiss>
 *   </Dialog>
 * </DialogProvider>
 */
export function DialogScroller(props: DialogScrollerProps) {
  const [variantProps, rest] = splitProps(props, dialogScroller);
  return <div {...dialogScroller.jsx(variantProps)} {...rest} />;
}
