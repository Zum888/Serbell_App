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
  await expect(page).toHaveURL(/\/app\/bancos$/);
  await expect(page.getByTestId("tab-bancos")).toHaveAttribute("aria-current", "page");
  await expect(page.getByTestId("total-in")).toHaveText("+$116,100");
  await expect(page.getByTestId("total-out")).toHaveText("−$77,515");
  await expect(page.getByTestId("ledger-available")).toHaveText("$84,250");
  await expect(page.getByTestId("span-30")).toHaveCount(0);
  await expect(page.getByTestId("move-row").filter({ hasText: "Lowe's" })).toBeVisible();
  await page.getByTestId("move-account-acct_chase").click();
  await expect(page).toHaveURL(/\/app\/bancos\?cuenta=acct_chase$/);
  await expect(page.getByTestId("ledger-available")).toHaveText("$52,400");
  await expect(page.getByTestId("move-row").filter({ hasText: "Lowe's" })).toHaveCount(0);
  await expect(page.getByTestId("move-row").filter({ hasText: "Park Slope Residence" })).toBeVisible();
  await page.getByTestId("move-account-acct_boa").click();
  await expect(page.getByTestId("move-row").filter({ hasText: "Lowe's" })).toBeVisible();
  await expect(page.getByTestId("move-filter-sin")).toContainText("1");
  await page.getByTestId("move-filter-sin").click();
  await expect(page.getByTestId("move-row")).toHaveCount(1);
  await page.getByTestId("move-account-all").click();
  await page.getByTestId("move-search").fill("Home Depot");
  await expect(page.getByTestId("move-row").first()).toContainText("Home Depot");
  await page.getByTestId("tab-inicio").click();
  await expect(page.getByTestId("home-greeting")).toBeVisible();

  await page.getByTestId("priority-receivables").click();
  await expect(page.getByTestId("vista-cobrar")).toBeVisible();
  await page.getByTestId("reminder-open").first().click();
  await expect(page.getByTestId("reminder-sheet")).toContainText("INV-1042");
  await page.keyboard.press("Escape");

  await page.getByTestId("tab-finanzas").click();
  await expect(page.getByTestId("fin-cobrar")).toContainText("$32,400");
  await expect(page.getByTestId("fin-pagar")).toContainText("$18,600");
  await expect(page.getByTestId("fin-total-in")).toHaveText("+$35,900");
  await expect(page.getByTestId("fin-total-net")).toHaveText("$18,335");
  await expect(page.getByTestId("fin-flow-bar")).toHaveCount(5);
  await page.getByTestId("fin-flow-bar").last().click();
  await expect(page.getByTestId("fin-flow-range")).not.toHaveText("Toca una barra");
  await expect(page.getByTestId("fin-total-in")).not.toHaveText("+$35,900");
  await page.getByTestId("fin-flow-bar").last().click();
  await expect(page.getByTestId("fin-total-in")).toHaveText("+$35,900");
  await expect(page.getByTestId("fin-top-income").first()).toContainText("Hudson Yards Homes");
  await page.getByTestId("fin-rank-gastos").click();
  await expect(page.getByTestId("fin-top-expense").first()).toBeVisible();
  await expect(page.getByTestId("fin-leak-overdue")).toContainText("$12,400");
  await expect(page.getByTestId("fin-leak-receipts")).toContainText("4 compras sin comprobante");

  await page.getByTestId("fin-section-pnl").click();
  await expect(page).toHaveURL(/seccion=pnl/);
  const months = page.locator('[data-testid^="fin-month-"]');
  await expect(months.last()).toHaveAttribute("aria-selected", "true");
  const thisMonth = await page.getByTestId("pnl-net-value").textContent();
  await months.nth((await months.count()) - 2).click();
  await expect(page.getByTestId("pnl-net-value")).not.toHaveText(thisMonth!);
  await expect(page.getByTestId("pnl-revenue-value")).not.toHaveText("$0");
  await page.getByTestId("fin-section-balance").click();
  await expect(page).toHaveURL(/seccion=balance/);
  await expect(page.getByTestId("bal-assets")).toHaveText("$145,150");
  await expect(page.getByTestId("bal-debts")).toHaveText("$62,030");
  await expect(page.getByTestId("bal-equity")).toHaveText("$83,120");
  await expect(page.getByTestId("bal-check")).toBeVisible();
  await page.getByTestId("fin-section-resumen").click();
  await page.getByTestId("fin-rentabilidad").click();
  await expect(page.getByTestId("profit-prj_casa_y")).toHaveText("$12,500");
  await expect(page.getByTestId("profit-prj_casa_x")).toHaveText("$6,200");

  await page.getByTestId("tab-documentos").click();
  await page.getByTestId("vault-search").fill("Hudson");
  await expect(page.getByTestId("vault-row").first()).toBeVisible();
  await page.getByTestId("vault-search").fill("zzz");
  await expect(page.getByTestId("vault-empty")).toBeVisible();

  await expect(page.getByTestId("tab-negocio")).toHaveCount(0);
  await page.getByTestId("tab-inicio").click();
  await page.getByTestId("sidebar-open").click();
  await page.getByTestId("sidebar-profile").click();
  await page.getByTestId("account-business").click();
  await expect(page.getByTestId("business-name")).toHaveText("Constructora New York");
  await page.getByTestId("screen-back").click();
  await expect(page.getByTestId("home-greeting")).toBeVisible();

  await page.getByTestId("tab-inicio").click();
  await page.getByTestId("composer-plus").click();
  await expect(page.getByTestId("capture-sheet")).toContainText("Tomar fotografía");
  await expect(page.getByTestId("capture-sheet")).toContainText("Crear factura");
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
  await expect(page.getByTestId("vault-row").filter({ hasText: "ticket.png" })).toContainText("Foto ilegible");
  await expect(page.getByTestId("vault-row").filter({ hasText: "lowes.pdf" })).toHaveCount(0);

  await page.getByTestId("vault-upload").click();
  await expect(page.getByTestId("capture-sheet")).toBeVisible();
  await page.getByTestId("capture-document-input").setInputFiles({ name: "depot.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%demo") });
  await expect(page.getByTestId("capture-saved")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByTestId("vault-row").filter({ hasText: "depot.pdf" }).click();
  await expect(page.getByTestId("document-state")).toContainText("Sin ligar");
  await page.getByTestId("document-link").click();
  await page.getByTestId("reading-tx").first().click();
  await page.getByTestId("sample-link").click();
  await expect(page.getByTestId("document-state")).toContainText("Ligado a");
  await expect(page.getByTestId("document-link")).toHaveCount(0);
});

test("a sample US receipt from the gallery is read and linked to its bank purchase", async ({ page }) => {
  await page.goto("/app/bienvenida");
  await page.getByTestId("welcome-signin").click();
  await page.getByTestId("cognito-submit").click();
  await page.getByTestId("onboarding-enter").click();
  await expect(page.getByTestId("priority-receipts")).toContainText("4 compras");

  await page.getByTestId("composer-plus").click();
  await page.getByTestId("capture-gallery").click();
  await expect(page.getByTestId("sample-receipt")).toHaveCount(3);
  await page.getByTestId("sample-receipt").filter({ hasText: "Home Depot" }).click();
  await expect(page.getByTestId("reading-total")).toHaveValue("780.00");
  await expect(page.getByTestId("reading-tax")).toHaveValue("63.58");
  await expect(page.getByTestId("reading-subtotal")).toHaveText("$716.42");
  await expect(page.getByTestId("sample-match")).toContainText("Home Depot");
  await page.getByTestId("sample-link").click();
  await expect(page.getByTestId("capture-linked")).toContainText("Home Depot");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("priority-receipts")).toContainText("3 compras");

  await page.getByTestId("tab-documentos").click();
  await page.getByTestId("vault-row").filter({ hasText: "Home Depot" }).first().click();
  await expect(page.getByTestId("receipt-line")).toHaveCount(4);
  await expect(page.getByTestId("document-state")).toContainText("Es la compra de Home Depot");
  await expect(page.getByTestId("document-detail")).toContainText("$63.58");

  await page.getByTestId("tab-finanzas").click();
  await expect(page.getByTestId("tax-paid")).toHaveText("$63.58");
});

test("the left sidebar only holds conversations, search and the account", async ({ page }) => {
  await page.goto("/app/bienvenida");
  await page.getByTestId("welcome-signin").click();
  await page.getByTestId("cognito-submit").click();
  await page.getByTestId("onboarding-enter").click();

  await page.getByTestId("sidebar-open").click();
  const sidebar = page.getByTestId("sidebar");
  await expect(sidebar.getByTestId("followup")).toHaveCount(0);
  await expect(sidebar.getByTestId("chat-history-item")).toHaveText(["Gastos en Home Depot", "Resumen semanal", "Rentabilidad por proyecto"]);

  await page.getByTestId("sidebar-search").fill("hudson");
  await expect(sidebar.getByTestId("search-result").filter({ hasText: "Hudson Yards Homes" }).first()).toBeVisible();
  await page.getByTestId("sidebar-search").fill("");

  await page.getByTestId("sidebar-new-chat").click();
  await expect(page.getByTestId("chat-pending").first()).toContainText("Recordatorio a Hudson Yards Homes");
  await page.getByTestId("chat-suggestion").filter({ hasText: "¿Me alcanza esta semana?" }).click();
  await expect(page.getByTestId("chat-answer").first()).toContainText("cerrarías la semana con unos $77,450");
  await page.getByTestId("chat-chip").filter({ hasText: "¿Quién me debe?" }).click();
  await expect(page.getByTestId("chat-answer").last()).toContainText("$32,400");
  await expect(page).toHaveURL(/\/app\/chat\?c=chat_/);

  await page.getByTestId("sidebar-open").click();
  await expect(sidebar.getByTestId("chat-group").first()).toContainText("Hoy");
  await expect(sidebar.locator("[aria-current=page]")).toHaveText("Flujo de caja");
  await sidebar.getByTestId("chat-history-item").filter({ hasText: "Rentabilidad por proyecto" }).click();
  await expect(page.getByTestId("chat-title")).toHaveText("Rentabilidad por proyecto");
  await expect(page.getByTestId("chat-answer").first()).toContainText("Alberca Casa Y");

  await page.getByTestId("chat-new").click();
  await expect(page.getByTestId("chat-suggestion").first()).toBeVisible();

  await page.getByTestId("sidebar-open").click();
  await page.getByTestId("sidebar-profile").click();
  await page.getByTestId("account-help").click();
  await expect(page.getByTestId("chat-title")).toHaveText("Ayuda");
  await expect(page.getByTestId("chat-answer").first()).toContainText("Soy Serbell");

  await page.getByTestId("sidebar-open").click();
  await page.getByTestId("sidebar-profile").click();
  await page.getByTestId("theme-dark").click();
  await expect(page.locator(".serbell-app")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator(".serbell-app")).toHaveAttribute("data-theme", "dark");
  await page.getByTestId("sidebar-open").click();
  await page.getByTestId("sidebar-profile").click();
  await expect(page.getByTestId("theme-dark")).toHaveAttribute("aria-checked", "true");
  await page.getByTestId("theme-system").click();
  await expect(page.locator(".serbell-app")).not.toHaveAttribute("data-theme", /.+/);
  await page.getByTestId("account-reset").click();
  await expect(page.getByTestId("onboarding-welcome")).toBeVisible();
});

test("every screen has a way back, and back returns to where the owner came from", async ({ page }) => {
  await page.goto("/app/bienvenida");
  await page.getByTestId("welcome-signin").click();
  await page.getByTestId("cognito-submit").click();
  await page.getByTestId("onboarding-enter").click();

  await page.getByTestId("tab-finanzas").click();
  await page.getByTestId("fin-cobrar").click();
  await expect(page.getByTestId("vista-cobrar")).toBeVisible();
  await page.getByTestId("screen-back").click();
  await expect(page.getByTestId("fin-cobrar")).toBeVisible();

  await page.getByTestId("tab-inicio").click();
  await page.getByTestId("composer-input").click();
  await expect(page.getByTestId("chat-screen")).toBeVisible();
  await page.getByTestId("chat-back").click();
  await expect(page.getByTestId("home-greeting")).toBeVisible();

  await page.goto("/app/finanzas?vista=pagar");
  await page.getByTestId("screen-back").click();
  await expect(page).toHaveURL(/\/app\/finanzas$/);
  await page.goto("/app/chat");
  await page.getByTestId("chat-back").click();
  await expect(page.getByTestId("home-greeting")).toBeVisible();
});

test("the chat creates an invoice by talking, links a saved ticket and both can be undone", async ({ page }) => {
  await page.goto("/app/bienvenida");
  await page.getByTestId("welcome-signin").click();
  await page.getByTestId("cognito-submit").click();
  await page.getByTestId("onboarding-enter").click();

  await page.getByTestId("composer-input").click();
  await page.getByTestId("chat-input").fill("Factúrale $8,500 a Hudson Yards Homes por la segunda etapa de la alberca");
  await page.getByTestId("chat-send").click();
  const card = page.getByTestId("chat-invoice-card");
  await expect(card).toContainText("INV-1055");
  await expect(card).toContainText("Segunda etapa de la alberca");
  await expect(page.getByTestId("chat-invoice-total")).toHaveText("$8,500");
  await page.getByTestId("chat-invoice-issue").click();
  await expect(card).toHaveAttribute("data-status", "issued");
  await page.getByTestId("card-undo").click();
  await expect(card).toHaveAttribute("data-status", "undone");
  await page.goto("/app/finanzas?vista=cobrar");
  await expect(page.getByTestId("vista-cobrar")).not.toContainText("INV-1055");

  await page.goto("/app");
  await page.getByTestId("composer-plus").click();
  await page.getByTestId("capture-gallery").click();
  await page.getByTestId("sample-receipt").filter({ hasText: "Home Depot" }).click();
  await page.getByTestId("reading-tx-none").click();
  await page.getByTestId("sample-save-only").click();
  await page.keyboard.press("Escape");

  await page.getByTestId("composer-input").click();
  await page.getByTestId("chat-input").fill("¿Qué compras no tienen comprobante?");
  await page.getByTestId("chat-send").click();
  const link = page.getByTestId("chat-link-card");
  await expect(link).toContainText("Home Depot");
  await page.getByTestId("chat-link").click();
  await expect(link).toHaveAttribute("data-status", "linked");
  await page.getByTestId("card-undo").click();
  await expect(link).toHaveAttribute("data-status", "undone");
});

test("a receipt that was not read well can be corrected before it is linked, and edited later", async ({ page }) => {
  await page.goto("/app/bienvenida");
  await page.getByTestId("welcome-signin").click();
  await page.getByTestId("cognito-submit").click();
  await page.getByTestId("onboarding-enter").click();

  await page.getByTestId("composer-plus").click();
  await page.getByTestId("capture-gallery").click();
  await page.getByTestId("sample-receipt").filter({ hasText: "Shell" }).click();
  await expect(page.getByTestId("reading-doubt")).toBeVisible();
  await expect(page.getByTestId("reading-total")).toHaveValue("365.00");
  await expect(page.getByTestId("reading-no-match")).toContainText("$365");
  await expect(page.getByTestId("sample-save-only")).toBeVisible();

  await page.getByTestId("reading-total").fill("305");
  await expect(page.getByTestId("reading-doubt")).toHaveCount(0);
  await expect(page.getByTestId("sample-match")).toContainText("Shell");
  await page.getByTestId("sample-link").click();
  await expect(page.getByTestId("capture-linked")).toContainText("Shell");
  await page.keyboard.press("Escape");

  await page.getByTestId("tab-documentos").click();
  await page.getByTestId("vault-row").filter({ hasText: "Shell" }).first().click();
  await expect(page.getByTestId("document-detail")).toContainText("$305");
  await page.getByTestId("document-edit").click();
  await page.getByTestId("reading-merchant").fill("Shell Oil");
  await page.getByTestId("reading-category").filter({ hasText: "Renta de equipo" }).click();
  await page.getByTestId("sample-link").click();
  await expect(page.getByRole("heading", { name: "Shell Oil" })).toBeVisible();
  await expect(page.getByTestId("document-detail")).toContainText("Renta de equipo");
});

test("the owner creates an invoice for a customer and it shows up in receivables and documents", async ({ page }) => {
  await page.goto("/app/bienvenida");
  await page.getByTestId("welcome-signin").click();
  await page.getByTestId("cognito-submit").click();
  await page.getByTestId("onboarding-enter").click();

  await page.getByTestId("composer-plus").click();
  await page.getByTestId("capture-invoice").click();
  await expect(page.getByTestId("invoice-new")).toContainText("INV-1055");
  await expect(page.getByTestId("invoice-customer")).toHaveValue("Hudson Yards Homes");
  await expect(page.getByTestId("invoice-total")).toHaveText("$13,420");

  await page.getByTestId("invoice-add-line").click();
  await page.getByTestId("invoice-line-description").last().fill("Permiso municipal");
  await page.getByTestId("invoice-review").click();
  await expect(page.getByTestId("invoice-problems")).toContainText("precio");
  await page.getByTestId("invoice-line-price").last().fill("380");
  await expect(page.getByTestId("invoice-total")).toHaveText("$13,800");
  await page.getByTestId("invoice-terms").filter({ hasText: "30 días" }).click();

  await page.getByTestId("invoice-review").click();
  await expect(page.getByTestId("invoice-document")).toContainText("Permiso municipal");
  await expect(page.getByTestId("invoice-document")).toContainText("$13,800");
  await page.getByTestId("invoice-issue").click();

  await expect(page.getByTestId("document-detail")).toContainText("Por cobrar");
  await expect(page.getByTestId("invoice-document")).toContainText("INV-1055");
  await expect(page.getByTestId("invoice-download")).toBeVisible();

  await page.goto("/app/finanzas?vista=cobrar");
  await expect(page.getByTestId("vista-cobrar")).toContainText("INV-1055");
  await page.getByTestId("invoice-new-link").click();
  await expect(page.getByTestId("invoice-new")).toContainText("INV-1056");
});

test("a bank movement opens with its invoice or ticket, and its category can be changed or created", async ({ page }) => {
  await page.goto("/app/bienvenida");
  await page.getByTestId("welcome-signin").click();
  await page.getByTestId("cognito-submit").click();
  await page.getByTestId("onboarding-enter").click();
  await page.getByTestId("tab-bancos").click();

  await page.getByTestId("move-row").filter({ hasText: "Park Slope Residence" }).click();
  const sheet = page.getByTestId("move-sheet");
  await expect(sheet.getByTestId("move-sheet-amount")).toHaveText("+$8,500");
  await expect(sheet.getByTestId("move-invoice")).toContainText("INV-1054");
  await page.keyboard.press("Escape");

  await page.getByTestId("move-row").filter({ hasText: "Brooklyn Lumber" }).click();
  await expect(sheet.getByTestId("move-ticket")).toContainText("Brooklyn Lumber Co.");
  await page.keyboard.press("Escape");

  await page.getByTestId("move-row").filter({ hasText: "Lowe's" }).click();
  await expect(sheet.getByTestId("move-upload")).toBeVisible();
  await expect(sheet.getByTestId("move-category")).toContainText("Materiales");
  await sheet.getByTestId("move-category").click();
  await sheet.getByTestId("category-new-costos").click();
  await sheet.getByTestId("category-new-name").fill("materiales");
  await sheet.getByTestId("category-new-save").click();
  await expect(sheet.getByRole("alert")).toContainText("Ya existe");
  await sheet.getByTestId("category-new-name").fill("Permisos de obra");
  await sheet.getByTestId("category-new-save").click();
  await expect(sheet.getByTestId("move-category")).toContainText("Permisos de obra");
  await sheet.getByTestId("move-project").click();
  await sheet.getByTestId("project-option").filter({ hasText: "Sin proyecto" }).click();
  await expect(sheet.getByTestId("move-project")).toContainText("Sin proyecto");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("move-row").filter({ hasText: "Lowe's" })).toContainText("Permisos de obra");

  await page.reload();
  await expect(page.getByTestId("move-row").filter({ hasText: "Lowe's" })).toContainText("Permisos de obra");

  await page.getByTestId("sidebar-open").click();
  await page.getByTestId("sidebar-profile").click();
  await page.getByTestId("account-categories").click();
  const permisos = page.getByTestId("category-row").filter({ hasText: "Permisos de obra" });
  await expect(permisos).toContainText("1 movimiento");
  await permisos.click();
  await page.getByTestId("category-rename").fill("Permisos");
  await page.getByTestId("category-rename-save").click();
  await page.getByTestId("category-row").filter({ hasText: "Permisos" }).click();
  await page.getByTestId("category-remove").click();
  await page.getByTestId("category-move-to").selectOption({ label: "Materiales" });
  await page.getByTestId("category-remove-yes").click();
  await expect(page.getByTestId("category-row").filter({ hasText: "Permisos" })).toHaveCount(0);
  await page.getByTestId("screen-back").click();
  await expect(page.getByTestId("move-row").filter({ hasText: "Lowe's" })).toContainText("Materiales");
});

test("the company switcher lives in the left sidebar, and the home opens with the bank balance and today's priorities", async ({ page }) => {
  await page.goto("/app/bienvenida");
  await page.getByTestId("welcome-signin").click();
  await page.getByTestId("cognito-submit").click();
  await page.getByTestId("onboarding-enter").click();

  await expect(page.getByTestId("company-switcher")).toHaveCount(0);
  const priorities = await page.getByTestId("priorities").boundingBox();
  const bank = await page.getByTestId("bank-strip").boundingBox();
  expect(bank!.y).toBeLessThan(priorities!.y);
  expect(priorities!.y).toBeLessThan(844 / 2);
  await expect(page.getByTestId("priority-receivables")).toContainText("Cobrar");

  await page.getByTestId("sidebar-open").click();
  await page.getByTestId("company-switcher").click();
  await expect(page.getByTestId("company-sheet")).toContainText("Constructora New York");
  await expect(page.getByTestId("company-sheet")).toContainText("Fase 2");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("sidebar")).toBeVisible();
});

test("projects are managed from the left sidebar, and their cost follows the movements assigned to them", async ({ page }) => {
  await page.goto("/app/bienvenida");
  await page.getByTestId("welcome-signin").click();
  await page.getByTestId("cognito-submit").click();
  await page.getByTestId("onboarding-enter").click();
  await page.getByTestId("sidebar-open").click();
  await expect(page.getByTestId("sidebar-projects")).toContainText("2 activos");
  await page.getByTestId("sidebar-projects").click();
  await expect(page.getByTestId("project-card")).toHaveCount(2);

  await page.getByTestId("projects-new").click();
  await page.getByTestId("project-save").click();
  await expect(page.getByTestId("project-error")).toContainText("nombre");
  await page.getByTestId("project-name").fill("Casa Z");
  await page.getByTestId("project-customer").fill("Zeta LLC");
  await page.getByTestId("project-budget").fill("10000");
  await page.getByTestId("project-save").click();
  await expect(page.getByTestId("project-card")).toHaveCount(3);

  await page.getByTestId("project-card").filter({ hasText: "Casa Z" }).click();
  await expect(page).toHaveURL(/\/app\/proyectos\/prj_casa_z$/);
  await expect(page.getByTestId("project-cost")).toHaveText("$0");
  await expect(page.getByTestId("project-no-movements")).toBeVisible();

  await page.goto("/app/bancos");
  await page.getByTestId("move-row").filter({ hasText: "Lowe's" }).click();
  const sheet = page.getByTestId("move-sheet");
  await sheet.getByTestId("move-project").click();
  await sheet.getByTestId("project-option").filter({ hasText: "Casa Z" }).click();
  await expect(sheet.getByTestId("move-project")).toContainText("Casa Z");
  await page.keyboard.press("Escape");

  await page.goto("/app/proyectos/prj_casa_z");
  await expect(page.getByTestId("project-cost")).toHaveText("$645");
  await expect(page.getByTestId("project-movement")).toContainText("Lowe's");

  await page.getByTestId("project-edit").click();
  await page.getByTestId("project-budget").fill("500");
  await page.getByTestId("project-save").click();
  await expect(page.getByTestId("vista-proyecto")).toContainText("$145 arriba");

  await page.getByTestId("project-close").click();
  await expect(page.getByTestId("project-status")).toHaveText("Cerrado");
  await page.goto("/app/proyectos");
  await expect(page.getByTestId("project-card")).toHaveCount(2);
  await page.getByTestId("projects-filter-closed").click();
  await expect(page.getByTestId("project-card")).toHaveText(/Casa Z/);
});
