import { join } from "node:path";
import type { Plan } from "../src/protocol.ts";
import { readFile, writeFile } from "./utils/files.ts";
import { expect, test } from "./utils/fixtures.ts";
import { createProject, serveProject } from "./utils/project.ts";
import { getValue } from "./utils/results.ts";
import { signIn } from "./utils/sign-in.ts";
import { saveVersions } from "./utils/versions.ts";

/** A button that the person has already, such as one from another library. */
const theirButton = `import type { ComponentProps } from "react";

export function Button(props: ComponentProps<"button">) {
  return <button data-theirs {...props} />;
}
`;

test("a person uses our button in place of theirs, as the answer of add says", async ({
  page,
  folder,
  machine,
}) => {
  await saveVersions("second");
  const project = await createProject({
    kind: "next",
    path: join(folder, "My project"),
  });
  const { path } = project;
  writeFile(path, "components/ui/button.tsx", theirButton);
  // One import with the alias of the project, and one with a relative path.
  const pagePath = "app/page.tsx";
  writeFile(
    path,
    pagePath,
    `import { Button } from "@/components/ui/button";
import { Footer } from "../components/footer";

export default function Home() {
  return (
    <main>
      <Button>Save</Button>
      <Footer />
    </main>
  );
}
`,
  );
  const footerPath = "components/footer.tsx";
  writeFile(
    path,
    footerPath,
    `import { Button } from "./ui/button";

export function Footer() {
  return <Button>Help</Button>;
}
`,
  );
  await signIn({ page, machine, path });
  const plan = getValue(await machine.runJson<Plan>(path, "add", "ui/button"));
  expect(readFile(path, "components/ui/button.tsx")).toBe(theirButton);

  // Do only what the answer says.
  const message = plan.notes.find(({ code }) => code === "FOLDER")?.message;
  const change = message?.match(
    /such as (?<from>\S+) to (?<to>\S+)\. /,
  )?.groups;
  if (!change?.from || !change.to) throw new Error(`No change in: ${message}`);
  for (const file of [pagePath, footerPath]) {
    const code = readFile(path, file);
    writeFile(path, file, code.replace(change.from, change.to));
  }

  // The build checks the types too.
  using server = await serveProject(project);
  await page.goto(server.url);
  for (const name of ["Save", "Help"]) {
    const button = page.getByRole("button", { name });
    await expect(button).toHaveClass(/ui-button/);
    await expect(button).not.toHaveAttribute("data-theirs");
  }
});
