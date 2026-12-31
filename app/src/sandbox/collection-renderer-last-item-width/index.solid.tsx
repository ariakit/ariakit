import { Button } from "@ariakit/solid";
import { CollectionRenderer } from "@ariakit/solid-components/collection/collection-renderer";
import { button } from "@ariakit/ui/styles/button";
import { frame } from "@ariakit/ui/styles/frame";
import { createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

const episodes = [
  { title: "How bridges stay up" },
  { title: "Why cities are warmer at night" },
  { title: "The long search for a battery that lasts a whole week" },
];

interface EpisodesProps {
  title: string;
  /** The horizontal padding of each episode. */
  padding: string;
  zoom?: number;
}

/**
 * The renderer measures the episodes, which have no width of their own. The
 * last one can only be as wide as the space that the list has left for it, so
 * its text wraps.
 */
function Episodes(props: EpisodesProps) {
  const [open, setOpen] = createSignal(false);

  return (
    <section aria-label={props.title} class="grid gap-4">
      <h2>{props.title}</h2>
      <Button {...styles(button)} onClick={() => setOpen(true)}>
        Show episodes
      </Button>
      {open() && (
        <div
          {...styles(frame, {
            $border: true,
            class: "overflow-x-auto",
            style: { zoom: props.zoom },
          })}
        >
          <CollectionRenderer
            items={episodes}
            orientation="horizontal"
            estimatedItemSize={200}
            role="list"
            class="h-24"
          >
            {(item) => (
              <div
                id={item.id}
                ref={item.ref}
                role="listitem"
                class="box-content"
                style={{ ...item.style, "padding-inline": props.padding }}
              >
                {item.title}
              </div>
            )}
          </CollectionRenderer>
        </div>
      )}
    </section>
  );
}

/**
 * With a padding at the end of the list, the last episode may need many updates
 * to reach its full width. This is the code that the docs of the `paddingEnd`
 * prop recommend for it.
 */
function Playlist() {
  const [open, setOpen] = createSignal(false);

  return (
    <section aria-label="Playlist" class="grid gap-4">
      <h2>Playlist</h2>
      <Button {...styles(button)} onClick={() => setOpen(true)}>
        Show episodes
      </Button>
      {open() && (
        <div {...styles(frame, { $border: true, class: "overflow-x-auto" })}>
          <CollectionRenderer
            items={episodes}
            orientation="horizontal"
            // With this size, the list has room for the text of the other
            // episodes from the start. Otherwise, they get wider while the
            // renderer measures them, and the browser can report a
            // ResizeObserver loop.
            estimatedItemSize={200}
            paddingEnd={8}
            role="list"
            class="h-24"
          >
            {(item) => (
              <div
                id={item.id}
                ref={item.ref}
                role="listitem"
                class="px-3"
                style={
                  item.index === episodes.length - 1
                    ? { ...item.style, width: "max-content" }
                    : item.style
                }
              >
                {item.title}
              </div>
            )}
          </CollectionRenderer>
        </div>
      )}
    </section>
  );
}

export default function Example() {
  return (
    <main class="grid gap-8 p-4">
      <Episodes title="Up next" padding="0.9rem" />
      {/* The zoom makes the padding a fraction of a pixel. */}
      <Episodes title="Zoomed out" padding="8px" zoom={0.9} />
      <Playlist />
    </main>
  );
}
