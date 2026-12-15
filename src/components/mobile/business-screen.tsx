"use client";

import { initials } from "@/lib/mobile/names";
import { Building2, ChevronRight, Hammer, Languages, Plug, RotateCcw, Truck, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PlaidDemo } from "@/components/mobile/plaid-demo";
import { Card, Pill, ScreenTitle, SectionLabel, SoonRow } from "@/components/mobile/screen-bits";
import { Sheet } from "@/components/mobile/sheet";
import { useCompany } from "@/components/mobile/use-company";
import { openCents, projectProfit } from "@/lib/mobile/finance";
import { formatBps, formatMoney } from "@/lib/mobile/money";
import { resetApp, updateApp } from "@/lib/mobile/store";

const ROLE_LABEL = { Owner: "Dueño", Administrator: "Administrador", Employee: "Empleado", Accountant: "Contador" } as const;

export function BusinessScreen() {
  const router = useRouter();
  const company = useCompany();
  const [list, setList] = useState<"clientes" | "proveedores" | null>(null);
  const [plaid, setPlaid] = useState(false);
  const money = (cents: number) => formatMoney(cents, company.currency);
  const profile = company.app.company;

  const customers = [...new Set(company.invoices.map((invoice) => invoice.customer))].map((name) => ({
    name,
    detail: `${company.invoices.filter((invoice) => invoice.customer === name).length} invoices`,
    value: company.invoices.filter((invoice) => invoice.customer === name).reduce((sum, invoice) => sum + openCents(invoice), 0),
  }));
  const vendors = [...new Set([...company.bills.map((bill) => bill.vendor), ...company.transactions.filter((tx) => tx.amountCents < 0).map((tx) => tx.merchant)])].map((name) => ({
    name,
    detail: company.bills.some((bill) => bill.vendor === name) ? "Tiene bills abiertos" : "Compras con tarjeta o transferencia",
    value: company.bills.filter((bill) => bill.vendor === name).reduce((sum, bill) => sum + openCents(bill), 0),
  }));
  const rows = list === "clientes" ? customers : vendors;

  return (
    <div>
      <ScreenTitle title="Negocio" />
      <Card className="flex items-center gap-4 px-5 py-4">
        <span className="grid size-12 place-items-center rounded-2xl bg-(--m-select) text-[16px] font-semibold text-(--m-primary)">{initials(company.legalName)}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17px] font-semibold" data-testid="business-name">{company.legalName}</span>
          <span className="text-[13px] text-(--m-muted)">
            {company.app.business?.industry ?? company.industry} · {profile?.state ?? company.state} · {profile?.currency ?? company.currency}
          </span>
        </span>
      </Card>
      {profile && profile.currency !== company.currency ? (
        <p className="mx-6 mt-2 text-[12.5px] text-(--m-warning)">Elegiste {profile.currency}; los datos de demostración están en {company.currency}.</p>
      ) : null}

      <SectionLabel>Proyectos y trabajos</SectionLabel>
      <Card className="divide-y divide-(--m-border) overflow-hidden">
        {company.projects.map((project) => {
          const profit = projectProfit(project, company.invoices);
          return (
            <Link key={project.id} href="/app/finanzas?vista=rentabilidad" className="flex items-center gap-3.5 px-4 py-3">
              <span className="grid size-9 place-items-center rounded-full bg-(--m-sunken) text-(--m-primary)"><Hammer className="size-[18px]" strokeWidth={1.7} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15.5px] font-medium">{project.name}</span>
                <span className="text-[13px] text-(--m-muted)">{project.customer}</span>
              </span>
              <span className="text-right">
                <span className="num block text-[15px] font-semibold">{money(profit.directProfitCents)}</span>
                <span className="num text-[12px] text-(--m-muted)">margen {formatBps(profit.marginBps)}</span>
              </span>
            </Link>
          );
        })}
      </Card>

      <SectionLabel>Contactos</SectionLabel>
      <Card className="divide-y divide-(--m-border) overflow-hidden">
        <button type="button" onClick={() => setList("clientes")} className="flex min-h-[60px] w-full items-center gap-3.5 px-4 text-left" data-testid="open-clientes">
          <span className="grid size-9 place-items-center rounded-full bg-(--m-sunken) text-(--m-primary)"><Users className="size-[18px]" strokeWidth={1.7} /></span>
          <span className="flex-1 text-[15.5px] font-medium">Clientes</span>
          <span className="text-[14px] text-(--m-muted)">{customers.length}</span>
          <ChevronRight className="size-5 text-[#a3aab0]" />
        </button>
        <button type="button" onClick={() => setList("proveedores")} className="flex min-h-[60px] w-full items-center gap-3.5 px-4 text-left">
          <span className="grid size-9 place-items-center rounded-full bg-(--m-sunken) text-(--m-primary)"><Truck className="size-[18px]" strokeWidth={1.7} /></span>
          <span className="flex-1 text-[15.5px] font-medium">Proveedores</span>
          <span className="text-[14px] text-(--m-muted)">{vendors.length}</span>
          <ChevronRight className="size-5 text-[#a3aab0]" />
        </button>
      </Card>

      <SectionLabel>Equipo y contador</SectionLabel>
      <Card className="divide-y divide-(--m-border) overflow-hidden">
        {company.team.map((member, index) => (
          <div key={member.email} className="flex items-center gap-3.5 px-4 py-3">
            <span className="grid size-9 place-items-center rounded-full bg-(--m-sunken) text-[13px] font-semibold">{(index === 0 ? company.ownerName : member.name).slice(0, 1)}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-medium">{index === 0 ? company.ownerName : member.name}</span>
              <span className="text-[12.5px] text-(--m-muted)">{member.note}</span>
            </span>
            <Pill>{ROLE_LABEL[member.role]}</Pill>
          </div>
        ))}
      </Card>

      <SectionLabel>Integraciones</SectionLabel>
      <Card className="divide-y divide-(--m-border) overflow-hidden">
        <button type="button" onClick={() => setPlaid(true)} className="flex min-h-[60px] w-full items-center gap-3.5 px-4 text-left" data-testid="integration-plaid">
          <span className="grid size-9 place-items-center rounded-full bg-(--m-sunken) text-(--m-primary)"><Plug className="size-[18px]" strokeWidth={1.7} /></span>
          <span className="flex-1">
            <span className="block text-[15.5px] font-medium">Bancos con Plaid</span>
            <span className="text-[12.5px] text-(--m-muted)">{company.accounts.length} cuentas · simulado</span>
          </span>
          <Pill tone="warning">Demo</Pill>
        </button>
        <div className="flex min-h-[60px] items-center gap-3.5 px-4">
          <span className="grid size-9 place-items-center rounded-full bg-(--m-sunken) text-(--m-primary)"><Building2 className="size-[18px]" strokeWidth={1.7} /></span>
          <span className="flex-1">
            <span className="block text-[15.5px] font-medium">Inicio de sesión con Amazon Cognito</span>
            <span className="text-[12.5px] text-(--m-muted)">Pantallas simuladas, sin User Pool conectado</span>
          </span>
          <Pill tone="warning">Demo</Pill>
        </div>
        <SoonRow title="QuickBooks Online" phase="Fase 2" />
      </Card>

      <SectionLabel>Configuración</SectionLabel>
      <Card className="divide-y divide-(--m-border) overflow-hidden">
        <div className="flex min-h-[56px] items-center gap-3.5 px-4">
          <Languages className="size-[18px] text-(--m-primary)" strokeWidth={1.7} />
          <span className="flex-1 text-[15.5px]">Idioma</span>
          <span className="text-[14px] text-(--m-muted)">Español · English en fase 2</span>
        </div>
        <button
          type="button"
          onClick={() => { resetApp(); router.replace("/app/bienvenida"); }}
          className="flex min-h-[56px] w-full items-center gap-3.5 px-4 text-left text-(--m-error)"
          data-testid="reset-demo"
        >
          <RotateCcw className="size-[18px]" strokeWidth={1.7} />
          <span className="flex-1 text-[15.5px]">Reiniciar la demo</span>
        </button>
      </Card>

      <SectionLabel>Próximamente</SectionLabel>
      <Card className="divide-y divide-(--m-border) overflow-hidden">
        <SoonRow title="Productos y servicios" phase="Fase 2" />
        <SoonRow title="Cotizaciones" phase="Fase 3" />
        <SoonRow title="Objetivos empresariales" phase="Fase 3" />
      </Card>

      <Sheet open={list !== null} onClose={() => setList(null)} title={list === "clientes" ? "Clientes" : "Proveedores"} testId="contacts-sheet">
        <ul className="divide-y divide-(--m-border) pb-2">
          {rows.map((row) => (
            <li key={row.name} className="flex h-16 items-center justify-between gap-3">
              <span className="min-w-0">
                <span className="block truncate text-[15.5px] font-medium">{row.name}</span>
                <span className="text-[13px] text-(--m-muted)">{row.detail}</span>
              </span>
              {row.value ? <span className="num text-[15px] font-semibold">{money(row.value)}</span> : null}
            </li>
          ))}
        </ul>
      </Sheet>

      <Sheet open={plaid} onClose={() => setPlaid(false)} full testId="plaid-sheet">
        <PlaidDemo
          connected={company.app.connectedAccounts}
          onConnect={(ids) => updateApp((state) => ({ connectedAccounts: [...new Set([...state.connectedAccounts, ...ids])] }))}
          onDone={() => setPlaid(false)}
        />
      </Sheet>
    </div>
  );
}
