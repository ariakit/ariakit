import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import { Layer } from "@ariakit/ui/components/layer.ariakit.react";
import { Scroller } from "@ariakit/ui/components/scroller.ariakit.react";

export default function Example() {
  return (
    <Frame $lighten $border $rounded="xl" $p="none" className="w-72 max-w-full">
      <Scroller aria-label="Contacts" $cover $p="none" $maxHeight="18rem">
        {groups.map((group) => (
          <section key={group.letter}>
            {/* The header paints the surface of the card, so the names scroll
                under it. */}
            <Layer className="sticky top-0 px-4 py-2">
              <Heading $level={5} $size="sm">
                {group.letter}
              </Heading>
            </Layer>
            <ul className="grid gap-2 px-4 pb-3 text-sm">
              {group.names.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          </section>
        ))}
      </Scroller>
    </Frame>
  );
}

const groups = [
  { letter: "A", names: ["Amara Okafor", "Anton Weiss", "Aya Tanaka"] },
  { letter: "B", names: ["Bianca Moretti", "Bruno Sousa"] },
  { letter: "C", names: ["Camille Laurent", "Carlos Vega", "Chidi Eze"] },
  { letter: "D", names: ["Dalia Haddad", "Dmitri Volkov"] },
  { letter: "E", names: ["Elif Demir", "Emeka Obi", "Esther Kim"] },
];
