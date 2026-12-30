"use client";

import {
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  TabSeparator,
  Tabs,
} from "@ariakit/ui/components/tabs.ariakit.react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment } from "react";
import type { ReactNode } from "react";

const files = [
  { path: "/tabs/nextjs", name: "index.html" },
  { path: "/tabs/nextjs/styles", name: "styles.css" },
  { path: "/tabs/nextjs/script", name: "script.js" },
] as const;

export interface FileTabsProps {
  children?: ReactNode;
}

export function FileTabs({ children }: FileTabsProps) {
  const pathname = usePathname();
  return (
    // The URL owns the selection, so each tab id is its route. Only the links
    // navigate. Without selection on move, the arrow keys start no navigations,
    // and Enter follows the focused link.
    <Tabs
      selectedId={pathname}
      selectOnMove={false}
      $outerEdge={false}
      $darken={false}
      className="w-[28rem] max-w-full"
    >
      <TabList aria-label="Open files">
        {files.map((file, index) => (
          <Fragment key={file.path}>
            {index > 0 && <TabSeparator aria-hidden />}
            <Tab id={file.path} render={<Link href={file.path} />}>
              {file.name}
            </Tab>
          </Fragment>
        ))}
      </TabList>
      <TabPanels>
        <TabPanel single className="font-mono text-sm whitespace-pre-wrap">
          {children}
        </TabPanel>
      </TabPanels>
    </Tabs>
  );
}
