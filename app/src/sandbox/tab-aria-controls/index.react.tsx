import * as Ariakit from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { tab, tabList, tabPanels, tabs } from "@ariakit/ui/styles/tabs";
import { Profiler, useRef, useState } from "react";

const reports = [
  { id: "sales", text: "Sales grew 12% in the last quarter." },
  { id: "traffic", text: "Traffic from search doubled since March." },
  { id: "support", text: "Support answered 94% of tickets in a day." },
];

// Keeps its own state so that loading the panels doesn't render the tab list.
function ReportPanels() {
  const [loaded, setLoaded] = useState(false);
  return (
    <div {...tabPanels.jsx({ className: "flex flex-col items-start gap-3" })}>
      {loaded &&
        reports.map((report) => (
          <Ariakit.TabPanel
            key={report.id}
            id={`${report.id}-panel`}
            tabId={report.id}
          >
            {report.text}
          </Ariakit.TabPanel>
        ))}
      <button {...button.jsx()} onClick={() => setLoaded(!loaded)}>
        {loaded ? "Unload reports" : "Load reports"}
      </button>
    </div>
  );
}

function Reports() {
  const rendersRef = useRef<HTMLOutputElement>(null);
  const countRef = useRef(0);

  // Writes to the element directly so that the count doesn't cause a render.
  // The production build of React doesn't call onRender, so the count stays at 0.
  const onRender = () => {
    countRef.current += 1;
    if (!rendersRef.current) return;
    rendersRef.current.textContent = `${countRef.current}`;
  };

  return (
    <section aria-label="Reports">
      <Ariakit.TabProvider defaultSelectedId="sales" selectOnMove={false}>
        <div {...tabs.jsx()}>
          <Ariakit.TabList aria-label="Reports" {...tabList.jsx()}>
            <Ariakit.Tab id="sales" {...tab.jsx()}>
              Sales
            </Ariakit.Tab>
            <Profiler id="unselected-tabs" onRender={onRender}>
              <Ariakit.Tab id="traffic" {...tab.jsx()}>
                Traffic
              </Ariakit.Tab>
              <Ariakit.Tab id="support" {...tab.jsx()}>
                Support
              </Ariakit.Tab>
            </Profiler>
          </Ariakit.TabList>
          <ReportPanels />
        </div>
      </Ariakit.TabProvider>
      <p>
        Renders of Traffic and Support: <output ref={rendersRef}>0</output>
      </p>
    </section>
  );
}

function Note() {
  return (
    <section aria-label="Note">
      <Ariakit.TabProvider>
        <div {...tabs.jsx()}>
          <Ariakit.TabList aria-label="Note" {...tabList.jsx()}>
            <Ariakit.Tab {...tab.jsx()}>Text</Ariakit.Tab>
            <Ariakit.Tab {...tab.jsx()}>History</Ariakit.Tab>
          </Ariakit.TabList>
          <div {...tabPanels.jsx()}>
            {/* The History tab has no panel. */}
            <Ariakit.TabPanel>
              Call the print shop on Thursday.
            </Ariakit.TabPanel>
          </div>
        </div>
      </Ariakit.TabProvider>
    </section>
  );
}

export default function Example() {
  return (
    <div className="flex w-96 max-w-full flex-col gap-8 p-4">
      <Reports />
      <Note />
    </div>
  );
}
