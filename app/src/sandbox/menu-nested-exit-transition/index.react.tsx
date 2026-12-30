import * as ak from "@ariakit/react";
import { option } from "@ariakit/ui/styles/option";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";

// An Edit menu with a Find submenu. The popover style recipe gives both menus
// an exit transition, so a closing menu stays on the page while it fades out.
export default function Example() {
  return (
    <ak.MenuProvider>
      <ak.MenuButton {...popoverDisclosure.jsx()}>Edit</ak.MenuButton>
      <ak.Menu portal gutter={4} {...popover.jsx({ className: "text-sm" })}>
        <ak.MenuItem {...option.jsx()}>Undo</ak.MenuItem>
        <ak.MenuItem {...option.jsx()}>Redo</ak.MenuItem>
        <ak.MenuProvider>
          <ak.MenuItem render={<ak.MenuButton />} {...option.jsx()}>
            Find
          </ak.MenuItem>
          <ak.Menu portal gutter={4} {...popover.jsx({ className: "text-sm" })}>
            <ak.MenuItem {...option.jsx()}>Find Next</ak.MenuItem>
            <ak.MenuItem {...option.jsx()}>Find Previous</ak.MenuItem>
          </ak.Menu>
        </ak.MenuProvider>
      </ak.Menu>
    </ak.MenuProvider>
  );
}
