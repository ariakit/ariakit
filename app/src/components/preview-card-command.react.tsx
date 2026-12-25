/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { CopyButton } from "@ariakit/ui/components/copy-button.ariakit.react";
import { queryOptions, useQuery } from "@tanstack/react-query";
import type { NamesAnswer } from "ariakit/protocol";
import * as React from "react";
import { getCliCommand } from "#app/lib/cli.ts";

async function fetchCliNames() {
  const response = await fetch("/api/cli/v1/names");
  if (!response.ok) {
    throw new Error(`Couldn't load the names of the CLI: ${response.status}`);
  }
  const answer: NamesAnswer = await response.json();
  return answer.names;
}

/** The names that the CLI knows. All cards share one request for them. */
export const cliNamesQuery = queryOptions({
  queryKey: ["cli-names"],
  queryFn: fetchCliNames,
  // The names change only with a release.
  staleTime: Infinity,
  gcTime: Infinity,
  // Without the names, the code shows no command, which nobody has to know. The
  // rows of the code sidebar render one after the other, and each one would
  // send a failed request again.
  retry: false,
  retryOnMount: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
});

export interface PreviewCardCommandProps {
  /** The name of the example in the CLI, such as `dialog/side-sheet`. */
  name: string;
}

/**
 * A button that copies the command that adds an example to a project. An
 * example that is newer than the last release has a note in its place.
 */
export function PreviewCardCommand({ name }: PreviewCardCommandProps) {
  const { data: names } = useQuery(cliNamesQuery);
  if (!names) return null;
  // There is no release yet.
  if (!Object.keys(names).length) return null;
  if (!Object.hasOwn(names, name)) {
    return (
      <p className="self-center ak-ink-60">
        The CLI gets this example with the next release.
      </p>
    );
  }
  // The CLI shows the docs of some examples, but it can't add them.
  if (names[name] !== "add") return null;
  // On a phone, a long name breaks after its slash, not after a hyphen.
  const nameParts = name.split(/(?<=\/)/).map((part) => (
    <React.Fragment key={part}>
      <wbr />
      <span className="whitespace-nowrap">{part}</span>
    </React.Fragment>
  ));
  return (
    <CopyButton value={getCliCommand(`add ${name}`)} $border $size="sm">
      <span className="sr-only">Copy </span>
      <code className="block text-start">
        {getCliCommand("add ")}
        {nameParts}
      </code>
    </CopyButton>
  );
}
