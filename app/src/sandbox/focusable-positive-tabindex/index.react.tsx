import * as Ariakit from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { input } from "@ariakit/ui/styles/input";

// A page that moves its search field to the start of the tab order with a
// positive tab index. The field is between the two buttons in the DOM, but it
// comes before both of them in the tab order.
export default function Example() {
  return (
    <div className="flex flex-col items-start gap-3 p-8">
      <Ariakit.Button {...button.jsx()}>Drafts</Ariakit.Button>
      <input {...input.jsx()} tabIndex={1} aria-label="Search" />
      <Ariakit.Button {...button.jsx()}>Publish</Ariakit.Button>
    </div>
  );
}
