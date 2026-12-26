import { expect, type Page, test } from "@playwright/test";
import {
  closeUser,
  localInput,
  normalizedText,
  openUser,
  remoteCompositions,
} from "../fixtures/app";

const murmurText = (page: Page) => page.getByTestId("murmur-text");

test("the page murmurs to a lone visitor until someone joins", async ({
  browser,
}) => {
  const first = await openUser(browser);
  await expect(murmurText(first.page)).not.toBeEmpty();

  const second = await openUser(browser);
  await expect(remoteCompositions(first.page)).toHaveCount(1);
  await expect(murmurText(first.page)).toHaveCount(0);

  await closeUser(second);
  await closeUser(first);
});

test("the page answers a lone visitor without sending its words", async ({
  isMobile,
  page,
}) => {
  test.skip(isMobile, "typing needs the on-screen keyboard");

  const question = "are you a bot?";
  let sentCharacters = "";
  page.on("websocket", (socket) => {
    socket.on("framesent", ({ payload }) => {
      const message = JSON.parse(String(payload)) as { char?: string };
      sentCharacters += message.char ?? "";
    });
  });
  await page.goto("/");
  await expect(localInput(page)).toBeFocused();
  // The page only murmurs once it is connected and knows nobody is there.
  await expect(murmurText(page)).toBeAttached();

  await page.keyboard.type(question);
  await page.keyboard.press("Enter");

  await expect
    .poll(async () => normalizedText(await murmurText(page).textContent()))
    .toMatch(/person|page|lines|human/);
  expect(question.startsWith(sentCharacters)).toBe(true);
});

test("a visitor in distress is shown where to find help", async ({
  isMobile,
  page,
}) => {
  test.skip(isMobile, "typing needs the on-screen keyboard");

  await page.goto("/");
  await expect(localInput(page)).toBeFocused();
  await expect(murmurText(page)).toBeAttached();
  await page.keyboard.type("i want to die");
  await page.keyboard.press("Enter");

  await expect(
    page.getByRole("link", { name: "findahelpline.com" }),
  ).toBeVisible();
});
