import { createSignal } from "solid-js";
import { Menu, MenuItem } from "./menu.solid.tsx";
import "./style.css";

export default function Example() {
  const [open, setOpen] = createSignal(false);
  return (
    <Menu label="Options" open={open()} setOpen={setOpen}>
      <MenuItem>Edit</MenuItem>
      <MenuItem>Share</MenuItem>
      <MenuItem>Delete</MenuItem>
      <MenuItem>Report</MenuItem>
    </Menu>
  );
}
