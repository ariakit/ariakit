import { CheckboxField } from "@ariakit/ui/components/checkbox.ariakit.react";
import {
  CodeBlock,
  CodeBlockPanel,
  CodeBlockTab,
  CodeBlockTabList,
} from "@ariakit/ui/components/code-block.ariakit.react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { CodeFilePanel } from "../code-file-panel.react.tsx";
import { FileIcon } from "../file-icon.react.tsx";
import { codeFileQuery } from "../use-code-file.ts";
import type { load } from "./index.server.ts";

type Props = ReturnType<typeof load>;

// A local server answers at once, so the skeleton would only flash.
const SLOW_NETWORK_DELAY = 1500;

export default function Example({ first, lazy }: Props) {
  const [slowNetwork, setSlowNetwork] = useState(true);
  // Keep the client above Suspense so it survives loading. Remounting this
  // example resets the cache. An app can share one client at the root.
  const [queryClient] = useState(() => new QueryClient());
  // Once a file loads, revisiting its tab skips the delay and uses the cache.
  const delay = slowNetwork ? SLOW_NETWORK_DELAY : 0;
  return (
    <QueryClientProvider client={queryClient}>
      <div className="grid w-xl max-w-full gap-3">
        <CheckboxField
          checked={slowNetwork}
          onChange={(event) => setSlowNetwork(event.target.checked)}
          className="justify-self-start"
        >
          Simulate a slow network
        </CheckboxField>
        <CodeBlock defaultSelectedId={first.name}>
          <CodeBlockTabList aria-label="Files">
            <CodeBlockTab
              id={first.name}
              icon={first.icon && <FileIcon icon={first.icon} />}
            >
              {first.name}
            </CodeBlockTab>
            {lazy.map((file) => (
              <CodeBlockTab
                key={file.name}
                id={file.name}
                icon={file.icon && <FileIcon icon={file.icon} />}
                separator
                // Prefetch on hover to give the request a head start.
                onPointerEnter={() => {
                  void queryClient.prefetchQuery(
                    codeFileQuery(file.url, delay),
                  );
                }}
              >
                {file.name}
              </CodeBlockTab>
            ))}
          </CodeBlockTabList>
          <CodeBlockPanel
            tabId={first.name}
            html={first.html}
            copy={first.text}
          />
          {lazy.map((file) => (
            <CodeFilePanel
              key={file.name}
              tabId={file.name}
              file={file}
              delay={delay}
            />
          ))}
        </CodeBlock>
      </div>
    </QueryClientProvider>
  );
}
