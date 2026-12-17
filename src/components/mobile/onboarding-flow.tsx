"use client";

import { Check, ChevronLeft, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { noteReplace } from "@/components/mobile/back";
import { Isotipo, Wordmark } from "@/components/mobile/brand";
import { Field } from "@/components/mobile/composer";
import { PlaidDemo } from "@/components/mobile/plaid-demo";
import { DEMO_COMPANY_NAME, DEMO_OWNER } from "@/lib/mobile/demo";
import {
  basicsSchema,
  businessSchema,
  codeSchema,
  companySchema,
  DEMO_BASICS,
  DEMO_BUSINESS,
  DEMO_CODE,
  DEMO_EIN,
  DEMO_EMAIL,
  DEMO_PASSWORD,
  firstError,
  INDUSTRIES,
  passwordProblems,
  ROLES,
  signUpSchema,
  US_STATES,
  type Basics,
  type Business,
  type CompanyProfile,
} from "@/lib/mobile/onboarding";
import { resetApp, updateApp, useAppState, type AppState } from "@/lib/mobile/store";
import { cn } from "@/lib/utils";

type Step = "welcome" | "signup" | "signin" | "verify" | "basics" | "business" | "company" | "banks" | "ready";

const PROGRESS: Partial<Record<Step, number>> = { basics: 1, business: 2, company: 3, banks: 4 };

function resumeStep(state: AppState): Step {
  if (!state.email) return "welcome";
  if (!state.verified) return "verify";
  if (!state.basics) return "basics";
  if (!state.business) return "business";
  if (!state.company) return "company";
  return "banks";
}

const input = "h-12 w-full rounded-2xl bg-(--m-surface) border border-(--m-border) px-4 text-[16px] outline-none focus:border-(--m-primary) focus:ring-2 focus:ring-(--m-select)";

export function OnboardingFlow() {
  const router = useRouter();
  const state = useAppState();
  const [step, setStep] = useState<Step>(() => resumeStep(state));
  const restart = () => { resetApp(); setStep("welcome"); };

  useEffect(() => {
    if (state.onboarded) {
      noteReplace();
      router.replace("/app");
    }
  }, [state.onboarded, router]);

  if (state.onboarded) return null;
  if (step === "welcome") return <Welcome onCreate={() => setStep("signup")} onSignIn={() => setStep("signin")} />;
  if (step === "signup" || step === "signin") {
    return (
      <CognitoAuth
        mode={step}
        onSwitch={() => setStep(step === "signup" ? "signin" : "signup")}
        onBack={() => setStep("welcome")}
        onRestart={restart}
        onSignedUp={(email) => { updateApp({ email, verified: false }); setStep("verify"); }}
        onSignedIn={(email) => {
          updateApp({
            email,
            verified: true,
            basics: { firstName: DEMO_OWNER, ...DEMO_BASICS },
            business: { ...DEMO_BUSINESS },
            company: { legalName: DEMO_COMPANY_NAME, state: "New York", ein: DEMO_EIN, currency: "USD", quickbooks: false },
            connectedAccounts: ["acct_chase", "acct_boa", "acct_mercury", "acct_chase_ink"],
          });
          setStep("ready");
        }}
      />
    );
  }
  if (step === "verify") return <CognitoVerify email={state.email ?? ""} onBack={() => setStep("signup")} onRestart={restart} onVerified={() => { updateApp({ verified: true }); setStep("basics"); }} />;

  return (
    <div className="flex h-full flex-col">
      {PROGRESS[step] ? (
        <div className="flex h-14 shrink-0 items-center gap-3 px-4">
          <button
            type="button"
            aria-label="Atrás"
            onClick={() => setStep(({ basics: "verify", business: "basics", company: "business", banks: "company" } as Record<string, Step>)[step] ?? "welcome")}
            className="grid size-11 place-items-center rounded-full"
          >
            <ChevronLeft className="size-6" />
          </button>
          <div className="flex flex-1 gap-1.5" aria-label={`Paso ${PROGRESS[step]} de 4`}>
            {[1, 2, 3, 4].map((index) => (
              <span key={index} className={cn("h-1 flex-1 rounded-full transition-colors duration-300", index <= (PROGRESS[step] ?? 0) ? "bg-(--m-primary)" : "bg-(--m-border)")} />
            ))}
          </div>
          <RestartButton onRestart={restart} />
        </div>
      ) : null}
      <div className="scroll-area min-h-0 flex-1 overflow-y-auto px-6">
        {step === "basics" ? <BasicsStep initial={state.basics} onNext={(basics) => { updateApp({ basics }); setStep("business"); }} /> : null}
        {step === "business" ? <BusinessStep initial={state.business} onNext={(business) => { updateApp({ business }); setStep("company"); }} /> : null}
        {step === "company" ? <CompanyStep initial={state.company} onNext={(company) => { updateApp({ company }); setStep("banks"); }} /> : null}
        {step === "banks" ? (
          <div className="flex min-h-full flex-col pb-6">
            <h1 className="display mt-2 text-[28px] font-semibold leading-tight">Conecta tus bancos</h1>
            <p className="mt-1.5 text-[15px] text-(--m-muted)">Así veo tu saldo y tus movimientos. Puedes conectar más después.</p>
            <div className="mt-4 flex flex-1 flex-col rounded-[24px] border border-(--m-border) bg-(--m-surface) px-5 pb-4">
              <PlaidDemo
                connected={state.connectedAccounts}
                onConnect={(ids) => updateApp((current) => ({ connectedAccounts: [...new Set([...current.connectedAccounts, ...ids])] }))}
                onDone={() => setStep("ready")}
              />
            </div>
            <button type="button" onClick={() => setStep("ready")} className="mt-3 h-12 text-[15px] font-medium text-(--m-muted)" data-testid="banks-skip">
              Lo hago después
            </button>
          </div>
        ) : null}
        {step === "ready" ? <Ready name={state.basics?.firstName ?? DEMO_OWNER} onRestart={restart} onEnter={() => { updateApp({ onboarded: true }); noteReplace(); router.replace("/app"); }} /> : null}
      </div>
    </div>
  );
}

function Welcome({ onCreate, onSignIn }: { onCreate: () => void; onSignIn: () => void }) {
  return (
    <div className="flex h-full flex-col px-7 pb-[max(28px,env(safe-area-inset-bottom))]" data-testid="onboarding-welcome">
      <div className="flex flex-1 flex-col justify-center">
        <Isotipo className="rise h-10 w-auto self-start" />
        <h1 className="display rise mt-8 text-[34px] font-semibold leading-[1.08] [animation-delay:80ms]">
          Tu director financiero, en tu teléfono.
        </h1>
        <p className="rise mt-4 text-[16px] leading-relaxed text-(--m-muted) [animation-delay:160ms]">
          Serbell organiza tus bancos y comprobantes, entiende tus números y te dice qué atender.
        </p>
      </div>
      <button type="button" onClick={onCreate} className="h-[52px] w-full rounded-full bg-(--m-primary) text-[16px] font-medium text-(--m-on-primary)" data-testid="welcome-create">
        Crear cuenta
      </button>
      <button type="button" onClick={onSignIn} className="mt-2 h-[52px] w-full rounded-full text-[16px] font-medium text-(--m-text)" data-testid="welcome-signin">
        Ya tengo cuenta
      </button>
    </div>
  );
}

/**
 * Stands in for Amazon Cognito's managed login page. That page only lets us
 * change the logo, colors, fonts and some copy, so this keeps its layout.
 */
function CognitoShell({ children, onBack, onRestart }: { children: React.ReactNode; onBack: () => void; onRestart: () => void }) {
  return (
    <div className="flex h-full flex-col bg-[#f2f1ee]" data-testid="cognito-screen">
      <div className="flex h-12 shrink-0 items-center justify-between px-2">
        <button type="button" onClick={onBack} aria-label="Atrás" className="grid size-11 place-items-center rounded-full"><ChevronLeft className="size-6" /></button>
        <RestartButton onRestart={onRestart} />
      </div>
      <div className="scroll-area min-h-0 flex-1 overflow-y-auto px-5 pb-6">
        <div className="rounded-lg border border-[#dcd8d0] bg-white px-6 py-7 shadow-[0_1px_3px_rgb(0_0_0/0.06)]">
          <div className="flex justify-center"><Wordmark /></div>
          {children}
        </div>
        <p className="mt-4 text-center text-[11.5px] leading-snug text-(--m-muted)">
          Simulación de Amazon Cognito (managed login). En producción esta pantalla la muestra Cognito con el logo, colores y fuentes de Serbell. Ninguna cuenta se crea aquí.
        </p>
      </div>
    </div>
  );
}

const cognitoInput = "mt-1 h-11 w-full rounded-md border border-[#c9c5bd] bg-white px-3 text-[16px] outline-none focus:border-(--m-primary) focus:ring-2 focus:ring-(--m-select)";
const cognitoButton = "mt-6 h-11 w-full rounded-md bg-(--m-primary) text-[15px] font-semibold text-(--m-on-primary)";

function CognitoAuth({
  mode,
  onSwitch,
  onBack,
  onRestart,
  onSignedUp,
  onSignedIn,
}: {
  mode: "signup" | "signin";
  onSwitch: () => void;
  onBack: () => void;
  onRestart: () => void;
  onSignedUp: (email: string) => void;
  onSignedIn: (email: string) => void;
}) {
  const [email, setEmail] = useState(DEMO_EMAIL);
  const [password, setPassword] = useState(DEMO_PASSWORD);
  const [confirm, setConfirm] = useState(DEMO_PASSWORD);
  const [error, setError] = useState<string | null>(null);
  const problems = passwordProblems(password);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (mode === "signin") {
      if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Escribe un correo válido.");
      if (!password) return setError("Escribe tu contraseña.");
      return onSignedIn(email.trim());
    }
    const problem = firstError(signUpSchema.safeParse({ email: email.trim(), password }));
    if (problem) return setError(problem);
    if (password !== confirm) return setError("Las contraseñas no coinciden.");
    onSignedUp(email.trim());
  }

  return (
    <CognitoShell onBack={onBack} onRestart={onRestart}>
      <form onSubmit={submit} noValidate>
        <h1 className="mt-6 text-center text-[20px] font-semibold">{mode === "signup" ? "Crear cuenta" : "Iniciar sesión"}</h1>
        <label className="mt-6 block text-[14px] font-medium">
          Correo electrónico
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" className={cognitoInput} data-testid="cognito-email" />
        </label>
        <label className="mt-4 block text-[14px] font-medium">
          Contraseña
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === "signup" ? "new-password" : "current-password"} className={cognitoInput} data-testid="cognito-password" />
        </label>
        {mode === "signup" ? (
          <>
            <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[12.5px]">
              {["8 caracteres", "una minúscula", "una mayúscula", "un número", "un símbolo"].map((rule) => {
                const ok = password.length > 0 && !problems.includes(rule);
                return (
                  <li key={rule} className={cn("flex items-center gap-1.5", ok ? "text-(--m-positive)" : "text-(--m-muted)")}>
                    <Check className={cn("size-3.5", !ok && "opacity-30")} /> {rule}
                  </li>
                );
              })}
            </ul>
            <label className="mt-4 block text-[14px] font-medium">
              Confirmar contraseña
              <input type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} autoComplete="new-password" className={cognitoInput} data-testid="cognito-confirm" />
            </label>
          </>
        ) : (
          <p className="mt-2 text-[12.5px] text-(--m-muted)">Demo: los datos ya están llenos. Entras con Constructora New York.</p>
        )}
        {error ? <p className="mt-3 text-[13px] text-(--m-error)" role="alert">{error}</p> : null}
        <button type="submit" className={cognitoButton} data-testid="cognito-submit">{mode === "signup" ? "Crear cuenta" : "Iniciar sesión"}</button>
        <p className="mt-5 text-center text-[14px]">
          {mode === "signup" ? "¿Ya tienes cuenta? " : "¿No tienes cuenta? "}
          <button type="button" onClick={() => { setError(null); onSwitch(); }} className="font-medium text-(--m-primary) underline-offset-2 hover:underline">
            {mode === "signup" ? "Inicia sesión" : "Crea una"}
          </button>
        </p>
      </form>
    </CognitoShell>
  );
}

function CognitoVerify({ email, onBack, onRestart, onVerified }: { email: string; onBack: () => void; onRestart: () => void; onVerified: () => void }) {
  const [code, setCode] = useState(DEMO_CODE);
  const [error, setError] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  return (
    <CognitoShell onBack={onBack} onRestart={onRestart}>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          const problem = firstError(codeSchema.safeParse(code.trim()));
          if (problem) return setError(problem);
          onVerified();
        }}
      >
        <h1 className="mt-6 text-center text-[20px] font-semibold">Confirma tu cuenta</h1>
        <p className="mt-2 text-center text-[14px] text-(--m-muted)">Enviamos un código a <span className="font-medium text-(--m-text)">{email}</span>.</p>
        <label className="mt-6 block text-[14px] font-medium">
          Código de verificación
          <input
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            className={cn(cognitoInput, "num text-center text-[22px] tracking-[0.4em]")}
            data-testid="cognito-code"
          />
        </label>
        <p className="mt-2 text-[12.5px] text-(--m-muted)">Demo: no se envía ningún correo. El código ya está lleno; cualquier código de 6 dígitos sirve.</p>
        {error ? <p className="mt-3 text-[13px] text-(--m-error)" role="alert">{error}</p> : null}
        <button type="submit" className={cognitoButton} data-testid="cognito-verify">Confirmar cuenta</button>
        <button type="button" onClick={() => setResent(true)} className="mt-4 w-full text-center text-[14px] font-medium text-(--m-primary)">
          {resent ? "Código reenviado (simulado)" : "Reenviar código"}
        </button>
      </form>
    </CognitoShell>
  );
}

function StepHeader({ title, detail }: { title: string; detail: string }) {
  return (
    <>
      <h1 className="display mt-2 text-[28px] font-semibold leading-tight">{title}</h1>
      <p className="mt-1.5 text-[15px] text-(--m-muted)">{detail}</p>
    </>
  );
}

function NextButton({ testId }: { testId: string }) {
  return (
    <button type="submit" className="mt-8 h-[52px] w-full rounded-full bg-(--m-primary) text-[16px] font-medium text-(--m-on-primary)" data-testid={testId}>
      Continuar
    </button>
  );
}

function Chips<T extends string>({ options, value, onChange, testId }: { options: readonly T[]; value: T | null; onChange: (value: T) => void; testId: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => onChange(option)}
          aria-pressed={option === value}
          data-testid={`${testId}-${option}`}
          className={cn(
            "h-10 rounded-full px-4 text-[14.5px] transition",
            option === value ? "bg-(--m-primary) text-(--m-on-primary)" : "border border-(--m-border) bg-(--m-surface)",
          )}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

function BasicsStep({ initial, onNext }: { initial: Basics | null; onNext: (basics: Basics) => void }) {
  const [firstName, setFirstName] = useState(initial?.firstName ?? DEMO_OWNER);
  const [lastName, setLastName] = useState(initial?.lastName ?? DEMO_BASICS.lastName);
  const [phone, setPhone] = useState(initial?.phone ?? DEMO_BASICS.phone);
  const [role, setRole] = useState<Basics["role"] | null>(initial?.role ?? "Dueño");
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="pb-6"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const parsed = basicsSchema.safeParse({ firstName, lastName, phone, role });
        if (!parsed.success) return setError(firstError(parsed));
        onNext(parsed.data);
      }}
    >
      <StepHeader title="Cuéntame de ti" detail="Así sé con quién hablo y qué puedes ver." />
      <div className="mt-6 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Nombre"><input value={firstName} onChange={(event) => setFirstName(event.target.value)} autoComplete="given-name" className={input} data-testid="basics-first" /></Field>
          <Field label="Apellido (opcional)"><input value={lastName} onChange={(event) => setLastName(event.target.value)} autoComplete="family-name" className={input} /></Field>
        </div>
        <Field label="Teléfono"><input value={phone} onChange={(event) => setPhone(event.target.value)} type="tel" autoComplete="tel" placeholder="+1 (212) 555-0142" className={input} data-testid="basics-phone" /></Field>
        <Field label="Tu rol en la empresa" group><Chips options={ROLES} value={role} onChange={setRole} testId="role" /></Field>
      </div>
      {error ? <p className="mt-3 text-[13px] text-(--m-error)" role="alert">{error}</p> : null}
      <NextButton testId="basics-next" />
    </form>
  );
}

function BusinessStep({ initial, onNext }: { initial: Business | null; onNext: (business: Business) => void }) {
  const [industry, setIndustry] = useState<Business["industry"] | null>(initial?.industry ?? DEMO_BUSINESS.industry);
  const [description, setDescription] = useState(initial?.description ?? DEMO_BUSINESS.description);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="pb-6"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const parsed = businessSchema.safeParse({ industry, description });
        if (!parsed.success) return setError(firstError(parsed));
        onNext(parsed.data);
      }}
    >
      <StepHeader title="¿Qué hace tu empresa?" detail="Con esto propongo categorías y sé cómo medir tu rentabilidad." />
      <div className="mt-6 space-y-5">
        <Chips options={INDUSTRIES} value={industry} onChange={setIndustry} testId="industry" />
        <Field label="En una frase (opcional)">
          <input value={description} onChange={(event) => setDescription(event.target.value)} maxLength={140} placeholder="Construimos albercas residenciales" className={input} />
        </Field>
      </div>
      {error ? <p className="mt-3 text-[13px] text-(--m-error)" role="alert">{error}</p> : null}
      <NextButton testId="business-next" />
    </form>
  );
}

function CompanyStep({ initial, onNext }: { initial: CompanyProfile | null; onNext: (company: CompanyProfile) => void }) {
  const [legalName, setLegalName] = useState(initial?.legalName ?? DEMO_COMPANY_NAME);
  const [state, setState] = useState<CompanyProfile["state"] | null>(initial?.state ?? "New York");
  const [ein, setEin] = useState(initial?.ein ?? DEMO_EIN);
  const [currency, setCurrency] = useState<CompanyProfile["currency"]>(initial?.currency ?? "USD");
  const [quickbooks, setQuickbooks] = useState(initial?.quickbooks ?? false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="pb-6"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const parsed = companySchema.safeParse({ legalName, state, ein, currency, quickbooks });
        if (!parsed.success) return setError(firstError(parsed));
        onNext(parsed.data);
      }}
    >
      <StepHeader title="Tu empresa" detail="Cada empresa guarda sus bancos, documentos y números por separado." />
      <div className="mt-6 space-y-5">
        <Field label="Nombre de la empresa"><input value={legalName} onChange={(event) => setLegalName(event.target.value)} autoComplete="organization" className={input} data-testid="company-name" /></Field>
        <Field label="Estado" group><Chips options={US_STATES} value={state} onChange={setState} testId="state" /></Field>
        <Field label="EIN (opcional)"><input value={ein} onChange={(event) => setEin(event.target.value)} inputMode="numeric" placeholder="12-3456789" className={input} /></Field>
        <Field label="Moneda" group>
          <div className="grid grid-cols-2 gap-1 rounded-full bg-(--m-sunken) p-1">
            {(["USD", "MXN"] as const).map((item) => (
              <button key={item} type="button" onClick={() => setCurrency(item)} aria-pressed={currency === item} className={cn("h-10 rounded-full text-[14.5px]", currency === item ? "bg-(--m-surface) font-semibold shadow-sm" : "text-(--m-muted)")}>
                {item === "USD" ? "Dólares (USD)" : "Pesos (MXN)"}
              </button>
            ))}
          </div>
        </Field>
        <Field label="¿Usas QuickBooks Online?" group>
          <div className="grid grid-cols-2 gap-1 rounded-full bg-(--m-sunken) p-1">
            {[false, true].map((item) => (
              <button key={String(item)} type="button" onClick={() => setQuickbooks(item)} aria-pressed={quickbooks === item} className={cn("h-10 rounded-full text-[14.5px]", quickbooks === item ? "bg-(--m-surface) font-semibold shadow-sm" : "text-(--m-muted)")}>
                {item ? "Sí" : "No, empiezo de cero"}
              </button>
            ))}
          </div>
          {quickbooks ? <p className="mt-2 text-[13px] text-(--m-warning)">La importación desde QuickBooks llega en la fase 2. Por ahora empezamos de cero y lo traemos después.</p> : null}
        </Field>
      </div>
      {error ? <p className="mt-3 text-[13px] text-(--m-error)" role="alert">{error}</p> : null}
      <NextButton testId="company-next" />
    </form>
  );
}

function RestartButton({ onRestart }: { onRestart: () => void }) {
  return (
    <button
      type="button"
      onClick={onRestart}
      title="Empezar de nuevo desde la bienvenida"
      className="flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13.5px] font-medium text-(--m-muted) transition-colors hover:text-(--m-text)"
      data-testid="onboarding-restart"
    >
      <RotateCcw className="size-4" />
      Reiniciar
    </button>
  );
}

function Ready({ name, onEnter, onRestart }: { name: string; onEnter: () => void; onRestart: () => void }) {
  const [reviewing, setReviewing] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setReviewing(false), 1400);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className="flex min-h-full flex-col pb-[max(28px,env(safe-area-inset-bottom))]" data-testid="onboarding-ready">
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <Isotipo thinking={reviewing} className="h-9 w-auto" />
        <h1 className="display mt-8 text-[28px] font-semibold leading-tight">{reviewing ? "Revisando tus finanzas…" : `Todo listo, ${name}.`}</h1>
        <p className="mt-2 text-[15px] text-(--m-muted)">{reviewing ? "Bancos, cuentas por cobrar y comprobantes." : "Ya sé qué deberíamos atender primero."}</p>
      </div>
      <button type="button" disabled={reviewing} onClick={onEnter} className="h-[52px] w-full rounded-full bg-(--m-primary) text-[16px] font-medium text-(--m-on-primary) transition-opacity disabled:opacity-0" data-testid="onboarding-enter">
        Entrar a Serbell
      </button>
      <button type="button" onClick={onRestart} className="mt-2 h-12 w-full text-[15px] font-medium text-(--m-muted)" data-testid="onboarding-restart-ready">
        Empezar de nuevo
      </button>
    </div>
  );
}
