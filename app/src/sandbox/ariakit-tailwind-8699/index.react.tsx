import "#app/styles/ariakit-tailwind-sandbox.css";

const margins = [
  ["Margin calc", "ak-frame-m-[calc(1em+2px)]"],
  ["Margin variable", "ak-frame-m-[calc(var(--x)*2)]"],
  ["Margin min", "ak-frame-m-[min(1em,30px)]"],
  ["Negative margin calc", "-ak-frame-m-[calc(1em+2px)]"],
  ["Margin number", "ak-frame-m-[2]"],
  ["Margin decimal", "ak-frame-m-[1.5]"],
  ["Negative margin number", "-ak-frame-m-[2]"],
  ["Margin number hint", "ak-frame-m-[number:calc(1+1)]"],
  ["Margin override", "ak-frame-m-4 ak-frame-m-[10px]"],
] as const;

const edges = [
  ["Border calc", "ak-frame-border-[calc(1px+0.1em)]"],
  ["Border max", "ak-frame-border-[max(1px,0.1em)]"],
  ["Border number", "ak-frame-border-[3]"],
  ["Ring calc", "ak-frame-ring-[calc(1px+0.1em)]"],
  ["Ring number", "ak-frame-ring-[3]"],
  ["Bordering calc", "ak-frame-bordering-[calc(1px+0.1em)]"],
  ["Bordering number", "ak-frame-bordering-[3]"],
  [
    "Border override",
    "[--border-width:1px] ak-frame-border-(--border-width) ak-frame-border-[2px]",
  ],
] as const;

export default function Example() {
  return (
    <main className="ak-layer ak-layer-white grid gap-8 p-8 text-[20px] [--x:5px]">
      <section aria-label="Margins" className="grid gap-2">
        {margins.map(([label, className]) => (
          <div key={label} className="ak-layer ak-frame ak-frame-border">
            <div
              role="group"
              aria-label={label}
              className={`ak-layer ak-frame ak-frame-md/2 ${className}`}
            >
              {label}
            </div>
          </div>
        ))}
      </section>
      <section aria-label="Edges" className="flex flex-wrap gap-4">
        {edges.map(([label, className]) => (
          <div
            key={label}
            role="group"
            aria-label={label}
            className={`ak-layer ak-layer-darken-10 ak-frame ak-frame-md/2 ${className}`}
          >
            {label}
          </div>
        ))}
      </section>
      <section
        aria-label="Divides"
        className="ak-layer ak-frame ak-frame-xl/4 ak-frame-border flex w-64 flex-col"
      >
        <div
          role="group"
          aria-label="Divide calc"
          className="ak-frame-cover ak-frame-divide-[calc(1px+0.1em)] h-10"
        />
        <div
          role="group"
          aria-label="Divide number"
          className="ak-frame-cover ak-frame-divide-[3] h-10"
        />
      </section>
    </main>
  );
}
