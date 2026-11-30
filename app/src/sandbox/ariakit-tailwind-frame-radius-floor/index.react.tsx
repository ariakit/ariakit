import "#app/styles/ariakit-tailwind-sandbox.css";

interface SquareCardProps {
  label: string;
  className: string;
}

// The card is square, so the nested frame has no corner to follow. The card
// border is too thin for the nested frame to take its declared radius, so the
// nested frame keeps the minimum radius instead.
function SquareCard({ label, className }: SquareCardProps) {
  return (
    <section
      aria-label={label}
      className={`ak-layer ak-frame ak-frame-border w-40 ${className}`}
    >
      <div className="ak-layer ak-layer-darken-10 ak-frame ak-frame-md h-[3em]" />
    </section>
  );
}

export default function Example() {
  return (
    <div className="flex flex-col gap-4 p-4">
      <SquareCard label="Card with 16px text" className="text-[16px]" />
      <SquareCard label="Card with 8px text" className="text-[8px]" />
    </div>
  );
}
