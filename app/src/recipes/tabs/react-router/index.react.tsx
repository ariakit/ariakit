import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
} from "@ariakit/ui/components/tabs.ariakit.react";
import {
  Link,
  MemoryRouter,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router";

const files = [
  {
    path: "/index",
    name: "index.html",
    code: `<h1>Weekend market</h1>
<p>Open every Saturday.</p>
<a href="/stalls">See the stalls</a>`,
  },
  {
    path: "/styles",
    name: "styles.css",
    code: `h1 {
  font-size: 2rem;
}`,
  },
  {
    path: "/script",
    name: "script.js",
    code: `for (const link of document.links) {
  link.title = link.href;
}`,
  },
];

function FileTabs() {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <div className="grid w-[28rem] max-w-full gap-2">
      <div className="flex items-center gap-2">
        <Button $size="sm" onClick={() => navigate(-1)}>
          Back
        </Button>
        <p className="ak-ink-70 text-sm">
          Route: <code>{location.pathname}</code>
        </p>
      </div>
      {/* Use route IDs and let links alone navigate. Also navigating in
          setSelectedId would duplicate history entries. Arrow keys move focus
          and Enter follows the link. */}
      <Tabs
        selectedId={location.pathname}
        selectOnMove={false}
        $outerEdge={false}
        $darken={false}
      >
        <TabList aria-label="Open files">
          {files.map((file, index) => (
            <Tab
              key={file.path}
              id={file.path}
              render={<Link to={file.path} />}
              separator={!!index}
            >
              {file.name}
            </Tab>
          ))}
        </TabList>
        <TabPanels>
          <TabPanel single className="font-mono text-sm whitespace-pre-wrap">
            <Outlet />
          </TabPanel>
        </TabPanels>
      </Tabs>
    </div>
  );
}

export default function Example() {
  return (
    // A memory router keeps navigation local. BrowserRouter and HashRouter work
    // here too.
    <MemoryRouter initialEntries={["/index"]}>
      <Routes>
        <Route element={<FileTabs />}>
          {files.map((file) => (
            <Route key={file.path} path={file.path} element={file.code} />
          ))}
        </Route>
      </Routes>
    </MemoryRouter>
  );
}
