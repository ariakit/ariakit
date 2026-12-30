import * as Ariakit from "@ariakit/solid";
import "./style.css";

export default function Example() {
  return (
    <div class="wrapper">
      <Ariakit.DisclosureProvider>
        <Ariakit.Disclosure class="button">
          What are vegetables?
        </Ariakit.Disclosure>
        <Ariakit.DisclosureContent class="content">
          <p>
            Vegetables are parts of plants that are consumed by humans or other
            animals as food. The original meaning is still commonly used and is
            applied to plants collectively to refer to all edible plant matter,
            including the flowers, fruits, stems, leaves, roots, and seeds.
          </p>
        </Ariakit.DisclosureContent>
      </Ariakit.DisclosureProvider>
    </div>
  );
}
