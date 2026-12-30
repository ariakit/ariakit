import {
  Menu,
  MenuButton,
  MenuButtonArrow,
  MenuItemCheck,
  MenuItemRadio,
  MenuProvider,
} from "@ariakit/solid";
import { option } from "@ariakit/ui/styles/option";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";

const statuses = ["Available", "Busy", "Away"];

export default function Example() {
  return (
    <MenuProvider defaultValues={{ status: "Available" }}>
      <MenuButton {...popoverDisclosure.html({ $lightnessPush: true })}>
        Set status
        <MenuButtonArrow />
      </MenuButton>
      <Menu gutter={8} {...popover.html({ $p: 1, class: "grid w-40" })}>
        {statuses.map((status) => (
          <MenuItemRadio name="status" value={status} {...option.html()}>
            <MenuItemCheck />
            {status}
          </MenuItemRadio>
        ))}
      </Menu>
    </MenuProvider>
  );
}
