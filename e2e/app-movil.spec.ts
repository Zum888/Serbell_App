import { expect, test, type Page } from "@playwright/test";

async function onboard(page: Page) {
  await page.getByTestId("welcome-create").click();
  await expect(page.getByTestId("cognito-screen")).toBeVisible();
  await expect(page.getByTestId("cognito-email")).toHaveValue("padrino@constructorany.example");
  await page.getByTestId("cognito-password").fill("weak");
  await page.getByTestId("cognito-submit").click();
  await expect(page.locator("p[role=alert]")).toContainText("política");
  await page.getByTestId("cognito-password").fill("Serbell#2026");
  await page.getByTestId("cognito-submit").click();

  await expect(page.getByTestId("cognito-code")).toHaveValue("123456");
  await page.getByTestId("cognito-verify").click();

  await expect(page.getByTestId("basics-first")).toHaveValue("Padrino");
  await expect(page.getByTestId("basics-phone")).toHaveValue("+1 (212) 555-0142");
  await page.getByTestId("basics-next").click();

  await expect(page.getByTestId("industry-Construcción")).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("business-next").click();

  await expect(page.getByTestId("company-name")).toHaveValue("Constructora New York");
  await page.getByTestId("onboarding-restart").click();
  await expect(page.getByTestId("onboarding-welcome")).toBeVisible();
  await page.getByTestId("welcome-create").click();
  await page.getByTestId("cognito-submit").click();
  await page.getByTestId("cognito-verify").click();
  await page.getByTestId("basics-next").click();
  await page.getByTestId("business-next").click();
  await page.getByTestId("company-next").click();

  for (const bank of ["Chase", "Bank of America", "Mercury"]) {
    if (bank === "Chase") await page.getByTestId("plaid-continue").click();
    else await page.getByTestId("plaid-another").click();
    await page.getByTestId("plaid-bank").filter({ hasText: bank }).click();
    await expect(page.getByTestId("plaid-user")).toHaveValue("user_good");
    await page.getByTestId("plaid-login").click();
    await page.getByTestId("plaid-connect").click();
    await expect(page.getByTestId("plaid-done")).toContainText(`${bank} quedó conectado`);
  }
  await page.getByTestId("plaid-finish").click();
  await page.getByTestId("onboarding-enter").click();
}

test("the web opens the mobile app, onboarding leads to a home that matches the brief", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("nav-app-movil").click();
  await expect(page).toHaveURL(/\/app\/bienvenida$/);
  await expect(page.getByTestId("onboarding-welcome")).toBeVisible();

  await onboard(page);

  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByTestId("home-greeting")).toContainText("Padrino.");
  await expect(page.getByTestId("bank-total")).toHaveText("$84,250");
  await expect(page.getByTestId("priority-receivables")).toContainText("Por cobrar $32,400");
  await expect(page.getByTestId("priority-receivables")).toContainText("$12,400 vencido");
  await expect(page.getByTestId("priority-payables")).toContainText("$6,800 esta semana");
  await expect(page.getByTestId("priority-receipts")).toContainText("4 compras sin comprobante");

  await page.getByTestId("bank-strip").click();
  const sheet = page.getByTestId("bank-sheet");
  await expect(sheet).toContainText("Chase Business ····4412");
  await expect(sheet).toContainText("$52,400");
  await expect(sheet).toContainText("no suman al disponible");
  await page.keyboard.press("Escape");

  await page.getByTestId("priority-receivables").click();
  await expect(page.getByTestId("vista-cobrar")).toBeVisible();
  await page.getByTestId("reminder-open").first().click();
  await expect(page.getByTestId("reminder-sheet")).toContainText("INV-1042");
  await page.keyboard.press("Escape");

  await page.getByTestId("tab-finanzas").click();
  await expect(page.getByTestId("fin-cobrar")).toContainText("$32,400");
  await page.getByTestId("fin-rentabilidad").click();
  await expect(page.getByTestId("profit-prj_casa_y")).toHaveText("$12,500");
  await expect(page.getByTestId("profit-prj_casa_x")).toHaveText("$6,200");

  await page.getByTestId("tab-documentos").click();
  await page.getByTestId("vault-search").fill("Hudson");
  await expect(page.getByTestId("vault-row").first()).toBeVisible();
  await page.getByTestId("vault-search").fill("zzz");
  await expect(page.getByTestId("vault-empty")).toBeVisible();

  await page.getByTestId("tab-negocio").click();
  await expect(page.getByTestId("business-name")).toHaveText("Constructora New York");

  await page.getByTestId("tab-inicio").click();
  await page.getByTestId("composer-plus").click();
  await expect(page.getByTestId("capture-sheet")).toContainText("Tomar fotografía");
  await expect(page.getByTestId("capture-sheet")).toContainText("Fase 2");
  await page.getByTestId("capture-expense").click();
  await page.getByTestId("expense-vendor").fill("Home Depot");
  await page.getByTestId("expense-amount").fill("45.20");
  await page.getByTestId("expense-save").click();
  await expect(page.getByTestId("expense-saved")).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByTestId("composer-input").click();
  await expect(page.getByTestId("chat-screen")).toBeVisible();
  await page.getByTestId("chat-input").fill("¿Cuánto debo pagar esta semana?");
  await page.getByTestId("chat-send").click();
  await expect(page.getByTestId("chat-answer").last()).toContainText("$6,800");
});

test("a photo too small to read is saved as illegible, and a PDF can be linked to a purchase", async ({ page }) => {
  await page.goto("/app/bienvenida");
  await page.getByTestId("welcome-signin").click();
  await page.getByTestId("cognito-submit").click();
  await page.getByTestId("onboarding-enter").click();
  await expect(page.getByTestId("priority-receipts")).toContainText("4 compras");

  const tiny = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  await page.getByTestId("capture-gallery-input").setInputFiles({ name: "ticket.png", mimeType: "image/png", buffer: tiny });
  await expect(page.getByTestId("capture-illegible")).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByTestId("capture-document-input").setInputFiles({ name: "lowes.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%demo") });
  await expect(page.getByTestId("capture-saved")).toBeVisible();
  await page.getByTestId("capture-link").filter({ hasText: "Lowe's" }).click();
  await expect(page.getByTestId("capture-linked")).toContainText("Lowe's");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("priority-receipts")).toContainText("3 compras");
  await expect(page.getByTestId("priority-receipts")).toContainText("$1,495");

  await page.getByTestId("tab-documentos").click();
  await page.getByTestId("vault-filter-pendientes").click();
  await expect(page.getByTestId("vault-row").filter({ hasText: "ticket.png" })).toBeVisible();
});
