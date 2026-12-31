import { Tab, TabList, TabPanel, TabProvider } from "@ariakit/react";
import { tab, tabList, tabPanels, tabs } from "@ariakit/ui/styles/tabs";

export default function Example() {
  return (
    <TabProvider defaultSelectedId="saturday">
      <div {...tabs.jsx({ className: "w-80 max-w-full" })}>
        <TabList
          aria-label="Museum hours"
          {...tabList.jsx({ $layout: "stretch" })}
        >
          <Tab id="friday" {...tab.jsx()}>
            Friday
          </Tab>
          <Tab id="saturday" {...tab.jsx()}>
            Saturday
          </Tab>
          <Tab id="sunday" {...tab.jsx()}>
            Sunday
          </Tab>
        </TabList>
        <div {...tabPanels.jsx({ $p: 4, className: "text-center" })}>
          <TabPanel tabId="friday">Open 10 am to 8 pm</TabPanel>
          <TabPanel tabId="saturday">Open 10 am to 6 pm</TabPanel>
          <TabPanel tabId="sunday">Open noon to 5 pm</TabPanel>
        </div>
      </div>
    </TabProvider>
  );
}
