import * as Ariakit from "@ariakit/react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { forwardRef, Profiler, useRef, useState } from "react";

// Chooses the tag by itself, so Ariakit can only detect it after it mounts.
const Card = forwardRef<HTMLDivElement, ComponentPropsWithoutRef<"div">>(
  function Card(props, ref) {
    return <div {...props} ref={ref} />;
  },
);

interface CountProps {
  label: string;
  children: ReactNode;
}

// Writes to the element directly so that the count doesn't cause a render. The
// production build of React doesn't call onRender, so the count stays at 0.
function Count({ label, children }: CountProps) {
  const outputRef = useRef<HTMLOutputElement>(null);
  const countRef = useRef(0);
  return (
    <div className="flex items-center gap-4">
      <Profiler
        id={label}
        onRender={(_id, phase) => {
          if (phase === "mount") return;
          countRef.current += 1;
          if (!outputRef.current) return;
          outputRef.current.textContent = `${countRef.current}`;
        }}
      >
        {children}
      </Profiler>
      <output ref={outputRef} aria-label={`${label} renders after mount`}>
        0
      </output>
    </div>
  );
}

export function Links() {
  return (
    <div>
      <Ariakit.Focusable>Server default</Ariakit.Focusable>
      <Ariakit.Focusable disabled render={<a href="#link" />}>
        Server disabled link
      </Ariakit.Focusable>
    </div>
  );
}

export default function Example() {
  const [link, setLink] = useState(true);
  return (
    <div className="flex flex-col items-start gap-4 p-4">
      <Count label="Default tag">
        <Ariakit.Focusable>Default tag</Ariakit.Focusable>
      </Count>
      <Count label="Disabled default tag">
        <Ariakit.Focusable disabled>Disabled default tag</Ariakit.Focusable>
      </Count>
      <Count label="Disabled link">
        <Ariakit.Focusable disabled render={<a href="#link" />}>
          Disabled link
        </Ariakit.Focusable>
      </Count>
      <Count label="Component">
        <Ariakit.Focusable render={<Card />}>Component</Ariakit.Focusable>
      </Count>
      <Ariakit.TabProvider defaultSelectedId="overview">
        <Ariakit.TabList aria-label="Product">
          <Ariakit.Tab id="overview">Overview</Ariakit.Tab>
          <Ariakit.Tab id="reviews">Reviews</Ariakit.Tab>
        </Ariakit.TabList>
        <Ariakit.TabPanel tabId="overview">Product overview</Ariakit.TabPanel>
        <Count label="Hidden tab panel">
          <Ariakit.TabPanel tabId="reviews">Product reviews</Ariakit.TabPanel>
        </Count>
      </Ariakit.TabProvider>
      <Ariakit.Focusable render={link ? <a href="#link" /> : <Card />}>
        Changes its tag
      </Ariakit.Focusable>
      <Ariakit.Focusable render={link ? <div /> : <button type="button" />}>
        Becomes a button
      </Ariakit.Focusable>
      <Ariakit.ComboboxProvider>
        <Ariakit.Combobox aria-label="Search" />
        <Ariakit.ComboboxCancel hideWhenEmpty render={<div />} />
      </Ariakit.ComboboxProvider>
      <button type="button" onClick={() => setLink(!link)}>
        Change tag
      </button>
    </div>
  );
}
