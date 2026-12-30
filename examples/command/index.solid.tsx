import { Command } from "@ariakit/solid";
import "./style.css";

export default function Example() {
  return (
    <Command<"div">
      role="button"
      class="button"
      onClick={() => alert("Accessible button clicked")}
      render={(props) => <div {...props} />}
    >
      Button
    </Command>
  );
}
