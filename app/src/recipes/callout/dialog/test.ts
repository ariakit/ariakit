import { click, press, q } from "@ariakit/test";
import { expect, test } from "vitest";

test("shows the caution in the dialog with its type word", async () => {
  const disclosure = q.button("Delete workspace");
  await click(disclosure);
  const dialog = q.within(q.alertdialog("Delete “Marketing site”?"));
  expect(dialog.button("Cancel")).toHaveFocus();
  expect(dialog.note()).toHaveTextContent(/^CautionThis also removes/);
  expect(q.alertdialog()).toHaveAccessibleDescription(
    "Members lose access to the workspace and its settings. Caution This also removes 12 deployments and 3 domains. You can't undo this.",
  );
  await press.Escape();
  expect(q.alertdialog.maybe()).toBeNull();
  expect(disclosure).toHaveFocus();
});
