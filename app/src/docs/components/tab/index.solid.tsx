import { Tab, TabList, TabPanel, TabProvider } from "@ariakit/solid";
import { tab, tabList, tabPanels, tabs } from "@ariakit/ui/styles/tabs";

export default function Example() {
  return (
    <TabProvider defaultSelectedId="saturday">
      <div {...tabs.html({ class: "w-80 max-w-full" })}>
        <TabList
          aria-label="Museum hours"
          {...tabList.html({ $layout: "stretch" })}
        >
          <Tab id="friday" {...tab.html()}>
            Friday
          </Tab>
          <Tab id="saturday" {...tab.html()}>
            Saturday
          </Tab>
          <Tab id="sunday" {...tab.html()}>
            Sunday
          </Tab>
        </TabList>
        <div {...tabPanels.html({ $p: 4, class: "text-center" })}>
          <TabPanel tabId="friday">Open 10 am to 8 pm</TabPanel>
          <TabPanel tabId="saturday">Open 10 am to 6 pm</TabPanel>
          <TabPanel tabId="sunday">Open noon to 5 pm</TabPanel>
        </div>
      </div>
    </TabProvider>
  );
}
