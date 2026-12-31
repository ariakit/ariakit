import {
  Disclosure,
  DisclosureContent,
  DisclosureProvider,
} from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { input } from "@ariakit/ui/styles/input";

export default function Example() {
  return (
    <DisclosureProvider>
      <div className="grid w-80 max-w-full gap-3">
        <Disclosure
          {...button.jsx({ $lightnessPush: true, className: "group" })}
        >
          Delivery instructions
          <span aria-hidden="true" className="group-aria-expanded:rotate-180">
            ▾
          </span>
        </Disclosure>
        <DisclosureContent>
          <label className="grid gap-1">
            Note for the driver
            <textarea
              {...input.jsx()}
              placeholder="Leave it by the side door."
            />
          </label>
        </DisclosureContent>
      </div>
    </DisclosureProvider>
  );
}
