import { Callout } from "@ariakit/ui/components/callout.ariakit.react";
import { Code } from "@ariakit/ui/components/code.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import { Prose } from "@ariakit/ui/components/prose.ariakit.react";

export default function Example() {
  return (
    <Prose className="w-120 max-w-full">
      <Heading render={<h2 />}>Environment variables</Heading>
      <p>
        Put the API key in a <Code>.env</Code> file at the root of the project.
        The server reads it when it starts.
      </p>
      <Callout type="warning">
        <p>
          Don&apos;t commit the <Code>.env</Code> file. Anyone who can read the
          repository can use the key.
        </p>
      </Callout>
      <p>Restart the server after you change the file.</p>
    </Prose>
  );
}
