import * as Ariakit from "@ariakit/solid";

export default function Example() {
  const composite = Ariakit.createCompositeStore({
    rtl: true,
    orientation: "horizontal",
    defaultActiveId: null,
  });

  return (
    <Ariakit.Composite
      store={composite}
      role="toolbar"
      aria-label="Text formatting"
      dir="rtl"
      style={{ display: "flex", gap: "8px" }}
    >
      <Ariakit.CompositeItem>Bold</Ariakit.CompositeItem>
      <Ariakit.CompositeItem>Italic</Ariakit.CompositeItem>
      <Ariakit.CompositeItem>Underline</Ariakit.CompositeItem>
    </Ariakit.Composite>
  );
}
