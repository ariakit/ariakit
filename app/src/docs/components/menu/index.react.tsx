import {
  Menu,
  MenuButton,
  MenuButtonArrow,
  MenuItemCheck,
  MenuItemRadio,
  MenuProvider,
} from "@ariakit/react";
import { option } from "@ariakit/ui/styles/option";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";

const statuses = ["Available", "Busy", "Away"];

export default function Example() {
  return (
    <MenuProvider defaultValues={{ status: "Available" }}>
      <MenuButton {...popoverDisclosure.jsx({ $lightnessPush: true })}>
        Set status
        <MenuButtonArrow />
      </MenuButton>
      <Menu gutter={8} {...popover.jsx({ $p: 1, className: "grid w-40" })}>
        {statuses.map((status) => (
          <MenuItemRadio
            key={status}
            name="status"
            value={status}
            {...option.jsx()}
          >
            <MenuItemCheck />
            {status}
          </MenuItemRadio>
        ))}
      </Menu>
    </MenuProvider>
  );
}
