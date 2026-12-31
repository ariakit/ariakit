/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import * as ak from "@ariakit/react";
import { Avatar } from "@ariakit/ui/components/avatar.ariakit.react";
import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import {
  Disclosure,
  DisclosureContent,
} from "@ariakit/ui/components/disclosure.ariakit.react";
import { Glider } from "@ariakit/ui/components/glider.ariakit.react";
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import {
  Tab,
  TabLabel,
  TabList,
  TabPanel,
  TabProvider,
  TabSlot,
} from "@ariakit/ui/components/tabs.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { ChevronDown, Laptop } from "lucide-react";
import { useState } from "react";
import { McpIcon } from "#app/icons/mcp.react.tsx";
import { getClientNameOnSystem } from "#app/lib/cli.ts";
import type { InstallPart } from "#app/lib/install.ts";
import { getInstallGuide } from "#app/lib/install.ts";
import type { Login } from "#app/lib/logins.ts";
import { INSTALL_PATH } from "#app/lib/paths.ts";
import { endLogin } from "#app/lib/plus-client.react.ts";
import {
  CodeBlock,
  CodeBlockCode,
} from "#app/plus/ui/components/code-block.ariakit.react.tsx";
import { AgentIcon } from "./agent-icons.react.tsx";
import { FormError } from "./fields.react.tsx";
import { restoreFocus, useFlow } from "./flow.react.tsx";
import { useTimeZone } from "./parts.react.tsx";
import { Row, Rows, Section } from "./section.react.tsx";

/** The first thing to copy or to open. The install page has the rest. */
function getMainStep({ blocks }: InstallPart) {
  for (const block of blocks) {
    if (typeof block === "string") continue;
    if (block.type === "list") continue;
    return block;
  }
  return null;
}

function getAgents(origin: string) {
  const guide = getInstallGuide(origin);
  const server = guide.sections.find(({ id }) => id === "mcp-server");
  return [
    { ...guide.start.agent, title: "Prompt" },
    { ...guide.start.terminal, title: "Terminal" },
    ...(server?.tabs ?? []),
  ];
}

function AgentStep({ agent }: { agent: InstallPart }) {
  const step = getMainStep(agent);
  const isPrompt = agent.id === "agent";
  if (step?.type === "link") {
    return (
      <Button $layer="brand" render={<a href={step.href} />}>
        {step.label}
      </Button>
    );
  }
  if (!step) return null;
  return (
    <CodeBlock>
      <CodeBlockCode
        copy={{ value: step.code, label: isPrompt ? "Copy prompt" : "Copy" }}
        $wrap
      >
        {step.code}
      </CodeBlockCode>
    </CodeBlock>
  );
}

function Agents() {
  const { page } = useFlow();
  const agents = getAgents(page.origin);
  return (
    <TabProvider defaultSelectedId={agents[0]?.id}>
      <div className="grid grid-cols-1 gap-4">
        <TabList aria-label="Agent" $kind="segmented" $size="sm">
          <Glider />
          {agents.map(({ id, title }) => (
            <Tab key={id} id={id} $kind="segmented">
              <TabSlot aria-hidden>
                <AgentIcon id={id} />
              </TabSlot>
              <TabLabel>{title}</TabLabel>
            </Tab>
          ))}
        </TabList>
        {agents.map((agent) => (
          <TabPanel key={agent.id} tabId={agent.id}>
            <AgentStep agent={agent} />
          </TabPanel>
        ))}
        <Text $size="sm" render={<p />}>
          <Link href={INSTALL_PATH}>All steps</Link>
        </Text>
      </div>
    </TabProvider>
  );
}

function useLoginTexts() {
  const { page } = useFlow();
  const zone = useTimeZone();
  const timeZone = zone ?? "UTC";
  const day = new Intl.DateTimeFormat("en-US", {
    timeZone,
    month: "short",
    day: "numeric",
  });
  const time = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  });
  return ({ createdAt, lastUsedAt }: Login) => {
    const used = day.format(lastUsedAt);
    const signedIn = `Signed in on ${day.format(createdAt)}`;
    return {
      used: used === day.format(page.now) ? "Used today" : `Used on ${used}`,
      // Two machines can have the same system, so the time tells them apart.
      signedIn: zone ? `${signedIn}, ${time.format(createdAt)}` : signedIn,
    };
  };
}

/**
 * Connects the agents of a person with the MCP server. All of them on one
 * machine share a sign-in, so the list has machines.
 */
export function ConnectSection({ current }: { current?: boolean }) {
  const { account, reload } = useFlow();
  const { logins } = account;
  const connected = logins.length > 0;
  const [error, setError] = useState<string | null>(null);
  const getLoginTexts = useLoginTexts();
  const signOut = async (id: string) => {
    setError(null);
    setError(await endLogin(id));
    await reload();
    restoreFocus("connect");
  };
  if (!connected) {
    return (
      <Section
        step="connect"
        title="Connect your agent"
        label="Agent"
        current={current}
        icon={<McpIcon />}
      >
        <Text $ink={70} render={<p />} className="-mt-3">
          It gets our examples and components, and so does your terminal.
        </Text>
        <Agents />
      </Section>
    );
  }
  return (
    <Disclosure $p="none" $rounded="none" className="w-full">
      <Section
        step="connect"
        title="Machines"
        icon={<McpIcon />}
        end={
          <Button $size="sm" $lightnessPush render={<ak.Disclosure />}>
            <ButtonLabel>Connect another</ButtonLabel>
            <ButtonSlot className="transition-[rotate] duration-200 in-aria-expanded:rotate-180">
              <ChevronDown />
            </ButtonSlot>
          </Button>
        }
      >
        <div>
          <DisclosureContent body={<div className="pb-5" />}>
            <Agents />
          </DisclosureContent>
          <FormError>{error}</FormError>
          <Rows aria-label="Machines" className="-my-1.5">
            {logins.map((login) => {
              const { id, system } = login;
              const name = getClientNameOnSystem(system);
              const { used, signedIn } = getLoginTexts(login);
              return (
                <Row
                  key={id}
                  icon={
                    <Avatar $size={8} $rounded="lg">
                      <Laptop />
                    </Avatar>
                  }
                  title={<span title={signedIn}>{name}</span>}
                  detail={used}
                >
                  <Button $size="sm" onClick={() => signOut(id)}>
                    Sign out
                    <span className="sr-only">
                      {" "}
                      {name}. {signedIn}
                    </span>
                  </Button>
                </Row>
              );
            })}
          </Rows>
        </div>
      </Section>
    </Disclosure>
  );
}
