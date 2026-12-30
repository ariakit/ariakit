import "#app/styles/ariakit-tailwind-sandbox.css";

interface CardProps {
  label: string;
  className: string;
}

// The card has no frame around it. Its margin moves it on the page, but it is
// no distance from a parent edge, so it doesn't change the card radius or the
// radius of the frame inside.
function Card({ label, className }: CardProps) {
  return (
    <section
      aria-label={label}
      className={`ak-layer ak-layer-darken-10 ak-frame w-60 ${className}`}
    >
      <div className="ak-layer ak-layer-darken-10 ak-frame ak-frame-md/2">
        {label}
      </div>
    </section>
  );
}

export default function Example() {
  return (
    <div className="flex flex-col gap-6 p-6 text-[16px]">
      <Card label="Card" className="ak-frame-xl/2" />
      <Card label="Card with a margin" className="ak-frame-xl/2 ak-frame-m-2" />
      <Card
        label="Card with a negative margin"
        className="ak-frame-xl/2 -ak-frame-m-2"
      />
      <Card
        label="Square card with a negative margin"
        className="ak-frame-p-2 -ak-frame-m-2"
      />
    </div>
  );
}
