import "#app/styles/ariakit-tailwind-sandbox.css";
import "./applied.css";

// The same red edge, with the base styles of ak-layer in another place of the
// cascade each time.
const redEdges = [
  ["Class utilities", "ak-layer ak-edge-color-red-500"],
  [
    "Base styles outside a layer",
    "edge-cascade-unlayered ak-edge-color-red-500",
  ],
  [
    "Base styles outside a layer with a bare color",
    "edge-cascade-unlayered ak-edge-red-500",
  ],
  ["Important base styles", "ak-layer! ak-edge-color-red-500"],
  ["Edge in an earlier layer", "edge-cascade-components edge-cascade-red"],
] as const;

export default function Example() {
  return (
    <div className="ak-layer ak-layer-white dark:ak-layer-gray-950 grid gap-6 p-8">
      <section aria-label="Red edges" className="flex flex-wrap gap-4">
        <div className="ak-layer border-2 p-4">No edge utility</div>
        {redEdges.map(([label, className]) => (
          <div key={label} className={`${className} border-2 p-4`}>
            {label}
          </div>
        ))}
      </section>
      <section aria-label="Nested layers" className="flex flex-wrap gap-4">
        <div className="ak-layer grid gap-2 border-2 p-4">
          <span>Plain parent</span>
          <div className="ak-layer ak-layer-10 border-2 p-4">
            Layer in a plain parent
          </div>
        </div>
        <div className="ak-layer ak-edge-color-red-500 grid gap-2 border-2 p-4">
          <span>Red edge parent</span>
          <div className="ak-layer ak-layer-10 border-2 p-4">
            Layer in a red edge parent
          </div>
        </div>
      </section>
    </div>
  );
}
