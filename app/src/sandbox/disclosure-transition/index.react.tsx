import * as Ariakit from "@ariakit/react";
import { useState } from "react";

function Vegetables() {
  return (
    <Ariakit.DisclosureProvider>
      <Ariakit.Disclosure>What are vegetables?</Ariakit.Disclosure>
      <Ariakit.DisclosureContent className="content-wrapper grid grid-rows-[0fr] transition-[grid-template-rows] duration-200 data-enter:grid-rows-[1fr] [&>*]:overflow-hidden">
        <div>
          <div className="content p-4">
            Vegetables are parts of plants that are consumed as food.
          </div>
        </div>
      </Ariakit.DisclosureContent>
    </Ariakit.DisclosureProvider>
  );
}

// The page can show the answer without opening it, such as to print it.
function Fruits() {
  const [showAll, setShowAll] = useState(true);
  return (
    <div>
      <Ariakit.Button onClick={() => setShowAll(false)}>
        Hide closed answers
      </Ariakit.Button>
      <Ariakit.DisclosureProvider>
        <Ariakit.Disclosure>What are fruits?</Ariakit.Disclosure>
        <Ariakit.DisclosureContent
          alwaysVisible={showAll}
          className="transition-[display,opacity] transition-discrete duration-500"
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
