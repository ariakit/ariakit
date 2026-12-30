import type { ReactNode } from "react";
import { FileTabs } from "./file-tabs.tsx";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <main>
      <FileTabs>{children}</FileTabs>
    </main>
  );
}
