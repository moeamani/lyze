import { expect, test } from "@playwright/test";
import { signIn, uniqueUser } from "./helpers";

test("sets up the thesis collection and publishes a survey with consent screening", async ({
  page,
  browser,
}, testInfo) => {
  test.setTimeout(120000);
  await signIn(page, uniqueUser(testInfo, "thesis"), undefined, {
    devMode: false,
  });
  await page
    .getByLabel("Workspace name")
    .fill(`Thesis ${testInfo.project.name}`);
  await page.getByRole("button", { name: "Create workspace" }).click();
  await expect(page).toHaveURL(/\/w\//);
  const root = new URL(page.url()).pathname;
  await page.goto(`${root}/projects`);
  await page
    .getByRole("button", { name: "Open or set up thesis project" })
    .click();
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "LMS design and cognitive load — Amani thesis",
    }),
  ).toBeVisible();
  const project = page.url();
  await expect(
    page.getByRole("link", { name: /Teacher survey/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Learner survey/ }),
  ).toBeVisible();
  await page.getByRole("link", { name: /Teacher survey/ }).click();
  await page.getByRole("link", { name: "Open form builder" }).click();
  await expect(page.getByRole("button", { name: /^Generate/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByText(/Published version 1/)).toBeVisible();
  await page.getByRole("link", { name: "Back to study" }).click();
  await page.getByRole("link", { name: "Share", exact: true }).click();
  const publicLink = await page
    .getByRole("textbox", { name: "Public link" })
    .inputValue();
  const context = await browser.newContext();
  const respondent = await context.newPage();
  await respondent.goto(publicLink);
  await expect(
    respondent.getByText(/I have read the information above/),
  ).toBeVisible();
  await respondent.getByText("No", { exact: true }).click();
  await respondent.getByRole("button", { name: "Submit", exact: true }).click();
  await expect(
    respondent.getByRole("heading", { name: "Thanks for your time" }),
  ).toBeVisible();
  await expect(respondent.getByText(/declined participation/)).toBeVisible();
  await context.close();
  const blocked = await page.request.get(`${project}/coding`);
  expect(blocked.status()).toBe(404);
  await page.goto(`${root}/projects`);
  await page
    .getByRole("link", { name: "Open thesis project", exact: true })
    .click();
  await expect(page).toHaveURL(project);
});
