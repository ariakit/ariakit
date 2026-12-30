/**
 * @license
 * This file is part of Ariakit Plus. For the full license, see
 * https://ariakit.com/plus/license
 */
import * as Ariakit from "@ariakit/solid";
import "./style.css";

export default function Example() {
  return (
    <div class="wrapper">
      <Ariakit.DisclosureProvider>
        <Ariakit.Disclosure class="button">
          What are vegetables?
          <ChevronIcon />
        </Ariakit.Disclosure>
        <Ariakit.DisclosureContent class="content-wrapper">
          <div>
            <div class="content">
              <p>
                Vegetables are parts of plants that are consumed by humans or
                other animals as food. The original meaning is still commonly
                used and is applied to plants collectively to refer to all
                edible plant matter, including the flowers, fruits, stems,
                leaves, roots, and seeds.
              </p>
            </div>
          </div>
        </Ariakit.DisclosureContent>
      </Ariakit.DisclosureProvider>
    </div>
  );
}

function ChevronIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width={2}
      width={16}
      height={16}
    >
      <path
        stroke-linecap="round"
        stroke-linejoin="round"
        d="m19.5 8.25-7.5 7.5-7.5-7.5"
      />
    </svg>
  );
}
