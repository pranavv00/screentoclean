import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { detectors, findSensitive, type DetectorId, type OcrLine } from "../src/lib/redact";

const W = 600,
  H = 400;
type Rect = [x: number, y: number, w: number, h: number];
type Stats = { mean: number; g: number };

const cases: Record<DetectorId, { hit: string[]; miss: string[] }> = {
  email: { hit: ["jane.doe@example.com", "Mail: a+b@mail.co.uk"], miss: ["@handle", "user at example dot com"] },
  phone: {
    hit: ["Call (415) 555-0132", "+44 20 7946 0958", "415-555-0132"],
    miss: ["2024-01-15", "v1.2.3", "Order 12345"],
  },
  "url-secret": {
    hit: ["https://admin:hunter22@db.example.com", "https://x.io/cb?token=abcd1234efgh"],
    miss: ["https://example.com/docs?page=2", "http://localhost:3000"],
  },
  ip: {
    hit: ["host 192.168.1.20", "2001:db8:85a3::8a2e:370:7334", "fe80:0:0:0:200:f8ff:fe21:67cf"],
    miss: ["version 1.2.3", "999.1.1.1", "12:30:45", "std::vector"],
  },
  card: { hit: ["4242 4242 4242 4242", "5555-5555-5555-4444"], miss: ["4242 4242 4242 4241", "1234567890123"] },
  iban: { hit: ["GB82 WEST 1234 5698 7654 32", "DE89370400440532013000"], miss: ["GB82 WEST 1234 5698 7654 33"] },
  token: {
    hit: [
      "sk_live_51HxQ9aZ7Lp3Kd8Vm2Nc",
      "ghp_aBcDeFgHiJkLmNoPqRsTuVwXyZ0123456789",
      "xoxb-1234567890-abcdefghij",
      "AKIAIOSFODNN7EXAMPLE",
      "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U",
      "Zx8Qp2Lm7Rt4Vb9Nc3Kd6Hf1Js5Wg0YeTa",
    ],
    miss: [
      "skeleton-key-component",
      "3f786850e387550fdab836ed7e6dc881de23001b",
      "123e4567-e89b-12d3-a456-426614174000",
      "this_is_a_long_snake_case_identifier_name",
    ],
  },
  "private-key": { hit: ["-----BEGIN RSA PRIVATE KEY-----"], miss: ["-----BEGIN PUBLIC KEY-----"] },
  "secret-label": {
    hit: ["password: hunter22", "STRIPE_SECRET_KEY=abc123"],
    miss: ["Forgot password?", "Reset your secret question"],
  },
  dob: { hit: ["DOB: 04/12/1988", "Date of birth 1988-04-12"], miss: ["Due 04/12/1988", "Updated 2024-01-15"] },
  address: { hit: ["1600 Pennsylvania Avenue", "221 Baker Street"], miss: ["3 items in cart", "Step 2 Continue"] },
};

test("every detector accepts its true cases and rejects its false ones", () => {
  for (const { id, test: matches } of detectors) {
    for (const text of cases[id].hit) expect(matches(text), `${id} should match ${text}`).toBe(true);
    for (const text of cases[id].miss) expect(matches(text), `${id} should not match ${text}`).toBe(false);
  }
});

test("findings mask only the matching words when OCR gives word boxes", () => {
  const word = (text: string, x0: number) => ({ text, bbox: { x0, y0: 10, x1: x0 + 50, y1: 30 } });
  const words = [word("Contact", 0), word("jane@x.io", 60), word("now", 120)];
  const line: OcrLine = { text: "Contact jane@x.io now", bbox: { x0: 0, y0: 10, x1: 170, y1: 30 }, words };
  const [email] = findSensitive([line], 400, 100);
  expect(email.detector).toBe("email");
  expect(email.x).toBeGreaterThan(50);
  expect(email.x + email.w).toBeLessThan(120);
  const cardWords = [word("Card", 0), word("4242", 60), word("4242", 120), word("4242", 180), word("4242", 240)];
  const card: OcrLine = { text: "Card 4242 4242 4242 4242", bbox: { x0: 0, y0: 10, x1: 290, y1: 30 }, words: cardWords };
  const found = findSensitive([card], 400, 100).find((f) => f.detector === "card")!;
  expect(found.x).toBeGreaterThan(50);
  const bare: OcrLine = { ...line, words: [] };
  expect(findSensitive([bare], 400, 100)[0].x).toBe(0);
});

type Placed = Record<"mail" | "email" | "card" | "key", Rect>;

/** Pastes a 600×400 white screenshot; "secrets" writes an email, card number and API key and returns where. */
async function open(page: Page, pattern: "white" | "secrets") {
  await page.goto("/editor", { waitUntil: "networkidle" });
  const placed = await page.evaluate(
    async ({ pattern, W, H }) => {
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#000";
      ctx.font = "28px Arial";
      ctx.textBaseline = "top";
      const rects: Record<string, [number, number, number, number]> = {};
      const put = (name: string | null, text: string, x: number, y: number) => {
        ctx.fillText(text, x, y);
        if (name) rects[name] = [x, y, ctx.measureText(text).width, 24];
        return x + ctx.measureText(text + " ").width;
      };
      if (pattern === "secrets") {
        put("email", "jane.doe@example.com", put("mail", "Mail:", 30, 50), 50);
        put("card", "4242 4242 4242 4242", put(null, "Card", 30, 170), 170);
        put("key", "sk_live_51HxQ9aZ7Lp3Kd8Vm2Nc", put(null, "Key", 30, 290), 290);
      }
      const blob = await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b!)));
      const data = new DataTransfer();
      data.items.add(new File([blob], "shot.png", { type: "image/png" }));
      window.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data }));
      return rects;
    },
    { pattern, W, H },
  );
  await page.getByRole("button", { name: /Crop, annotate/ }).click();
  const dialog = page.getByRole("dialog");
  const canvas = dialog.locator("canvas");
  await expect(canvas).toBeVisible();
  async function at(x: number, y: number) {
    const r = (await canvas.boundingBox())!;
    return { x: r.x + (x * r.width) / W, y: r.y + (y * r.height) / H };
  }
  return {
    placed: placed as Placed,
    dialog,
    async draw(x: number, y: number, w: number, h: number, shift = false) {
      const a = await at(x, y),
        b = await at(x + w, y + h);
      await page.mouse.move(a.x, a.y);
      await page.mouse.down();
      if (shift) await page.keyboard.down("Shift");
      await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2);
      await page.mouse.move(b.x, b.y);
      await page.mouse.up();
      if (shift) await page.keyboard.up("Shift");
    },
    async click(x: number, y: number) {
      const a = await at(x, y);
      await page.mouse.click(a.x, a.y);
    },
  };
}

/** Closes the editor, exports the PNG and measures mean luma and mean green of each rect in screenshot pixels. */
async function exported(page: Page, rects: Rect[]) {
  await page.getByRole("dialog").getByText("Done", { exact: true }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const bytes = await readFile(await (await download).path());
  return page.evaluate(
    async ({ data, rects, W, H }) => {
      const frame = document.getElementById("screenshot-preview")!;
      const shot = frame.querySelector<HTMLImageElement>("img[alt='Uploaded screenshot']")!;
      const outer = frame.getBoundingClientRect(),
        inner = shot.getBoundingClientRect();
      const img = new Image();
      img.src = "data:image/png;base64," + data;
      await img.decode();
      const k = img.width / outer.width;
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d")!;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        img,
        (inner.left - outer.left) * k,
        (inner.top - outer.top) * k,
        inner.width * k,
        inner.height * k,
        0,
        0,
        W,
        H,
      );
      return rects.map(([x, y, w, h]) => {
        const px = ctx.getImageData(Math.round(x), Math.round(y), Math.round(w), Math.round(h)).data;
        let sum = 0,
          g = 0;
        for (let i = 0; i < px.length; i += 4) {
          sum += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
          g += px[i + 1];
        }
        return { mean: sum / (px.length / 4), g: g / (px.length / 4) };
      });
    },
    { data: bytes.toString("base64"), rects, W, H },
  ) as Promise<Stats[]>;
}

const shrink = ([x, y, w, h]: Rect, by = 3): Rect => [x + by, y + by, w - by * 2, h - by * 2];

test("smart redact masks the secret words in one undo step and a magnifier cannot reveal them", async ({ page }) => {
  test.setTimeout(90000);
  const { dialog, draw, placed } = await open(page, "secrets");
  await dialog.getByRole("button", { name: "Redact", exact: true }).click();
  await dialog.getByText("Scan for sensitive information").click();
  for (const name of [/^Email · \d/, /^Card number · \d/, /^API key or token · \d/])
    await expect(dialog.getByRole("checkbox", { name })).toBeChecked({ timeout: 45000 });
  await expect(dialog.getByText(/can miss secrets/)).toBeVisible();
  await dialog.getByRole("button", { name: "Redact all selected" }).click();
  const masks = await dialog.getByText(/ mask \d+$/).count();
  expect(masks).toBeGreaterThanOrEqual(3);
  await dialog.getByText("Undo", { exact: true }).click();
  await expect(dialog.getByText("Layers · 0")).toBeVisible();
  await dialog.getByText("Redo", { exact: true }).click();
  await expect(dialog.getByText(`Layers · ${masks}`)).toBeVisible();
  // A magnifier centred on the card number samples the already-redacted scene.
  const [cx, cy, cw] = placed.card;
  await dialog.getByRole("button", { name: "Magnifier", exact: true }).click();
  await draw(cx + cw / 2 - 30, cy + 12 - 30, 60, 60);
  const [email, card, key, mail, magnified] = await exported(page, [
    shrink(placed.email),
    // The card's left end, clear of the magnifier ring drawn over its middle.
    [placed.card[0] + 3, placed.card[1] + 3, 40, 18],
    shrink(placed.key),
    shrink(placed.mail, 1),
    [cx + cw / 2 - 8, cy + 12 - 8, 16, 16],
  ]);
  expect(email.mean).toBeLessThan(2);
  expect(card.mean).toBeLessThan(2);
  expect(key.mean).toBeLessThan(2);
  expect(magnified.mean).toBeLessThan(2);
  // "Mail:" sits beside the email on the same line and keeps its white background.
  expect(mail.mean).toBeGreaterThan(150);
});

test("curved and double-headed arrows ink the curve and select on it, not in the empty corner", async ({ page }) => {
  const { dialog, draw, click } = await open(page, "white");
  await dialog.getByRole("button", { name: "Arrow", exact: true }).click();
  await draw(100, 150, 400, 0);
  await dialog.getByLabel("Curved").check();
  await dialog.getByLabel("Double-headed").check();
  const layer = dialog.getByRole("button", { name: "Arrow 1" });
  await dialog.getByRole("button", { name: "Select", exact: true }).click();
  await click(110, 240);
  await expect(layer).toHaveAttribute("aria-pressed", "false");
  await click(300, 250);
  await expect(layer).toHaveAttribute("aria-pressed", "true");
  const [curve, chord, startHead] = await exported(page, [
    [298, 247, 4, 4],
    [298, 148, 4, 4],
    [103, 170, 3, 3],
  ]);
  expect(curve.g).toBeLessThan(150);
  expect(chord.g).toBeGreaterThan(240);
  expect(startHead.g).toBeLessThan(150);
});

test("dashed lines leave gaps and text background and weight change the export", async ({ page }) => {
  const { dialog, draw, click } = await open(page, "white");
  await dialog.getByRole("button", { name: "Line", exact: true }).click();
  await draw(50, 350, 500, 0);
  await dialog.getByLabel("Dashed").check();
  await dialog.getByRole("button", { name: "Text", exact: true }).click();
  await dialog.getByLabel("New text").fill("Hello");
  await click(60, 40);
  await dialog.getByLabel("Background").check();
  await dialog.getByLabel("Background color").fill("#000000");
  await click(60, 140);
  await dialog.getByLabel("Bold").uncheck();
  await click(60, 220);
  await expect(dialog.getByText("Layers · 4")).toBeVisible();
  const row = Array.from({ length: 480 }, (_, i): Rect => [60 + i, 349, 1, 2]);
  const [backdrop, regular, bold, ...line] = await exported(page, [
    [56, 36, 3, 3],
    [60, 140, 70, 30],
    [60, 220, 70, 30],
    ...row,
  ]);
  expect(backdrop.mean).toBeLessThan(10);
  expect(bold.mean).toBeLessThan(regular.mean - 5);
  expect(line.filter((p) => p.g > 240).length).toBeGreaterThan(80);
  expect(line.filter((p) => p.g < 150).length).toBeGreaterThan(80);
});

test("measure labels length and Shift labels width × height in source pixels", async ({ page }) => {
  const { dialog, draw } = await open(page, "white");
  await dialog.getByRole("button", { name: "Measure", exact: true }).click();
  await draw(100, 100, 300, 200);
  const value = async (key: string) => Number(await dialog.getByLabel(key, { exact: true }).inputValue());
  const w = await value("W"),
    h = await value("H");
  expect(Math.abs(w - 300)).toBeLessThanOrEqual(1);
  await expect(dialog.getByLabel("Measurement")).toHaveText(`${Math.round(Math.hypot(w, h))} px`);
  await draw(150, 50, 200, 120, true);
  const bw = await value("W"),
    bh = await value("H");
  await expect(dialog.getByLabel("Measurement")).toHaveText(`${bw} × ${bh}`);
});
