import { useState } from "react";
import "#app/styles/ariakit-tailwind-sandbox.css";

const COMMANDS = Array.from({ length: 100 }, (_, i) => `Command ${i + 1}`);

// A command palette that marks its active option with a class. The empty-state
// rule styles the children of the list through a universal selector.
export default function Example() {
  const [activeIndex, setActiveIndex] = useState(0);
  return (
    <div className="ak-layer ak-layer-white dark:ak-layer-gray-950 p-4">
      <div
        role="listbox"
        aria-label="Commands"
        aria-activedescendant={`command-${activeIndex}`}
        tabIndex={0}
        className="ak-layer ak-layer-5 ak-frame ak-frame-xl/1 has-[.empty]:*:text-center"
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown") return;
          event.preventDefault();
          setActiveIndex((index) => (index + 1) % COMMANDS.length);
        }}
      >
        {COMMANDS.map((command, index) => (
          <div
            key={command}
            id={`command-${index}`}
            role="option"
            aria-selected="false"
            className={index === activeIndex ? "underline" : undefined}
          >
            <span>{command}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
