import { CollectionRenderer } from "@ariakit/react-components/collection/collection-renderer";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { useRef, useState } from "react";
import type { CSSProperties } from "react";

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

const newEpisode = { title: "A visit to the quietest room in the world" };

// The last item takes the padding at the end of the list after each
// measurement. With this margin, it gets its full width at once.
//
// TODO: Remove after https://github.com/ariakit/ariakit/issues/9050 is fixed.
function getItemStyle(
  item: { index: number; style: CSSProperties },
  length: number,
): CSSProperties {
  if (item.index !== length - 1) return item.style;
  return { ...item.style, marginRight: -10000 };
}

interface PlaylistProps {
  title: string;
  padding?: number;
  paddingEnd?: number;
}

/**
 * The padding at the end of the list is free space next to the last episode. If
 * that episode takes it, the renderer measures a wider episode, and makes the
 * list wider again.
 */
function Playlist({ title, padding, paddingEnd }: PlaylistProps) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(episodes);
  return (
    <section aria-label={title} className="grid gap-4">
      <h2>{title}</h2>
      <Button onClick={() => setOpen(true)}>Show episodes</Button>
      <Button onClick={() => setItems([...items, newEpisode])}>
        Add an episode
      </Button>
      {open && (
        <Frame $border className="overflow-x-auto">
          <CollectionRenderer
            items={items}
            orientation="horizontal"
            gap={8}
            padding={padding}
            paddingEnd={paddingEnd}
            role="list"
            className="h-24"
          >
            {(item) => (
              <div
                key={item.id}
                id={item.id}
                ref={item.ref}
                role="listitem"
                className="px-3"
                style={getItemStyle(item, items.length)}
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

const firstSeason = [
  { title: "Where the wind comes from" },
  { title: "A year without a summer" },
];

/** Each season is a nested renderer with its own padding. */
function Seasons() {
  const [open, setOpen] = useState(false);
  const [secondSeason, setSecondSeason] = useState(episodes);
  const seasons = [
    { id: "season-1", items: firstSeason, padding: 8, gap: 8 },
    { id: "season-2", items: secondSeason, padding: 8, gap: 8 },
  ];
  return (
    <section aria-label="Seasons" className="grid gap-4">
      <h2>Seasons</h2>
      <Button onClick={() => setOpen(true)}>Show episodes</Button>
      <Button onClick={() => setSecondSeason([...secondSeason, newEpisode])}>
        Add an episode
      </Button>
      {open && (
        <Frame $border className="overflow-x-auto">
          <CollectionRenderer
            items={seasons}
            orientation="horizontal"
            className="h-24"
          >
            {({ id, ref, style, items, padding, gap }) => (
              <div key={id} id={id} ref={ref} style={style}>
                <CollectionRenderer
                  id={id}
                  items={items}
                  orientation="horizontal"
                  gap={gap}
                  padding={padding}
                  role="list"
                  className="h-24"
                >
                  {(item) => (
                    <div
                      key={item.id}
                      id={item.id}
                      ref={item.ref}
                      role="listitem"
                      className="px-3"
                      style={getItemStyle(item, items.length)}
                    >
                      {item.title}
                    </div>
                  )}
                </CollectionRenderer>
              </div>
            )}
          </CollectionRenderer>
        </Frame>
      )}
    </section>
  );
}

const releaseTitles = [
  "Faster search",
  "New date picker",
  "Dark mode for charts",
  "Shared folders",
  "Fixes for printing",
];

const releases = Array.from({ length: 300 }, (_, index) => ({
  version: `Version ${index + 1}`,
  title: releaseTitles[index % releaseTitles.length],
}));

releases.push({
  version: "Version 301",
  title: "Reports that you can send to your whole team every Monday",
});

/**
 * The renderer places the releases that it hasn't measured with the average of
 * the measured widths. If the last release keeps getting wider, that average
 * grows, too, and the end of the list moves away.
 */
function Releases() {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const scrollToLatest = () => {
    const scroller = scrollerRef.current;
    scroller?.scrollTo({ left: scroller.scrollWidth });
  };
  return (
    <section aria-label="Releases" className="grid gap-4">
      <h2>Releases</h2>
      <Button onClick={scrollToLatest}>Latest</Button>
      <Frame $border ref={scrollerRef} className="overflow-x-auto">
        <CollectionRenderer
          items={releases}
          orientation="horizontal"
          gap={8}
          padding={8}
          role="list"
          className="h-40"
        >
          {(item) => (
            <div
              key={item.id}
              id={item.id}
              ref={item.ref}
              role="listitem"
              className="px-3"
              style={getItemStyle(item, releases.length)}
            >
              <h3>{item.version}</h3>
              <p>{item.title}</p>
            </div>
          )}
        </CollectionRenderer>
      </Frame>
    </section>
  );
}

export default function Example() {
  return (
    <main className="grid gap-8 p-4">
      <Episodes title="Up next" padding="0.9rem" />
      {/* The zoom makes the padding a fraction of a pixel. */}
      <Episodes title="Zoomed out" padding="8px" zoom={0.9} />
      <Playlist title="Padding" padding={8} />
      <Playlist title="Padding at the end" paddingEnd={8} />
      <Seasons />
      <Releases />
    </main>
  );
}
