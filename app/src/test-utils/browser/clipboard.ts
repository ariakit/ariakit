import { onTestFinished, test } from "vitest";
import { cdp, commands } from "vitest/browser";

declare module "vitest/browser" {
  interface BrowserCommands {
    lockClipboard(): Promise<void>;
    unlockClipboard(): Promise<void>;
    writeClipboard(text: string): Promise<void>;
  }
}

// Keep other workers from copying over the value between a click and a read.
export const testClipboard = test.extend(
  "clipboard",
  { auto: true },
  async ({ onTestFinished }) => {
    onTestFinished(() => commands.unlockClipboard());
    await commands.lockClipboard();
    return {
      readText: () => navigator.clipboard.readText(),
      writeText: (text: string) => commands.writeClipboard(text),
    };
  },
);

// A click permits clipboard writes in Chromium unless we explicitly deny them.
export async function denyClipboardWrite() {
  const client = cdp();
  const { targetInfo } = await client.send("Target.getTargetInfo");
  const permission = {
    permission: { name: "clipboard-write" },
    origin: location.origin,
    browserContextId: targetInfo.browserContextId,
  };
  await client.send("Browser.setPermission", {
    ...permission,
    setting: "denied",
  });
  onTestFinished(async () => {
    await client.send("Browser.setPermission", {
      ...permission,
      setting: "granted",
    });
  });
}
