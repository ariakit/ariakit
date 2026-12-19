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

const pages = [
  { path: "/inbox", label: "Inbox" },
  { path: "/sent", label: "Sent" },
  { path: "/drafts", label: "Drafts" },
];

function MailTabs() {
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
        <TabList aria-label="Mail">
          {pages.map((page, index) => (
            <Tab
              key={page.path}
              id={page.path}
              render={<Link to={page.path} />}
              separator={!!index}
            >
              {page.label}
            </Tab>
          ))}
        </TabList>
        <TabPanels>
          <TabPanel single>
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
    <MemoryRouter initialEntries={["/inbox"]}>
      <Routes>
        <Route element={<MailTabs />}>
          <Route path="/inbox" element="Three new messages from your team." />
          <Route path="/sent" element="You sent two messages today." />
          <Route path="/drafts" element="One draft waits for your review." />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}
