import * as ak from "@ariakit/react";
import { option } from "@ariakit/ui/styles/option";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";

// The tests render this menu on the server, and hydrate it when someone presses
// a key on the menu button.
export default function OrderMenu() {
  return (
    <ak.MenuProvider>
      <ak.MenuButton {...popoverDisclosure.jsx()}>Order actions</ak.MenuButton>
      <ak.Menu {...popover.jsx({ className: "text-sm" })}>
        <ak.MenuItem {...option.jsx()}>Send invoice</ak.MenuItem>
        <ak.MenuItem {...option.jsx()}>Print label</ak.MenuItem>
      </ak.Menu>
    </ak.MenuProvider>
  );
}
