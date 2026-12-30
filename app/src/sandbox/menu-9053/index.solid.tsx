import * as ak from "@ariakit/solid";
import { option } from "@ariakit/ui/styles/option";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";

// The tests render this menu on the server, and hydrate it when someone presses
// a key on the menu button.
export default function OrderMenu() {
  return (
    <ak.MenuProvider>
      <ak.MenuButton {...popoverDisclosure.html()}>Order actions</ak.MenuButton>
      <ak.Menu {...popover.html({ class: "text-sm" })}>
        <ak.MenuItem {...option.html()}>Send invoice</ak.MenuItem>
        <ak.MenuItem {...option.html()}>Print label</ak.MenuItem>
      </ak.Menu>
    </ak.MenuProvider>
  );
}
