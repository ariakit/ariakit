import {
  Disclosure,
  DisclosureContent,
  DisclosureProvider,
} from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { input } from "@ariakit/ui/styles/input";

export default function Example() {
  return (
    <DisclosureProvider>
      <div class="grid w-80 max-w-full gap-3">
        <Disclosure {...button.html({ $lightnessPush: true, class: "group" })}>
          Delivery instructions
          <span aria-hidden="true" class="group-aria-expanded:rotate-180">
            ▾
          </span>
        </Disclosure>
        <DisclosureContent>
          <label class="grid gap-1">
            Note for the driver
            <textarea
              {...input.html()}
              placeholder="Leave it by the side door."
            />
          </label>
        </DisclosureContent>
      </div>
    </DisclosureProvider>
  );
}
