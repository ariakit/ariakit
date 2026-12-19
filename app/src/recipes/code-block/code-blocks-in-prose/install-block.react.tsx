import {
  CodeBlock,
  CodeBlockPanel,
  CodeBlockTab,
  CodeBlockTabList,
} from "@ariakit/ui/components/code-block.ariakit.react";
import { useId } from "react";
import useLocalStorageState from "use-local-storage-state";
import { FileIcon } from "../file-icon.react.tsx";
import type { load } from "./index.server.ts";

type InstallCommand = ReturnType<typeof load>["library"][number];

export interface InstallBlockProps {
  commands: InstallCommand[];
}

/**
 * Renders an install command with a tab for each package manager. Every block
 * on the page shares the choice, and the browser remembers it. The server and
 * the first render show npm, so hydration matches the page, and the saved
 * choice applies right after it.
 */
export function InstallBlock({ commands }: InstallBlockProps) {
  // Tab ids are element ids, so each block needs its own.
  const prefix = useId();
  // A shared storage key syncs the choice across blocks and tabs. If storage is
  // unavailable, the choice lasts until reload.
  const [packageManager, setPackageManager] = useLocalStorageState(
    "package-manager",
    { defaultValue: "npm" },
  );
  const selected =
    commands.find((command) => command.packageManager === packageManager) ??
    commands[0];
  return (
    <CodeBlock
      selectedId={`${prefix}-${selected?.packageManager}`}
      setSelectedId={(id) => {
        if (!id) return;
        setPackageManager(id.slice(prefix.length + 1));
      }}
    >
      <CodeBlockTabList aria-label="Package manager">
        {commands.map((command, index) => (
          <CodeBlockTab
            key={command.packageManager}
            id={`${prefix}-${command.packageManager}`}
            icon={command.icon && <FileIcon icon={command.icon} />}
            separator={!!index}
          >
            {command.packageManager}
          </CodeBlockTab>
        ))}
      </CodeBlockTabList>
      {/* One panel shows the selected form of the command. Name the command in
          the copy button to distinguish multiple blocks. */}
      <CodeBlockPanel
        single
        html={selected?.html}
        copy={{ value: selected?.text ?? "", label: `Copy ${selected?.text}` }}
        $prompt
      />
    </CodeBlock>
  );
}
