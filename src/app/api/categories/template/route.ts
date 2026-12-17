import { NextResponse } from "next/server";
import { isAppError } from "@/lib/errors";
import { db } from "@/server/db";
import { applyCategoryTemplate } from "@/server/domain";
import { redirectError, redirectTo, wantsJson } from "@/server/http";
import { requireActor } from "@/server/session";

export async function POST(request: Request) {
  const json = wantsJson(request);
  const body = json
    ? ((await request.json()) as { companyId?: string; templateId?: string })
    : Object.fromEntries((await request.formData()).entries());
  const companyId = String(body.companyId ?? "");
  const templateId = String(body.templateId ?? "");
  try {
    const { actor } = await requireActor();
    const result = await applyCategoryTemplate((await db()), actor, { companyId, templateId });
    if (json) return NextResponse.json(result);
    return redirectTo(request, `/categorias?plantilla=${encodeURIComponent(templateId)}&agregadas=${result.added}`);
  } catch (error) {
    if (json && isAppError(error)) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }
    return redirectError(request, "/categorias", error);
  }
}
