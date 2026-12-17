"use client";

import { AlertCircle, ArrowUp, Camera, Check, FilePlus2, FileText, ImageIcon, PenLine, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Isotipo } from "@/components/mobile/brand";
import { onOpenCapture } from "@/components/mobile/capture-events";
import { ReceiptReview } from "@/components/mobile/receipt-review";
import { Sheet } from "@/components/mobile/sheet";
import { useCompany } from "@/components/mobile/use-company";
import { checkUpload } from "@/lib/mobile/capture";
import { formatShortDay } from "@/lib/mobile/dates";
import { missingReceipts } from "@/lib/mobile/finance";
import { formatMoney } from "@/lib/mobile/money";
import { parseMoneyToCents } from "@/lib/money";
import { NY_SALES_TAX, taxIncluded } from "@/lib/mobile/tax";
import { CATEGORIES, matchTransaction, readingOf, receiptDay, receiptSvg, SAMPLE_RECEIPTS, totalCents, type Reading, type SampleReceipt } from "@/lib/mobile/sample-receipts";
import { updateApp, type Capture } from "@/lib/mobile/store";
import { cn } from "@/lib/utils";

type Flow =
  | { step: "reading"; fileName: string }
  | { step: "read"; sample: SampleReceipt; preview: string; reading: Reading; doubtful: (keyof Reading)[] }
  | { step: "saved"; capture: Capture }
  | { step: "linked"; capture: Capture; merchant: string }
  | { step: "failed"; message: string; illegible: boolean };

function readDimensions(file: File): Promise<{ width: number; height: number; preview: string } | null> {
  if (!file.type.startsWith("image/")) return Promise.resolve(null);
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const scale = Math.min(1, 240 / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
      resolve({ width: image.width, height: image.height, preview: canvas.toDataURL("image/jpeg", 0.7) });
      URL.revokeObjectURL(url);
    };
    image.onerror = () => {
      resolve({ width: 0, height: 0, preview: "" });
      URL.revokeObjectURL(url);
    };
    image.src = url;
  });
}

const OPTIONS = [
  { label: "Tomar fotografía", icon: Camera, action: "camera" },
  { label: "Elegir desde galería", icon: ImageIcon, action: "gallery" },
  { label: "Subir documento o PDF", icon: FileText, action: "document" },
  { label: "Registrar gasto manualmente", icon: PenLine, action: "expense" },
] as const;

export function Composer() {
  const router = useRouter();
  const company = useCompany();
  const [menu, setMenu] = useState(false);
  const [expense, setExpense] = useState(false);
  const [flow, setFlow] = useState<Flow | null>(null);
  const [samples, setSamples] = useState<"camera" | "gallery" | null>(null);
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const documentInput = useRef<HTMLInputElement>(null);
  const missing = missingReceipts(company.transactions);

  useEffect(() => onOpenCapture(() => setMenu(true)), []);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setMenu(false);
    setFlow({ step: "reading", fileName: file.name });
    const [info] = await Promise.all([readDimensions(file), new Promise((resolve) => setTimeout(resolve, 900))]);
    const check = checkUpload(file, info ? { width: info.width, height: info.height } : null);
    if (!check.ok && check.reason !== "ilegible") {
      setFlow({ step: "failed", message: check.message, illegible: false });
      return;
    }
    const capture: Capture = {
      id: `cap_${Date.now().toString(36)}`,
      fileName: file.name,
      kind: check.ok ? check.kind : "foto",
      savedAt: new Date().toISOString(),
      status: check.ok ? "pendiente" : "ilegible",
      preview: info?.preview || null,
      transactionId: null,
    };
    updateApp((state) => ({ captures: [capture, ...state.captures] }));
    setFlow(check.ok ? { step: "saved", capture } : { step: "failed", message: check.message, illegible: true });
  }

  function link(capture: Capture, transactionId: string, merchant: string) {
    updateApp((state) => ({ captures: state.captures.map((item) => (item.id === capture.id ? { ...item, transactionId } : item)) }));
    setFlow({ step: "linked", capture: { ...capture, transactionId }, merchant });
  }

  function chooseSample(sample: SampleReceipt) {
    setSamples(null);
    const day = receiptDay(sample, company.transactions, company.today);
    const read: Flow = { step: "read", sample, preview: receiptSvg(sample, day), ...readingOf(sample, company.transactions, company.today) };
    setFlow({ step: "reading", fileName: sample.fileName });
    setTimeout(() => setFlow((current) => (current?.step === "reading" ? read : current)), 1400);
  }

  function saveSample(read: Extract<Flow, { step: "read" }>, reading: Reading, transactionId: string | null) {
    const capture: Capture = {
      id: `cap_${Date.now().toString(36)}`,
      fileName: read.sample.fileName,
      kind: "foto",
      savedAt: new Date().toISOString(),
      status: "pendiente",
      preview: read.preview,
      transactionId,
      sampleId: read.sample.id,
      reading,
    };
    updateApp((state) => ({ captures: [capture, ...state.captures] }));
    setFlow(transactionId ? { step: "linked", capture, merchant: reading.merchant } : { step: "saved", capture });
  }

  function pick(action: (typeof OPTIONS)[number]["action"]) {
    if (action === "camera" || action === "gallery") {
      setMenu(false);
      setSamples(action);
    }
    if (action === "document") documentInput.current?.click();
    if (action === "expense") {
      setMenu(false);
      setExpense(true);
    }
  }

  return (
    <>
      <div className="flex h-[52px] items-center gap-1 rounded-full border border-(--m-border) bg-(--m-surface)/95 pl-1.5 pr-1.5 shadow-(--m-shadow) backdrop-blur-xl">
        <button
          type="button"
          onClick={() => setMenu(true)}
          aria-label="Capturar comprobante o documento"
          data-testid="composer-plus"
          className="grid size-10 place-items-center rounded-full text-(--m-text) transition hover:bg-(--m-sunken)"
        >
          <Plus className="size-[22px]" strokeWidth={1.8} />
        </button>
        <button
          type="button"
          onClick={() => router.push("/app/chat")}
          data-testid="composer-input"
          className="h-full flex-1 text-left text-[16px] text-(--m-muted)"
        >
          Escríbele a Serbell…
        </button>
        <button
          type="button"
          onClick={() => router.push("/app/chat")}
          aria-label="Enviar"
          className="grid size-9 place-items-center rounded-full bg-(--m-primary) text-(--m-on-primary)"
        >
          <ArrowUp className="size-[18px]" strokeWidth={2.2} />
        </button>
      </div>

      <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" onChange={(event) => { void onFile(event.target.files?.[0]); event.target.value = ""; }} />
      <input ref={gallery} type="file" accept="image/*" className="hidden" data-testid="capture-gallery-input" onChange={(event) => { void onFile(event.target.files?.[0]); event.target.value = ""; }} />
      <input ref={documentInput} type="file" accept="application/pdf,image/*" className="hidden" data-testid="capture-document-input" onChange={(event) => { void onFile(event.target.files?.[0]); event.target.value = ""; }} />

      <Sheet open={menu} onClose={() => setMenu(false)} title="Agregar" testId="capture-sheet">
        <ul className="pb-2">
          {OPTIONS.map((option) => (
            <li key={option.label}>
              <button type="button" onClick={() => pick(option.action)} data-testid={`capture-${option.action}`} className="flex h-14 w-full items-center gap-4 text-left text-[16px]">
                <span className="grid size-10 place-items-center text-(--m-muted)">
                  <option.icon className="size-5" strokeWidth={1.7} />
                </span>
                {option.label}
              </button>
            </li>
          ))}
          <li>
            <button type="button" onClick={() => { setMenu(false); router.push("/app/facturas/nueva"); }} data-testid="capture-invoice" className="flex h-14 w-full items-center gap-4 text-left text-[16px]">
              <span className="grid size-10 place-items-center text-(--m-muted)">
                <FilePlus2 className="size-5" strokeWidth={1.7} />
              </span>
              Crear factura para un cliente
            </button>
          </li>
        </ul>
      </Sheet>

      <Sheet open={samples !== null} onClose={() => setSamples(null)} title="Tickets de muestra" testId="sample-sheet">
        <p className="-mt-1 text-[14px] leading-relaxed text-(--m-muted)">Para la demo, elige una foto. Serbell la lee y busca la compra en tu banco.</p>
        <div className="mt-4 grid grid-cols-3 gap-3">
          {SAMPLE_RECEIPTS.map((sample) => {
            const day = receiptDay(sample, company.transactions, company.today);
            const matched = Boolean(matchTransaction(sample, company.transactions));
            return (
              <button key={sample.id} type="button" onClick={() => chooseSample(sample)} className="text-left active:opacity-70" data-testid="sample-receipt">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={receiptSvg(sample, day)} alt={`Ticket de ${sample.merchant}`} className="aspect-[3/4] w-full rounded-lg bg-[#fdfcf8] object-contain shadow-[0_1px_3px_rgba(16,24,32,0.14)]" />
                <span className="mt-2 block truncate text-[14px] font-medium">{sample.merchant}</span>
                <span className="num block text-[13px] text-(--m-muted)">{formatMoney(totalCents(sample))}</span>
                {!matched ? <span className="block text-[12px] text-(--m-muted)">Ya ligado</span> : null}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => {
            const source = samples;
            setSamples(null);
            (source === "camera" ? camera : gallery).current?.click();
          }}
          className="mt-5 h-12 w-full rounded-full bg-(--m-sunken) text-[15px] font-medium"
          data-testid="sample-real"
        >
          {samples === "camera" ? "Usar la cámara de verdad" : "Usar una foto real"}
        </button>
      </Sheet>

      <Sheet open={flow !== null} onClose={() => setFlow(null)} testId="capture-flow">
        <div className="pb-2 pt-6 text-center">
          {flow?.step === "reading" ? (
            <div data-testid="capture-reading">
              <Isotipo thinking className="mx-auto h-7 w-auto" />
              <p className="display mt-5 text-[19px] font-semibold">Leyendo tu comprobante</p>
              <p className="mt-1 truncate text-[14px] text-(--m-muted)">{flow.fileName}</p>
            </div>
          ) : null}
          {flow?.step === "read" ? (
            <div data-testid="sample-read" className="text-left">
              <div className="mb-5 flex items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={flow.preview} alt={`Ticket de ${flow.sample.merchant}`} className="h-32 w-24 shrink-0 rounded-lg bg-[#fdfcf8] object-contain shadow-[0_1px_3px_rgba(16,24,32,0.14)]" />
                <div className="min-w-0">
                  <p className={cn("text-[13px] font-medium", flow.doubtful.length ? "text-(--m-warning)" : "text-(--m-positive)")}>{flow.doubtful.length ? "Revisa lo que leí" : "Leí tu ticket"}</p>
                  <p className="display mt-0.5 text-[19px] font-semibold">{flow.sample.merchant}</p>
                  <p className="text-[14px] text-(--m-muted)">{flow.sample.lines.reduce((sum, line) => sum + line.quantity, 0)} artículos · {flow.sample.card}</p>
                  <p className="mt-1 text-[13px] text-(--m-muted)">Puedes corregir cualquier dato antes de guardar.</p>
                </div>
              </div>
              <ReceiptReview initial={flow.reading} doubtful={flow.doubtful} transactions={company.transactions} onSubmit={(reading, transactionId) => saveSample(flow, reading, transactionId)} />
              <p className="mt-3 text-center text-[12px] text-(--m-muted)">Demo: lectura simulada con un ticket de muestra.</p>
            </div>
          ) : null}
          {flow?.step === "saved" ? (
            <div data-testid="capture-saved" className="text-left">
              <span className="mx-auto grid size-12 place-items-center rounded-full bg-(--m-positive-soft) text-(--m-positive)"><Check className="size-6" /></span>
              <p className="display mt-4 text-center text-[19px] font-semibold">Guardado</p>
              <p className="mt-1 text-center text-[14px] text-(--m-muted)">Quedó en Documentos. Dime de qué compra es y lo ligo.</p>
              {missing.count > 0 ? (
                <>
                  <p className="mt-6 text-[13px] font-medium text-(--m-muted)">¿Es de alguna de estas compras?</p>
                  <ul className="mt-2 divide-y divide-(--m-border)">
                    {missing.rows.map((tx) => (
                      <li key={tx.id}>
                        <button type="button" onClick={() => link(flow.capture, tx.id, tx.merchant)} data-testid="capture-link" className="flex h-14 w-full items-center justify-between text-left">
                          <span>
                            <span className="block text-[15px] font-medium">{tx.merchant}</span>
                            <span className="text-[13px] text-(--m-muted)">{formatShortDay(tx.day)} · {tx.category}</span>
                          </span>
                          <span className="num text-[15px] font-medium">{formatMoney(-tx.amountCents)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
              <button type="button" onClick={() => setFlow(null)} className="mt-4 h-12 w-full rounded-full bg-(--m-sunken) text-[15px] font-medium">
                Lo reviso después
              </button>
              <p className="mt-3 text-center text-[12px] text-(--m-muted)">Demo: la lectura automática (OCR) aún no está conectada.</p>
            </div>
          ) : null}
          {flow?.step === "linked" ? (
            <div data-testid="capture-linked">
              <span className="mx-auto grid size-12 place-items-center rounded-full bg-(--m-positive-soft) text-(--m-positive)"><Check className="size-6" /></span>
              <p className="display mt-4 text-[19px] font-semibold">Ligado a {flow.merchant}</p>
              <p className="mt-1 text-[14px] text-(--m-muted)">La compra ya tiene comprobante.</p>
              <button type="button" onClick={() => setFlow(null)} className="mt-6 h-12 w-full rounded-full bg-(--m-primary) text-[15px] font-medium text-(--m-on-primary)">Listo</button>
            </div>
          ) : null}
          {flow?.step === "failed" ? (
            <div data-testid={flow.illegible ? "capture-illegible" : "capture-error"}>
              <span className={cn("mx-auto grid size-12 place-items-center rounded-full", flow.illegible ? "bg-(--m-warning-soft) text-(--m-warning)" : "bg-(--m-error-soft) text-(--m-error)")}>
                <AlertCircle className="size-6" />
              </span>
              <p className="display mt-4 text-[19px] font-semibold">{flow.illegible ? "No se alcanza a leer" : "No se pudo guardar"}</p>
              <p className="mt-1 text-[14px] text-(--m-muted)">{flow.message}</p>
              {flow.illegible ? <p className="mt-1 text-[13px] text-(--m-muted)">Lo guardé de todos modos como ilegible.</p> : null}
              <button type="button" onClick={() => { setFlow(null); camera.current?.click(); }} className="mt-6 h-12 w-full rounded-full bg-(--m-primary) text-[15px] font-medium text-(--m-on-primary)">Intentar otra vez</button>
            </div>
          ) : null}
        </div>
      </Sheet>

      <ExpenseSheet open={expense} onClose={() => setExpense(false)} />
    </>
  );
}

function ExpenseSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [vendor, setVendor] = useState("");
  const [amount, setAmount] = useState("");
  const [tax, setTax] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [paidWith, setPaidWith] = useState<"empresa" | "personal">("empresa");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  function close() {
    setVendor("");
    setAmount("");
    setTax("");
    setCategory(CATEGORIES[0]);
    setPaidWith("empresa");
    setError(null);
    setSaved(false);
    onClose();
  }

  function save(event: React.FormEvent) {
    event.preventDefault();
    const cents = parseMoneyToCents(amount);
    if (!vendor.trim()) return setError("Escribe a quién le pagaste.");
    if (cents === null || cents <= 0) return setError("Escribe un importe mayor a cero.");
    const taxCents = parseMoneyToCents(tax) ?? 0;
    if (taxCents < 0 || taxCents >= cents) return setError("El impuesto debe ser menor que el importe.");
    updateApp((state) => ({
      expenses: [
        { id: `exp_${Date.now().toString(36)}`, vendor: vendor.trim(), amountCents: cents, day: new Date().toISOString().slice(0, 10), category, paidWith, taxCents },
        ...state.expenses,
      ],
    }));
    setSaved(true);
  }

  return (
    <Sheet open={open} onClose={close} title={saved ? undefined : "Registrar gasto"} testId="expense-sheet">
      {saved ? (
        <div className="pb-2 pt-6 text-center" data-testid="expense-saved">
          <span className="mx-auto grid size-12 place-items-center rounded-full bg-(--m-positive-soft) text-(--m-positive)"><Check className="size-6" /></span>
          <p className="display mt-4 text-[19px] font-semibold">Gasto registrado</p>
          <p className="mt-1 text-[14px] text-(--m-muted)">
            {paidWith === "personal" ? "Quedó como posible reembolso. Tu contador confirma cómo se registra." : "Quedó en Documentos, pendiente de comprobante."}
          </p>
          <button type="button" onClick={close} className="mt-6 h-12 w-full rounded-full bg-(--m-primary) text-[15px] font-medium text-(--m-on-primary)">Listo</button>
        </div>
      ) : (
        <form onSubmit={save} className="space-y-4 pb-2 pt-1">
          <Field label="Proveedor">
            <input value={vendor} onChange={(event) => setVendor(event.target.value)} placeholder="Home Depot" className="h-12 w-full rounded-2xl bg-(--m-sunken) px-4 text-[16px] outline-none focus:ring-2 focus:ring-(--m-select)" data-testid="expense-vendor" />
          </Field>
          <Field label="Importe (USD)">
            <input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" placeholder="0.00" className="num h-12 w-full rounded-2xl bg-(--m-sunken) px-4 text-[16px] outline-none focus:ring-2 focus:ring-(--m-select)" data-testid="expense-amount" />
          </Field>
          <Field label="Impuesto incluido (sales tax)">
            <div className="flex gap-2">
              <input value={tax} onChange={(event) => setTax(event.target.value)} inputMode="decimal" placeholder="0.00" className="num h-12 min-w-0 flex-1 rounded-2xl bg-(--m-sunken) px-4 text-[16px] outline-none focus:ring-2 focus:ring-(--m-select)" data-testid="expense-tax" />
              <button type="button" onClick={() => { const cents = parseMoneyToCents(amount) ?? 0; setTax(cents ? (taxIncluded(cents, NY_SALES_TAX) / 100).toFixed(2) : ""); }} className="h-12 shrink-0 rounded-2xl bg-(--m-sunken) px-3 text-[14px]" data-testid="expense-tax-ny">
                8.875% NY
              </button>
            </div>
          </Field>
          <Field label="Categoría" group>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((item) => (
                <button key={item} type="button" onClick={() => setCategory(item)} className={cn("h-9 rounded-full px-3.5 text-[14px]", item === category ? "bg-(--m-select) text-(--m-primary)" : "bg-(--m-sunken)")}>{item}</button>
              ))}
            </div>
          </Field>
          <Field label="¿Con qué pagaste?" group>
            <div className="grid grid-cols-2 gap-2 rounded-full bg-(--m-sunken) p-1">
              {(["empresa", "personal"] as const).map((item) => (
                <button key={item} type="button" onClick={() => setPaidWith(item)} className={cn("h-10 rounded-full text-[14px]", paidWith === item ? "bg-(--m-surface) font-medium shadow-sm" : "text-(--m-muted)")}>
                  {item === "empresa" ? "Cuenta de la empresa" : "Tarjeta personal"}
                </button>
              ))}
            </div>
          </Field>
          {error ? <p className="text-[13px] text-(--m-error)">{error}</p> : null}
          <button type="submit" className="h-12 w-full rounded-full bg-(--m-primary) text-[15px] font-medium text-(--m-on-primary)" data-testid="expense-save">Guardar</button>
        </form>
      )}
    </Sheet>
  );
}

export function Field({ label, children, group = false }: { label: string; children: React.ReactNode; group?: boolean }) {
  const caption = <span className="mb-1.5 block text-[13px] font-medium text-(--m-muted)">{label}</span>;
  if (group) {
    return (
      <div role="group" aria-label={label}>
        {caption}
        {children}
      </div>
    );
  }
  return (
    <label className="block">
      {caption}
      {children}
    </label>
  );
}
