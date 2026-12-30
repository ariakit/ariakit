import { render } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { expect, onTestFinished, test } from "vitest";
import { CollectionItem } from "./collection-item.tsx";
import { CollectionProvider } from "./collection-provider.tsx";
import { CollectionRenderer } from "./collection-renderer.tsx";

function mount(content: () => JSX.Element) {
  const root = document.body.appendChild(document.createElement("div"));
  const dispose = render(content, root);
  onTestFinished(() => {
    dispose();
    root.remove();
  });
  flush();
  return root;
}

test("reorders store items and updates data and layout without replacing a row", async () => {
  const [items, setItems] = createSignal([
    { id: "first", label: "A" },
    { id: "second", label: "B" },
  ]);
  const [fixed, setFixed] = createSignal(true);
  const root = mount(() => (
    <CollectionProvider items={items()}>
      <CollectionRenderer<{ id: string; label: string }>
        itemSize={fixed() ? 30 : undefined}
        initialItems={2}
        scrollElement={null}
        gap={3}
        padding={5}
      >
        {(item) => (
          <div id={item.id} ref={item.ref} style={item.style}>
            <input
              aria-label={item.label}
              style={{
                display: "block",
                height: "20px",
                "box-sizing": "border-box",
              }}
            />
            <div style={{ height: "20px" }}>{item.index}</div>
          </div>
        )}
      </CollectionRenderer>
    </CollectionProvider>
  ));
  const row = root.querySelector<HTMLElement>("#first")!;
  const input = row.querySelector("input")!;
  input.value = "draft";
  expect(row.style.top).toBe("5px");
  setItems([
    { id: "second", label: "B" },
    { id: "first", label: "Renamed" },
  ]);
  await expect.poll(() => row.style.top).toBe("38px");
  expect(row.textContent).toBe("1");
  expect(input.getAttribute("aria-label")).toBe("Renamed");
  setFixed(false);
  await expect.poll(() => row.style.top).toBe("48px");
  expect(root.querySelector("#first input")).toBe(input);
  expect(input.value).toBe("draft");
});

test("nested lists inherit the explicit scroller, orientation and overscan", async () => {
  const [enabled, setEnabled] = createSignal(false);
  const groups = [
    {
      id: "group",
      items: ["a", "b", "c", "d"],
      itemSize: 25,
      gap: 2,
      padding: 3,
    },
    { id: "other", items: ["e", "f"], itemSize: 25, gap: 2, padding: 3 },
  ];
  const root = mount(() => (
    <div style={{ width: "50px", height: "40px", overflow: "auto" }}>
      <CollectionRenderer
        items={groups}
        persistentIndices={[0, 0, -1, 1]}
        orientation="horizontal"
        overscan={0}
        scrollElement={(node) => (enabled() ? node.parentElement : null)}
      >
        {(group) => (
          <CollectionRenderer
            id={group.id}
            ref={group.ref}
            style={group.style}
            items={group.items}
            itemSize={group.itemSize}
            gap={group.gap}
            padding={group.padding}
          >
            {(item) => (
              <span id={item.id} ref={item.ref} style={item.style}>
                {item.value}
              </span>
            )}
          </CollectionRenderer>
        )}
      </CollectionRenderer>
    </div>
  ));
  const scroller = root.firstElementChild!;
  expect(scroller.children[0]?.children).toHaveLength(2);
  expect(root.querySelector<HTMLElement>("#other")?.style.left).toBe("112px");
  expect(root.textContent).toBe("");
  setEnabled(true);
  await expect.poll(() => root.textContent).toBe("ab");
  scroller.scrollLeft = 112;
  await expect.poll(() => root.querySelector("#other")?.textContent).toBe("ef");
  expect(root.querySelector("#other span:last-child")?.id).toBe("other/1");
});

test("a resized viewport updates the range while preserving persistent rows", async () => {
  const [height, setHeight] = createSignal(40);
  const root = mount(() => (
    <div style={{ height: `${height()}px`, overflow: "auto" }}>
      <CollectionRenderer
        id="list"
        items={100}
        itemSize={20}
        overscan={0}
        persistentIndices={[99, 0, 99, -1, 100]}
      >
        {(item) => (
          <span id={item.id} ref={item.ref} style={item.style}>
            {item.index},
          </span>
        )}
      </CollectionRenderer>
    </div>
  ));
  await expect.poll(() => root.textContent).toBe("0,1,99,");
  const last = root.querySelector("#list")?.lastElementChild;
  setHeight(80);
  await expect.poll(() => root.textContent).toBe("0,1,2,3,99,");
  expect(root.querySelector("#list")?.lastElementChild).toBe(last);
});

test("follows the nearest scroller as an inner box gains and loses overflow", async () => {
  const [height, setHeight] = createSignal(200);
  const root = mount(() => (
    <div style={{ height: "80px", overflow: "auto" }}>
      <div style={{ height: `${height()}px`, overflow: "auto" }}>
        <CollectionRenderer items={10} itemSize={20} overscan={0}>
          {(item) => (
            <div ref={item.ref} style={item.style}>
              {item.index},
            </div>
          )}
        </CollectionRenderer>
      </div>
    </div>
  ));
  const outer = root.firstElementChild!;
  const inner = outer.firstElementChild!;
  await expect.poll(() => root.textContent).toBe("0,1,2,3,");
  setHeight(40);
  await expect.poll(() => root.textContent).toBe("0,1,");
  inner.scrollTop = 100;
  await expect.poll(() => root.textContent).toBe("5,6,");
  setHeight(200);
  await expect.poll(() => root.textContent).toBe("0,1,2,3,");
  outer.scrollTop = 80;
  await expect.poll(() => root.textContent).toBe("4,5,6,7,");
});

test("measuring shorter items fills newly available space without replacing rows", async () => {
  const [height, setHeight] = createSignal(40);
  const root = mount(() => (
    <div style={{ height: "120px", overflow: "auto" }}>
      <CollectionRenderer items={1000} overscan={0}>
        {(item) => (
          <div
            id={item.id}
            ref={item.ref}
            style={{ ...item.style, height: `${height()}px` }}
          >
            {item.index},
          </div>
        )}
      </CollectionRenderer>
    </div>
  ));
  const list = root.firstElementChild!.firstElementChild!;
  await expect.poll(() => list.childElementCount).toBe(3);
  const first = list.firstElementChild;
  setHeight(20);
  await expect.poll(() => list.childElementCount).toBe(6);
  expect(list.firstElementChild).toBe(first);
  expect(list.textContent).toBe("0,1,2,3,4,5,");
});

test("keeps a visible anchor in view until a user scrolls", async () => {
  const [height, setHeight] = createSignal(20);
  const root = mount(() => (
    <CollectionProvider>
      <div
        style={{ height: "60px", overflow: "auto", "overflow-anchor": "none" }}
      >
        <CollectionRenderer
          id="list"
          items={20}
          estimatedItemSize={20}
          persistentIndices={[0, 2]}
          unstable_anchorId="list/2"
        >
          {(item) => (
            <CollectionItem
              id={item.id}
              ref={item.ref}
              style={{
                ...item.style,
                height: item.index === 0 ? `${height()}px` : "20px",
              }}
            />
          )}
        </CollectionRenderer>
      </div>
    </CollectionProvider>
  ));
  const scroller = root.firstElementChild!;
  const anchor = root.querySelector<HTMLElement>('[id="list/2"]')!;
  await expect.poll(() => anchor.style.top).toBe("40px");
  setHeight(40);
  await expect.poll(() => scroller.scrollTop).toBe(20);
  scroller.dispatchEvent(new WheelEvent("wheel"));
  setHeight(60);
  await expect.poll(() => anchor.style.top).toBe("80px");
  expect(scroller.scrollTop).toBe(20);
});

test("remeasures mounted rows without rereading offscreen items", async () => {
  const [height, setHeight] = createSignal(20);
  let reads = 0;
  const items = Array.from({ length: 100 }, (_, index) => ({
    id: `row-${index}`,
    get style() {
      if (index === 50) reads++;
      return undefined;
    },
  }));
  const root = mount(() => (
    <CollectionRenderer items={items} initialItems={1} scrollElement={null}>
      {(item) => (
        <div
          ref={item.ref}
          style={{ ...item.style, height: `${height()}px` }}
        />
      )}
    </CollectionRenderer>
  ));
  const list = root.firstElementChild as HTMLElement;
  await expect.poll(() => list.style.height).toBe("2000px");
  const before = reads;
  setHeight(30);
  await expect.poll(() => list.style.height).toBe("3000px");
  expect(reads).toBe(before);
});

test("restoring a filtered list never mounts the entire measured range", async () => {
  const items = Array.from({ length: 1000 }, (_, i) => ({ id: `row-${i}` }));
  const [filtered, setFiltered] = createSignal(false);
  const mounted = new Set<string>();
  const root = mount(() => (
    <div style={{ height: "60px", overflow: "auto" }}>
      <CollectionRenderer
        items={filtered() ? items.slice(-1) : items}
        estimatedItemSize={20}
        overscan={0}
      >
        {(item) => {
          mounted.add(item.id);
          return (
            <div ref={item.ref} style={{ ...item.style, height: "20px" }}>
              {item.id},
            </div>
          );
        }}
      </CollectionRenderer>
    </div>
  ));
  const firstPage = "row-0,row-1,row-2,";
  await expect.poll(() => root.textContent).toBe(firstPage);
  setFiltered(true);
  await expect.poll(() => root.textContent).toBe("row-999,");
  mounted.clear();
  setFiltered(false);
  await expect.poll(() => root.textContent).toBe(firstPage);
  expect(mounted.size).toBe(3);
});
