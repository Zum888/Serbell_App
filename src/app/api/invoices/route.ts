import { AppError } from "@/lib/errors";
import { parseDraft } from "@/lib/invoice-draft";
import { db } from "@/server/db";
import { redirectError, redirectTo } from "@/server/http";
import { createInvoice } from "@/server/invoices";
import { requireActor } from "@/server/session";

export async function POST(request: Request) {
  const back = "/por-cobrar/nueva";
  try {
    const { actor, companyId } = await requireActor();
    if (!companyId) throw new AppError("Selecciona una empresa.", 400, "COMPANY_REQUIRED");
    const form = await request.formData();
    const draft = parseDraft(String(form.get("draft") ?? ""));
    if (!draft) throw new AppError("No pudimos leer la factura.", 400, "INVOICE_INVALID");
    const id = await createInvoice(await db(), actor, companyId, draft);
    return redirectTo(request, `/por-cobrar?factura=${id}&emitida=1`);
  } catch (error) {
    return redirectError(request, back, error);
  }
}
