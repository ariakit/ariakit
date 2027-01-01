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
import { useState } from "react";
import { getClientNameOnSystem } from "#app/lib/cli.ts";
import type { InstallPart } from "#app/lib/install.ts";
import { getInstallGuide } from "#app/lib/install.ts";
import type { Login } from "#app/lib/logins.ts";
import { CLI_GUIDE_PATH } from "#app/lib/paths.ts";
import { endLogin } from "#app/lib/plus-client.react.ts";
import {
  CodeBlock,
  CodeBlockCode,
} from "#app/plus/ui/components/code-block.ariakit.react.tsx";
import { AgentIcon } from "./agent-icons.react.tsx";
import { FormError } from "./fields.react.tsx";
import { useFlow } from "./flow.react.tsx";
import { restoreFocus } from "./focus.ts";
import { useDateFormat, useTimeZone } from "./parts.react.tsx";
import { Part } from "./section.react.tsx";

/** The first thing to copy or to open. The guide has the rest. */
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

/** The first step for each agent. */
export function Agents() {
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
          <Link href={CLI_GUIDE_PATH}>All steps</Link>
        </Text>
      </div>
    </TabProvider>
  );
}

function useLoginTexts() {
  const { page } = useFlow();
  const zone = useTimeZone();
  const day = useDateFormat({ month: "short", day: "numeric" });
  const time = useDateFormat({ hour: "numeric", minute: "2-digit" });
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
 * The machines where a program uses the account. All agents on one machine
 * share a sign-in.
 */
function Machines() {
  const { account, reload } = useFlow();
  const [error, setError] = useState<string | null>(null);
  const getLoginTexts = useLoginTexts();
  const signOut = async (id: string) => {
    setError(null);
    setError(await endLogin(id));
    await reload();
    restoreFocus("connect");
  };
  return (
    <div className="grid grid-cols-1 gap-4">
      <FormError>{error}</FormError>
      <ul aria-label="Machines" className="grid grid-cols-1">
        {account.logins.map((login) => {
          const name = getClientNameOnSystem(login.system);
          const { used, signedIn } = getLoginTexts(login);
          return (
            <li
              key={login.id}
              className="flex items-center justify-between gap-4 py-3.5 shadow-[0_-1px_0_var(--ak-edge)] last:pb-0"
            >
              <span className="grid min-w-0">
                <span title={signedIn} className="truncate font-medium">
                  {name}
                </span>
                <Text $size="sm" $ink={70}>
                  {used}
                </Text>
              </span>
              <Button
                $size="sm"
                $lightnessPush
                onClick={() => signOut(login.id)}
              >
                Sign out
                <span className="sr-only">
                  {" "}
                  {name}. {signedIn}
                </span>
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Connects the agents of a person, and shows where they are connected. */
export function ConnectPart() {
  const { account } = useFlow();
  const connected = account.logins.length > 0;
  return (
    <Part
      name="connect"
      title={connected ? "Your agent" : "Connect your agent"}
      detail="It gets our examples and components."
      className="flex-1"
    >
      <Agents />
      {connected && <Machines />}
    </Part>
  );
}
