/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import type { CalloutTitleProps } from "@ariakit/ui/components/callout.ariakit.react";
import {
  Callout,
  CalloutTitle,
} from "@ariakit/ui/components/callout.ariakit.react";
import { Code } from "@ariakit/ui/components/code.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import { List, ListItem } from "@ariakit/ui/components/list.ariakit.react";
import { Prose } from "@ariakit/ui/components/prose.ariakit.react";
import { IconSparkles } from "@tabler/icons-react";
import {
  Example,
  ExampleGrid,
} from "#app/components/ariakit-ui-example.react.tsx";

// A title that a component of the app wraps. The callout finds only a
// CalloutTitle that is its direct child, so it also shows its default title.
function SectionTitle(props: CalloutTitleProps) {
  return <CalloutTitle render={<h3 />} {...props} />;
}

export default function CalloutExamples() {
  return (
    <ExampleGrid>
      <Example
        title="Types"
        description="Each type sets the color, the icon, and a default title with the type word."
        stretch
        code={`
          <Callout type="note">…</Callout>
          <Callout type="tip">…</Callout>
          <Callout type="important">…</Callout>
          <Callout type="warning">…</Callout>
          <Callout type="caution">…</Callout>
        `}
      >
        <Callout type="note">
          <p>Builds run in the order you push them.</p>
        </Callout>
        <Callout type="tip">
          <p>Pin a build to keep it after the next deploy.</p>
        </Callout>
        <Callout type="important">
          <p>Each deploy needs a passing build.</p>
        </Callout>
        <Callout type="warning">
          <p>Preview links are public.</p>
        </Callout>
        <Callout type="caution">
          <p>A rollback skips the database migrations.</p>
        </Callout>
      </Example>

      <Example
        title="Custom title"
        description="A CalloutTitle replaces the default title. The type word stays in a visually hidden text before it."
        stretch
        code={`
          <Callout type="warning">
            <CalloutTitle>Preview links are public</CalloutTitle>
            <p>…</p>
          </Callout>
        `}
      >
        <Callout type="warning">
          <CalloutTitle>Preview links are public</CalloutTitle>
          <p>Anyone with the link can open the preview.</p>
        </Callout>
      </Example>

      <Example
        title="Heading title"
        description="A title that starts a section renders a heading."
        stretch
        code={`
          <Callout type="caution">
            <CalloutTitle render={<h3 />}>Delete the workspace</CalloutTitle>
            <p>…</p>
          </Callout>
        `}
      >
        <Callout type="caution">
          <CalloutTitle render={<h3 />}>Delete the workspace</CalloutTitle>
          <p>This removes 12 deployments.</p>
        </Callout>
      </Example>

      <Example
        title="Default heading title"
        description="An empty CalloutTitle shows the type word, here as a heading."
        stretch
        code={`
          <Callout type="tip">
            <CalloutTitle render={<h3 />} />
            <p>…</p>
          </Callout>
        `}
      >
        <Callout type="tip">
          <CalloutTitle render={<h3 />} />
          <p>Press the period key to open the editor.</p>
        </Callout>
      </Example>

      <Example
        title="Hidden title"
        description="An empty CalloutTitle with $show={false} hides the type word for sighted readers only. The icon centers on the first line of the body."
        stretch
        code={`
          <Callout type="note">
            <CalloutTitle $show={false} />
            <p>…</p>
          </Callout>
        `}
      >
        <Callout type="note">
          <CalloutTitle $show={false} />
          <p>
            The team name shows up for everyone in a few minutes. Members who
            have the page open see it after a reload.
          </p>
        </Callout>
      </Example>

      <Example
        title="Wrapped title"
        description="A component that renders a CalloutTitle isn't a direct child, so the callout keeps its default title. The type word is still read once."
        stretch
        code={`
          function SectionTitle(props) {
            return <CalloutTitle render={<h3 />} {...props} />;
          }

          <Callout type="important">
            <SectionTitle>Billing moves to the new plan</SectionTitle>
            <p>…</p>
          </Callout>
        `}
      >
        <Callout type="important">
          <SectionTitle>Billing moves to the new plan</SectionTitle>
          <p>The next invoice uses the new prices.</p>
        </Callout>
      </Example>

      <Example
        title="Long title"
        description="A title that wraps keeps the icon on its first line."
        stretch
        code={`
          <Callout type="warning">
            <CalloutTitle>…</CalloutTitle>
            <p>…</p>
          </Callout>
        `}
      >
        <Callout type="warning">
          <CalloutTitle>
            Border widths change the radius of every nested frame in the card,
            so use the frame border
          </CalloutTitle>
          <p>Side borders that split a card stay out of the radius.</p>
        </Callout>
      </Example>

      <Example
        title="Rich body"
        description="A body with paragraphs, a list, inline code, and a link. The icon and the title take the color of the type, the link leans toward it, and plain text keeps its color."
        stretch
        code={`
          <Callout type="note">
            <p>…<Code>…</Code>…<Link>…</Link></p>
            <List>
              <ListItem>…</ListItem>
            </List>
          </Callout>
        `}
      >
        <Callout type="note">
          <p>
            Set <Code>PORT</Code> to change the port. See the{" "}
            <Link href="#server">server options</Link> for the rest.
          </p>
          <List>
            <ListItem>The default port is 4321.</ListItem>
            <ListItem>A port in use moves to the next one.</ListItem>
          </List>
          <p>The server prints the address when it starts.</p>
        </Callout>
      </Example>

      <Example
        title="Long code line"
        description="In a narrow column, a long line of code scrolls inside its block, and the callout keeps the width of the column."
        code={`
          <div className="w-64">
            <Callout type="tip">
              <p>…</p>
              <pre>…</pre>
            </Callout>
          </div>
        `}
      >
        <div className="grid w-64 max-w-full">
          <Callout type="tip">
            <p>Install the package:</p>
            <Frame
              render={<pre />}
              $layer
              $rounded="lg"
              $p={2}
              tabIndex={0}
              role="region"
              aria-label="Install command"
              className="overflow-x-auto font-mono text-sm"
            >
              npm install @ariakit/react @ariakit/ui @ariakit/tailwind
            </Frame>
          </Callout>
        </div>
      </Example>

      <Example
        title="Text sizes"
        description="The padding, the icon, and the gaps follow the font size."
        stretch
        code={`
          <Callout type="tip" className="text-sm">…</Callout>
          <Callout type="tip" className="text-xl">…</Callout>
        `}
      >
        <Callout type="tip" className="text-sm">
          <p>Small text, as in a popover.</p>
        </Callout>
        <Callout type="tip" className="text-xl">
          <p>Large text, as in a hero.</p>
        </Callout>
      </Example>

      <Example
        title="Right to left"
        description="The icon goes to the start edge of the line."
        stretch
        code={`
          <div dir="rtl">
            <Callout type="warning">…</Callout>
          </div>
        `}
      >
        <div dir="rtl" lang="ar">
          <Callout type="warning">
            <CalloutTitle>تحذير</CalloutTitle>
            <p>روابط المعاينة عامة.</p>
          </Callout>
        </div>
      </Example>

      <Example
        title="No type"
        description="Without a type, the callout is neutral, with no icon and no default title. An icon and a title can still be added."
        stretch
        code={`
          <Callout icon={<IconSparkles aria-hidden />}>
            <CalloutTitle>What's new</CalloutTitle>
            <p>…</p>
          </Callout>
        `}
      >
        <Callout icon={<IconSparkles aria-hidden />}>
          <CalloutTitle>What's new</CalloutTitle>
          <p>Comments now support reactions.</p>
        </Callout>
        <Callout>
          <p>A neutral callout with text only.</p>
        </Callout>
      </Example>

      <Example
        title="Icon"
        description="The icon prop replaces the icon of the type, and false hides it."
        stretch
        code={`
          <Callout type="note" icon={<IconSparkles aria-hidden />}>…</Callout>
          <Callout type="note" icon={false}>…</Callout>
        `}
      >
        <Callout type="note" icon={<IconSparkles aria-hidden />}>
          <p>Comments now support reactions.</p>
        </Callout>
        <Callout type="note" icon={false}>
          <p>Reactions show under each comment.</p>
        </Callout>
      </Example>

      <Example
        title="Solid"
        description='$kind="solid" fills the callout with the color of the type.'
        stretch
        code={`
          <Callout type="caution" $kind="solid">…</Callout>
        `}
      >
        <Callout type="caution" $kind="solid">
          <p>A rollback skips the database migrations.</p>
        </Callout>
      </Example>

      <Example
        title="Role"
        description="A role replaces the note role, such as the complementary role of a callout that is a labeled landmark. A render element alone keeps the note role."
        stretch
        code={`
          <Callout type="note" render={<aside />} role="complementary" aria-label="Release notes">…</Callout>
        `}
      >
        <Callout
          type="note"
          render={<aside />}
          role="complementary"
          aria-label="Release notes"
        >
          <p>Version 2 adds dark mode.</p>
        </Callout>
      </Example>

      <Example
        title="In prose"
        description="A callout in a Prose column follows the rhythm of the column, and its body keeps the muted color of the paragraphs."
        stretch
        code={`
          <Prose>
            <p>…</p>
            <Callout type="important">…</Callout>
            <p>…</p>
          </Prose>
        `}
      >
        <Prose>
          <p>Deploys start when a build passes on the main branch.</p>
          <Callout type="important">
            <p>A failed build blocks the deploy until the next push.</p>
          </Callout>
          <p>The deploy log shows each step.</p>
        </Prose>
      </Example>

      <Example
        title="In a list item"
        description="A callout in the item of a numbered list lines up with the text of the item, as a Markdown alert in a list item renders."
        stretch
        code={`
          <List ordered>
            <ListItem>
              <p>…</p>
              <Callout type="warning">…</Callout>
            </ListItem>
          </List>
        `}
      >
        <Prose>
          <List ordered>
            <ListItem>
              <p>Install the package.</p>
              <Callout type="warning">
                <p>Run it in the root of the project.</p>
              </Callout>
            </ListItem>
            <ListItem>
              <p>Import the styles in your CSS entry file.</p>
            </ListItem>
          </List>
        </Prose>
      </Example>

      <Example
        title="Actions"
        description="Buttons in the body follow the text."
        stretch
        code={`
          <Callout type="important">
            <CalloutTitle>…</CalloutTitle>
            <p>…</p>
            <div className="flex gap-2"><Button>…</Button></div>
          </Callout>
        `}
      >
        <Callout type="important">
          <CalloutTitle>Your trial ends in 3 days</CalloutTitle>
          <p>Add a payment method to keep your projects.</p>
          <div className="flex flex-wrap gap-2">
            <Button $layer="brand">Add payment method</Button>
          </div>
        </Callout>
      </Example>
    </ExampleGrid>
  );
}
