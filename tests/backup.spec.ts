import { readFile } from "node:fs/promises";
import { expect, test, type Locator, type Page } from "@playwright/test";

async function exportFrom(page: Page, button: Locator) {
  const [download] = await Promise.all([page.waitForEvent("download"), button.click()]);
  return {
    name: download.suggestedFilename(),
    data: JSON.parse(await readFile((await download.path())!, "utf8")),
  };
}

async function savedSample(page: Page) {
  await page.goto("/editor", { waitUntil: "networkidle" });
  await page.getByText("Try a sample project").click();
  await page.getByLabel("Project name").fill("Backup art");
  await page.getByText("solid", { exact: true }).click();
  await page.getByRole("button", { name: "Local projects", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Local projects" });
  await dialog.getByText("Save project locally").click();
  await expect(dialog.getByText("Backup art")).toBeVisible();
  return dialog;
}

test("export a backup, delete, import twice and reopen with style and image intact", async ({ page }) => {
  const dialog = await savedSample(page);
  await expect(dialog.getByText(/Modified (just now|now|\d+ seconds? ago)/)).toBeVisible();
  const exported = await exportFrom(page, dialog.getByTitle("Export backup"));
  expect(exported.name).toBe("Backup art.screentoclean.json");
  expect(exported.data).toMatchObject({ format: "screentoclean-backup", version: 1 });
  expect(exported.data.projects).toHaveLength(1);
  const [entry] = exported.data.projects;
  expect(entry.project).toMatchObject({ version: 1, name: "Backup art" });
  expect(entry.project.style.backgroundType).toBe("solid");
  expect(entry.source.type).toBe("image/svg+xml");
  const sample = await page.request.get("/sample.svg");
  expect(entry.source.base64).toBe((await sample.body()).toString("base64"));

  page.once("dialog", (confirm) => confirm.accept());
  await dialog.getByTitle("Delete project").click();
  await expect(dialog.getByText("No matching screenshots")).toBeVisible();

  const file = { name: exported.name, mimeType: "application/json", buffer: Buffer.from(JSON.stringify(exported.data)) };
  await dialog.getByLabel("Backup file").setInputFiles(file);
  await expect(dialog.getByText("Imported 1 project.")).toBeVisible();
  await dialog.getByLabel("Backup file").setInputFiles(file);
  await expect(dialog.getByRole("button", { name: /^Backup art Modified/ })).toHaveCount(2);

  const again = await exportFrom(page, dialog.getByTitle("Export backup").first());
  expect(again.data.projects[0].project.style).toEqual(entry.project.style);
  expect(again.data.projects[0].source).toEqual(entry.source);
  expect(again.data.projects[0].project.id).not.toBe(entry.project.id);

  const all = await exportFrom(page, dialog.getByText("Export all"));
  expect(all.data.projects).toHaveLength(2);

  page.once("dialog", (confirm) => confirm.accept());
  await dialog.getByRole("button", { name: /^Backup art Modified/ }).first().click();
  await expect(dialog).toBeHidden();
  await expect(page.getByLabel("Project name")).toHaveValue("Backup art");
  await expect(page.locator("#screenshot-preview img")).toBeVisible();
  await expect(page.getByText("solid", { exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("rename a project from the list", async ({ page }) => {
  const dialog = await savedSample(page);
  await dialog.getByTitle("Rename project").click();
  await dialog.getByLabel("Rename project").fill("Launch hero");
  await dialog.getByLabel("Rename project").press("Enter");
  await expect(dialog.getByText("Launch hero")).toBeVisible();
  await expect(page.getByLabel("Project name")).toHaveValue("Launch hero");
});

test("refuses corrupted, foreign and future backups without creating projects", async ({ page }) => {
  await page.goto("/editor", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Local projects", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Local projects" });
  const cases: [unknown, RegExp][] = [
    ["{ not json", /not valid JSON/],
    [{ format: "something-else", version: 1, projects: [] }, /not a ScreenToClean backup/],
    [{ format: "screentoclean-backup", version: 99, projects: [] }, /newer version/],
    [
      {
        format: "screentoclean-backup",
        version: 1,
        projects: [
          {
            project: { version: 1, name: "x", modified: 1, style: {} },
            source: { type: "text/html", base64: "PHNjcmlwdD4=" },
          },
        ],
      },
      /unsupported image type/,
    ],
  ];
  for (const [content, message] of cases) {
    const text = typeof content === "string" ? content : JSON.stringify(content);
    await dialog
      .getByLabel("Backup file")
      .setInputFiles({ name: "bad.screentoclean.json", mimeType: "application/json", buffer: Buffer.from(text) });
    await expect(dialog.getByRole("alert")).toHaveText(message);
    await expect(dialog.getByTitle("Export backup")).toHaveCount(0);
  }
});

test("shortcuts dialog opens with ? and closes with Escape", async ({ page }) => {
  await page.goto("/editor", { waitUntil: "networkidle" });
  const commands = page.getByTitle("Commands (⌘/Ctrl K)");
  await commands.focus();
  await page.keyboard.press("?");
  const dialog = page.getByRole("dialog", { name: "Keyboard shortcuts" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "Annotate" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(commands).toBeFocused();
});
