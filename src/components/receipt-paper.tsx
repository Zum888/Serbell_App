import { formatCentsPlain } from "@/lib/money";

type Figures = { folio: string; subtotal: number; tax: number; total: number };

type Store = {
  kind: "retail" | "fuel" | "lodging";
  logo: React.ReactNode;
  address: string[];
  lines: string[];
  items: [string, string][];
  footer: string;
};

const STORES: { match: RegExp; store: Store }[] = [
  {
    match: /costco/i,
    store: {
      kind: "retail",
      logo: (
        <div className="text-center leading-none">
          <p className="text-[22px] font-black tracking-tight text-[#e31837] italic">COSTCO</p>
          <p className="mt-0.5 text-[9px] font-bold tracking-[0.3em] text-[#005daa]">WHOLESALE</p>
        </div>
      ),
      address: ["IRVING #1022", "4401 W AIRPORT FWY", "IRVING, TX 75062"],
      lines: ["Member 111882244101"],
      items: [
        ["KS PAPER TOWEL 12CT", "1093722"],
        ["KS WATER 40PK", "1088102"],
        ["MOBIL 1 5W30 6QT", "1254830"],
        ["DURACELL AA 40CT", "1199870"],
        ["SHOP TOWELS 200CT", "1460021"],
        ["KS TRASH BAGS 200", "1022349"],
      ],
      footer: "THANK YOU! PLEASE COME AGAIN",
    },
  },
  {
    match: /walmart/i,
    store: {
      kind: "retail",
      logo: (
        <p className="flex items-center justify-center gap-1 text-[22px] font-bold tracking-tight text-[#0071ce]">
          Walmart <span className="text-[20px] text-[#ffc220]">✱</span>
        </p>
      ),
      address: ["Save money. Live better.", "(972) 255-0294", "MGR. JOSE HERNANDEZ", "1903 N BELTLINE RD", "IRVING TX 75061"],
      lines: ["ST# 0512 OP# 009021 TE# 14 TR# 08291"],
      items: [
        ["GV WATER 24PK", "007874235186"],
        ["DUCT TAPE 3PK", "005113132118"],
        ["ZEP DEGREASER", "007612800138"],
        ["RAINX WIPER 22", "007906350122"],
        ["PRESTONE COOLNT", "007003400241"],
        ["HANES WORK SOCK", "004311512342"],
      ],
      footer: "# ITEMS SOLD 4  ·  TC# 7720 1188 4401 9925",
    },
  },
  {
    match: /sam'?s/i,
    store: {
      kind: "retail",
      logo: (
        <p className="text-center text-[20px] font-bold tracking-tight text-[#0067a0]">
          Sam&apos;s <span className="font-black">Club</span>
        </p>
      ),
      address: ["CLUB #6449", "2600 W AIRPORT FWY", "IRVING TX 75062"],
      lines: ["MEMBER #10188 4421 0093"],
      items: [
        ["MM BOTTLED WATER", "980015772"],
        ["MM COPY PAPER 10R", "980137744"],
        ["CASTROL GTX 5QT", "980220019"],
        ["MM NITRILE GLOVE", "980441023"],
        ["CLOROX WIPES 5PK", "980330191"],
      ],
      footer: "THANK YOU FOR SHOPPING SAM'S CLUB",
    },
  },
  {
    match: /autozone/i,
    store: {
      kind: "retail",
      logo: (
        <p className="text-center text-[21px] font-black tracking-tight text-[#d52b1e] italic">
          AutoZone<span className="text-[#f37f00]">▸</span>
        </p>
      ),
      address: ["STORE #4418", "2215 W IRVING BLVD", "IRVING TX 75061", "(972) 579-1172"],
      lines: ["SALES ASSOC: MARCO R."],
      items: [
        ["DURALAST BRAKE PAD", "MKD1210"],
        ["STP OIL FILTER", "S3387A"],
        ["SERPENTINE BELT", "K060841"],
        ["VALUCRAFT WIPER", "VC22"],
        ["PRESTONE ANTIFRZ", "AF2100"],
      ],
      footer: "RETURNS WITH RECEIPT WITHIN 90 DAYS",
    },
  },
  {
    match: /napa/i,
    store: {
      kind: "retail",
      logo: (
        <div className="mx-auto w-fit rounded-sm bg-[#0a3a7d] px-2 py-1 text-center leading-none">
          <p className="text-[18px] font-black tracking-wider text-[#ffc72c]">NAPA</p>
          <p className="text-[7px] font-bold tracking-[0.2em] text-white">AUTO PARTS</p>
        </div>
      ),
      address: ["IRVING AUTO SUPPLY", "811 E IRVING BLVD", "IRVING TX 75060"],
      lines: ["COUNTER: 02  TERMS: CHARGE"],
      items: [
        ["NAPA GOLD OIL FLTR", "1515"],
        ["BRAKE ROTOR FRONT", "PRT 5534"],
        ["NAPA BATTERY 65", "BAT 7565"],
        ["SPARK PLUG IRIDIUM", "PLG 4017"],
        ["SHOP RAGS 50CT", "MOP 7700"],
      ],
      footer: "KNOW HOW. NAPA.",
    },
  },
  {
    match: /pep boys/i,
    store: {
      kind: "retail",
      logo: <p className="text-center text-[19px] font-black tracking-tight text-[#e2231a]">PEP BOYS</p>,
      address: ["STORE 0871", "3500 W ROCHELLE RD", "IRVING TX 75062"],
      lines: ["SERVICE ADVISOR: L. GARZA"],
      items: [
        ["OIL CHANGE SYNTH", "SVC-OC"],
        ["CABIN AIR FILTER", "CF10285"],
        ["TIRE ROTATION", "SVC-TR"],
        ["WIPER BLADE 20", "WB20"],
      ],
      footer: "THANK YOU FOR CHOOSING PEP BOYS",
    },
  },
  {
    match: /office depot/i,
    store: {
      kind: "retail",
      logo: (
        <p className="text-center text-[18px] font-black tracking-tight text-[#cc0000]">
          OFFICE <span className="text-[#1d1d1f]">DEPOT</span>
        </p>
      ),
      address: ["STORE #2211", "7707 N MACARTHUR BLVD", "IRVING TX 75063"],
      lines: ["REWARDS #4400 1928 33"],
      items: [
        ["HP 64XL BLACK INK", "N9J92AN"],
        ["COPY PAPER 8.5X11", "348037"],
        ["BIC PENS 12PK", "813449"],
        ["FILE FOLDERS 100", "501262"],
        ["SHIPPING LABELS", "612221"],
      ],
      footer: "TAKING CARE OF BUSINESS",
    },
  },
  {
    match: /ace hardware|harbor freight|home depot/i,
    store: {
      kind: "retail",
      logo: <p className="text-center text-[18px] font-black tracking-tight text-[#e2231a]">HARDWARE</p>,
      address: ["1420 W PIONEER DR", "IRVING TX 75061"],
      lines: ["CASHIER: 11"],
      items: [
        ["RATCHET SET 3/8", "64012"],
        ["ZIP TIES 100PK", "22891"],
        ["WORK GLOVES L", "57719"],
        ["WD-40 12OZ", "49011"],
      ],
      footer: "THANK YOU",
    },
  },
  {
    match: /pilot|flying j|love'?s|shell|racetrac|ta travel|fleetsmarts|chevron|exxon/i,
    store: {
      kind: "fuel",
      logo: null,
      address: ["I-35E EXIT 431", "DALLAS TX 75247"],
      lines: ["PUMP 07  ·  DIESEL #2"],
      items: [],
      footer: "THANK YOU · DRIVE SAFE",
    },
  },
  {
    match: /comfort inn|hotel|inn\b/i,
    store: {
      kind: "lodging",
      logo: null,
      address: ["3801 W AIRPORT FWY", "IRVING TX 75062"],
      lines: ["ROOM 214  ·  1 NIGHT"],
      items: [],
      footer: "WE HOPE TO SEE YOU AGAIN",
    },
  },
];

function hash(text: string) {
  let value = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

function rng(seed: number) {
  let state = seed || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function split(total: number, count: number, random: () => number) {
  if (count <= 1 || total < count * 200) return [total];
  const weights = Array.from({ length: count }, () => 0.4 + random());
  const sum = weights.reduce((acc, weight) => acc + weight, 0);
  const parts = weights.map((weight) => Math.max(99, Math.round((total * weight) / sum)));
  const drift = total - parts.reduce((acc, part) => acc + part, 0);
  parts[0] += drift;
  return parts[0] > 0 ? parts : [total];
}

function money(cents: number) {
  return formatCentsPlain(cents);
}

function calendarDay(day: string) {
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(day);
  return iso ? `${iso[2]}/${iso[3]}/${iso[1]}` : day;
}

function stamp(day: string, random: () => number) {
  const hour = 7 + Math.floor(random() * 12);
  const minute = Math.floor(random() * 60);
  return `${calendarDay(day)} ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function genericStore(merchant: string): Store {
  return {
    kind: "retail",
    logo: <p className="text-center text-[17px] font-black tracking-tight uppercase">{merchant}</p>,
    address: ["IRVING TX"],
    lines: [],
    items: [
      ["MERCHANDISE", "0001"],
      ["SUPPLIES", "0002"],
      ["SERVICE", "0003"],
    ],
    footer: "THANK YOU",
  };
}

/** A realistic, deterministic thermal receipt or invoice built from the movement's figures. */
export function ReceiptPaper({
  merchant,
  day,
  figures,
  mask,
  fileName,
}: {
  merchant: string;
  day: string;
  figures: Figures;
  mask?: string;
  fileName: string;
}) {
  const random = rng(hash(`${merchant}|${figures.total}|${day}`));
  if (INCOME.test(merchant)) {
    const client = merchant.replace(/^(cobro\s+(de\s+)?)?cliente\s+/i, "").trim() || merchant;
    return <InvoicePaper merchant="Quick Pick Logistics LLC" billTo={client} day={day} figures={figures} random={random} services />;
  }
  if (/fac|inv|factura|invoice/i.test(fileName)) return <InvoicePaper merchant={merchant} day={day} figures={figures} random={random} />;
  const store = STORES.find((entry) => entry.match.test(merchant))?.store ?? genericStore(merchant);
  const when = stamp(day, random);
  const approval = String(100000 + Math.floor(random() * 899999));
  const card = mask ?? "4417";

  let rows: { label: string; detail?: string; cents: number }[];
  if (store.kind === "fuel") {
    const price = 369 + Math.floor(random() * 40);
    const gallons = figures.subtotal / price;
    rows = [{ label: "DIESEL #2", detail: `${gallons.toFixed(3)} GAL @ $${(price / 100).toFixed(3)}/GAL`, cents: figures.subtotal }];
  } else if (store.kind === "lodging") {
    const fee = Math.round(figures.subtotal * 0.06);
    rows = [
      { label: "ROOM CHARGE", detail: "KING NON-SMOKING", cents: figures.subtotal - fee },
      { label: "RESORT FEE", cents: fee },
    ];
  } else {
    const count = Math.min(store.items.length, 2 + Math.floor(random() * 3));
    const parts = split(figures.subtotal, count, random);
    rows = parts.map((cents, index) => {
      const [label, sku] = store.items[index % store.items.length] ?? ["ITEM", "0000"];
      return { label, detail: sku, cents };
    });
  }

  return (
    <div className="drop-shadow-[0_6px_14px_rgba(0,0,0,0.14)]">
      <div className="receipt-paper w-[248px] bg-[#fdfdfb] px-4 pt-4 pb-6 font-mono text-[10px] leading-[1.45] text-[#1d1d1f]">
        <div className="font-sans">{store.logo ?? <p className="text-center text-[17px] font-black tracking-tight uppercase">{merchant}</p>}</div>
        <div className="mt-2 text-center text-[#3a3a3c]">
          {store.address.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
        <div className="mt-2 flex justify-between text-[#3a3a3c]">
          <span>{when}</span>
          <span>#{figures.folio}</span>
        </div>
        {store.lines.map((line) => (
          <p key={line} className="text-[#3a3a3c]">{line}</p>
        ))}
        <div className="my-2 border-t border-dashed border-[#9a9a9e]" />
        <ul className="space-y-1">
          {rows.map((row, index) => (
            <li key={`${row.label}-${index}`}>
              <div className="flex justify-between gap-2">
                <span className="truncate">{row.label}</span>
                <span className="shrink-0">{money(row.cents)}</span>
              </div>
              {row.detail ? <p className="text-[9px] text-[#6e6e73]">{row.detail}</p> : null}
            </li>
          ))}
        </ul>
        <div className="my-2 border-t border-dashed border-[#9a9a9e]" />
        <div className="space-y-0.5">
          <div className="flex justify-between">
            <span>SUBTOTAL</span>
            <span>{money(figures.subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span>TAX</span>
            <span>{money(figures.tax)}</span>
          </div>
          <div className="flex justify-between text-[12px] font-bold">
            <span>TOTAL</span>
            <span>${money(figures.total)}</span>
          </div>
        </div>
        <div className="mt-2 space-y-0.5 text-[#3a3a3c]">
          <div className="flex justify-between">
            <span>VISA ************{card}</span>
            <span>{money(figures.total)}</span>
          </div>
          <p>CHIP READ · APPROVED {approval}</p>
          <p>AID A0000000031010</p>
        </div>
        <div className="mt-3 flex h-8 items-end justify-center gap-px">
          {Array.from({ length: 44 }, (_, index) => (
            <span key={index} className="h-full bg-[#1d1d1f]" style={{ width: (hash(`${figures.folio}${index}`) % 3) + 1 }} />
          ))}
        </div>
        <p className="mt-1 text-center tracking-[0.2em]">{figures.folio.padStart(6, "0")}{approval}</p>
        <p className="mt-2 text-center font-bold">{store.footer}</p>
      </div>
    </div>
  );
}

const INCOME = /^(cobro|dep[oó]sito|anticipo|cliente)\b/i;

const FREIGHT: [string, string][] = [
  ["Linehaul freight · Dallas–Houston", ""],
  ["Fuel surcharge", ""],
  ["Detention / layover", ""],
];

function InvoicePaper({
  merchant,
  billTo = "Quick Pick Logistics LLC",
  day,
  figures,
  random,
  services = false,
}: {
  merchant: string;
  billTo?: string;
  day: string;
  figures: Figures;
  random: () => number;
  services?: boolean;
}) {
  const store = services
    ? { ...genericStore(merchant), items: FREIGHT, address: ["2400 W Airport Fwy", "Irving TX 75062"] }
    : STORES.find((entry) => entry.match.test(merchant))?.store ?? genericStore(merchant);
  const parts = split(figures.subtotal, Math.min(store.items.length, 3), random);
  return (
    <div className="w-[280px] rounded-sm bg-[#fdfdfb] px-5 py-5 text-[10px] leading-snug text-[#1d1d1f] shadow-[0_6px_18px_rgba(0,0,0,0.14)]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-bold">{merchant}</p>
          {store.address.slice(-2).map((line) => (
            <p key={line} className="text-[#6e6e73]">{line}</p>
          ))}
        </div>
        <div className="text-right">
          <p className="text-[15px] font-light tracking-[0.18em] text-[#24577d]">INVOICE</p>
          <p className="text-[#6e6e73]">No. {figures.folio}</p>
          <p className="text-[#6e6e73]">{calendarDay(day)}</p>
        </div>
      </div>
      <div className="mt-3 rounded-sm bg-[#f2f2f0] px-2.5 py-1.5">
        <p className="text-[8px] font-semibold tracking-wider text-[#6e6e73]">BILL TO</p>
        <p>{billTo}</p>
      </div>
      <table className="mt-3 w-full">
        <thead>
          <tr className="border-b border-[#d2d2d7] text-left text-[8px] tracking-wider text-[#6e6e73]">
            <th className="pb-1 font-semibold">DESCRIPTION</th>
            <th className="pb-1 text-right font-semibold">AMOUNT</th>
          </tr>
        </thead>
        <tbody>
          {parts.map((cents, index) => (
            <tr key={index} className="border-b border-[#ececef]">
              <td className="py-1">{store.items[index]?.[0] ?? "Services"}</td>
              <td className="py-1 text-right tabular-nums">{money(cents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-2 ml-auto w-36 space-y-0.5 tabular-nums">
        <div className="flex justify-between"><span className="text-[#6e6e73]">Subtotal</span><span>{money(figures.subtotal)}</span></div>
        <div className="flex justify-between"><span className="text-[#6e6e73]">Sales tax</span><span>{money(figures.tax)}</span></div>
        <div className="flex justify-between border-t border-[#1d1d1f] pt-0.5 text-[11px] font-bold"><span>Total due</span><span>${money(figures.total)}</span></div>
      </div>
      <p className="mt-3 text-[8px] text-[#6e6e73]">Terms: Net 30 · Thank you for your business.</p>
    </div>
  );
}
