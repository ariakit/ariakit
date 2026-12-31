import * as ak from "@ariakit/solid";
import { option } from "@ariakit/ui/styles/option";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";
import { styles } from "../styles.solid.ts";

// The tests render this menu on the server, and hydrate it when someone presses
// a key on the menu button.
export default function OrderMenu() {
  return (
    <ak.MenuProvider>
      <ak.MenuButton {...styles(popoverDisclosure)}>
        Order actions
      </ak.MenuButton>
      <ak.Menu {...styles(popover, { class: "text-sm" })}>
        <ak.MenuItem {...styles(option)}>Send invoice</ak.MenuItem>
        <ak.MenuItem {...styles(option)}>Print label</ak.MenuItem>
      </ak.Menu>
    </ak.MenuProvider>
  );
}
