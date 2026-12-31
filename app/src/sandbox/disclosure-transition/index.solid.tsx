import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";

function Vegetables() {
  return (
    <Ariakit.DisclosureProvider>
      <Ariakit.Disclosure>What are vegetables?</Ariakit.Disclosure>
      <Ariakit.DisclosureContent class="content-wrapper grid grid-rows-[0fr] transition-[grid-template-rows] duration-200 data-enter:grid-rows-[1fr] [&>*]:overflow-hidden">
        <div>
          <div class="content p-4">
            Vegetables are parts of plants that are consumed as food.
          </div>
        </div>
      </Ariakit.DisclosureContent>
    </Ariakit.DisclosureProvider>
  );
}

// The page can show the answer without opening it, such as to print it.
function Fruits() {
  const [showAll, setShowAll] = createSignal(true);
  return (
    <div>
      <Ariakit.Button onClick={() => setShowAll(false)}>
        Hide closed answers
      </Ariakit.Button>
      <Ariakit.DisclosureProvider>
        <Ariakit.Disclosure>What are fruits?</Ariakit.Disclosure>
        <Ariakit.DisclosureContent
          alwaysVisible={showAll()}
          class="transition-[display,opacity] transition-discrete duration-500"
        >
          Fruits are the parts of plants that hold the seeds.
        </Ariakit.DisclosureContent>
      </Ariakit.DisclosureProvider>
    </div>
  );
}

export default function Example() {
  return (
    <div>
      <Vegetables />
      <Fruits />
    </div>
  );
}
