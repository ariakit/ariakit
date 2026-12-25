import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";

/** A dialog as a person writes it with our component. */
export const dialogCode = `<DialogProvider>
        <DialogDisclosure>View details</DialogDisclosure>
        <Dialog>
          <DialogHeading>Project details</DialogHeading>
          <p>The project is ready.</p>
          <DialogDismiss>Close</DialogDismiss>
        </Dialog>
      </DialogProvider>`;

/** The import for it, from the path of our file. */
export function getDialogImport(path: string) {
  return `import {
  Dialog,
  DialogDisclosure,
  DialogDismiss,
  DialogHeading,
  DialogProvider,
} from "${path}";`;
}

/** The page of a Vite project with the dialog. */
export const viteApp = `${getDialogImport("./components/ui/dialog.tsx")}

export default function App() {
  return (
    <main>
      ${dialogCode}
    </main>
  );
}
`;

/** Opens the page of a project and checks that the dialog works. */
export async function checkDialog(page: Page, url: string) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto(url);
  const dialog = page.getByRole("dialog", { name: "Project details" });
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "View details" }).click();
  await expect(dialog).toBeVisible();
  // Without our styles, it has no box of its own.
  await expect(dialog).toHaveCSS("position", "fixed");
  await expect(dialog).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toBeHidden();
  expect(errors).toEqual([]);
}
