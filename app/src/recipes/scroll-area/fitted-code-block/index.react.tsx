import {
  CodeBlock,
  CodeBlockCode,
} from "@ariakit/ui/components/code-block.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Scroller } from "@ariakit/ui/components/scroller.ariakit.react";
import type { load } from "./index.server.ts";

export default function Example({ code }: ReturnType<typeof load>) {
  return (
    <Frame $lighten $border $rounded="xl" $p="none" className="w-lg max-w-full">
      {/* $maxHeight tells the code block how tall the area is, so the whole
          block fits in view and the code scrolls inside it. */}
      <Scroller aria-label="Setup guide" $cover $p={4} $maxHeight="22rem">
        <div className="grid grid-cols-1 gap-4 text-sm">
          <p>
            Create a file named <strong>server.ts</strong> in the root of the
            project. The server answers every request with its path, and it has
            a route that a load balancer can call.
          </p>
          <CodeBlock title="server.ts">
            <CodeBlockCode html={code.html} copy={code.text} />
          </CodeBlock>
          <p>
            Start the server and open the health route in a browser. It shows
            the status ok and how long the server has run.
          </p>
          <p>
            Point the load balancer at the health route. It then sends no
            requests to a server that does not answer.
          </p>
        </div>
      </Scroller>
    </Frame>
  );
}
