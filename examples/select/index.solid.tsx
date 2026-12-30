import * as Ariakit from "@ariakit/solid";
import "./style.css";

export default function Example() {
  return (
    <div class="wrapper">
      <Ariakit.SelectProvider defaultValue="Apple">
        <Ariakit.SelectLabel class="label">Favorite fruit</Ariakit.SelectLabel>
        <Ariakit.Select class="button" />
        <Ariakit.SelectPopover gutter={4} sameWidth class="popover">
          <Ariakit.SelectItem class="select-item" value="Apple" />
          <Ariakit.SelectItem class="select-item" value="Banana" />
          <Ariakit.SelectItem class="select-item" value="Grape" disabled />
          <Ariakit.SelectItem class="select-item" value="Orange" />
        </Ariakit.SelectPopover>
      </Ariakit.SelectProvider>
    </div>
  );
}
