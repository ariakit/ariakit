import { CollectionRenderer } from "@ariakit/react-components/collection/collection-renderer";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { useState } from "react";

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
function Episodes({ title, padding, zoom }: EpisodesProps) {
  const [open, setOpen] = useState(false);
  return (
    <section aria-label={title} className="grid gap-4">
      <h2>{title}</h2>
      <Button onClick={() => setOpen(true)}>Show episodes</Button>
      {open && (
        <Frame $border className="overflow-x-auto" style={{ zoom }}>
          <CollectionRenderer
            items={episodes}
            orientation="horizontal"
            estimatedItemSize={200}
            role="list"
            className="h-24"
          >
            {(item) => (
              <div
                key={item.id}
                id={item.id}
                ref={item.ref}
                role="listitem"
                className="box-content"
                style={{ ...item.style, paddingInline: padding }}
              >
                {item.title}
              </div>
            )}
          </CollectionRenderer>
        </Frame>
      )}
    </section>
  );
}

/**
 * With a padding at the end of the list, the last episode can need many updates
 * to reach its full width. This is the code that the docs of the `paddingEnd`
 * prop recommend for it.
 */
function Playlist() {
  const [open, setOpen] = useState(false);
  return (
    <section aria-label="Playlist" className="grid gap-4">
      <h2>Playlist</h2>
      <Button onClick={() => setOpen(true)}>Show episodes</Button>
      {open && (
        <Frame $border className="overflow-x-auto">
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
            className="h-24"
          >
            {({ index, title, style, ...item }) => (
              <div
                key={item.id}
                {...item}
                role="listitem"
                className="px-3"
                style={
                  index === episodes.length - 1
                    ? { ...style, width: "max-content" }
                    : style
                }
              >
                {title}
              </div>
            )}
          </CollectionRenderer>
        </Frame>
      )}
    </section>
  );
}

export default function Example() {
  return (
    <main className="grid gap-8 p-4">
      <Episodes title="Up next" padding="0.9rem" />
      {/* The zoom makes the padding a fraction of a pixel. */}
      <Episodes title="Zoomed out" padding="8px" zoom={0.9} />
      <Playlist />
    </main>
  );
}
