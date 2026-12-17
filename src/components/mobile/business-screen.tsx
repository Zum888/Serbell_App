"use client";

import { initials } from "@/lib/mobile/names";
import { ChevronRight, Hammer, Plug, Truck, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { PlaidDemo } from "@/components/mobile/plaid-demo";
import { Card, Pill, ScreenTitle, SectionLabel } from "@/components/mobile/screen-bits";
import { Sheet } from "@/components/mobile/sheet";
import { useCompany } from "@/components/mobile/use-company";
import { openCents, projectProfit } from "@/lib/mobile/finance";
import { formatBps, formatMoney } from "@/lib/mobile/money";
import { updateApp } from "@/lib/mobile/store";

const ROLE_LABEL = { Owner: "Dueño", Administrator: "Administrador", Employee: "Empleado", Accountant: "Contador" } as const;

export function BusinessScreen() {
  const company = useCompany();
  const [list, setList] = useState<"clientes" | "proveedores" | null>(null);
  const [plaid, setPlaid] = useState(false);
  const money = (cents: number) => formatMoney(cents, company.currency);
  const profile = company.app.company;

  const customers = [...new Set(company.invoices.map((invoice) => invoice.customer))].map((name) => ({
    name,
    detail: `${company.invoices.filter((invoice) => invoice.customer === name).length} facturas`,
    value: company.invoices.filter((invoice) => invoice.customer === name).reduce((sum, invoice) => sum + openCents(invoice), 0),
  }));
  const vendors = [...new Set([...company.bills.map((bill) => bill.vendor), ...company.transactions.filter((tx) => tx.amountCents < 0).map((tx) => tx.merchant)])].map((name) => ({
    name,
    detail: company.bills.some((bill) => bill.vendor === name) ? "Tiene facturas por pagar" : "Compras con tarjeta o transferencia",
    value: company.bills.filter((bill) => bill.vendor === name).reduce((sum, bill) => sum + openCents(bill), 0),
  }));
  const rows = list === "clientes" ? customers : vendors;

  return (
    <div>
      <ScreenTitle title="Tu negocio" back="/app" />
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
              <span className="grid size-9 place-items-center text-(--m-muted)"><Hammer className="size-[18px]" strokeWidth={1.7} /></span>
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
          <span className="grid size-9 place-items-center text-(--m-muted)"><Users className="size-[18px]" strokeWidth={1.7} /></span>
          <span className="flex-1 text-[15.5px] font-medium">Clientes</span>
          <span className="text-[14px] text-(--m-muted)">{customers.length}</span>
          <ChevronRight className="size-5 text-(--m-faint)" />
        </button>
        <button type="button" onClick={() => setList("proveedores")} className="flex min-h-[60px] w-full items-center gap-3.5 px-4 text-left">
          <span className="grid size-9 place-items-center text-(--m-muted)"><Truck className="size-[18px]" strokeWidth={1.7} /></span>
          <span className="flex-1 text-[15.5px] font-medium">Proveedores</span>
          <span className="text-[14px] text-(--m-muted)">{vendors.length}</span>
          <ChevronRight className="size-5 text-(--m-faint)" />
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

      <SectionLabel>Bancos</SectionLabel>
      <Card className="divide-y divide-(--m-border) overflow-hidden">
        <button type="button" onClick={() => setPlaid(true)} className="flex min-h-[60px] w-full items-center gap-3.5 px-4 text-left" data-testid="integration-plaid">
          <span className="grid size-9 place-items-center text-(--m-muted)"><Plug className="size-[18px]" strokeWidth={1.7} /></span>
          <span className="flex-1">
            <span className="block text-[15.5px] font-medium">Bancos con Plaid</span>
            <span className="text-[12.5px] text-(--m-muted)">{company.accounts.length} cuentas conectadas</span>
          </span>
          <Pill tone="warning">Demo</Pill>
        </button>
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
