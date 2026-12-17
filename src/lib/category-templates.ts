export type TemplateNode = { name: string; children?: TemplateNode[] };

export type CategoryTemplate = {
  id: string;
  name: string;
  description: string;
  categories: TemplateNode[];
};

function list(names: string[]): TemplateNode[] {
  return names.map((name) => ({ name }));
}

const ADMIN: TemplateNode = {
  name: "Administración",
  children: [
    { name: "Nómina", children: list(["Sueldos", "Cuotas patronales", "Prestaciones"]) },
    { name: "Renta de oficina" },
    { name: "Honorarios profesionales", children: list(["Contabilidad", "Legal"]) },
    { name: "Software y suscripciones" },
    { name: "Seguros" },
    { name: "Comisiones bancarias" },
  ],
};

export const CATEGORY_TEMPLATES: CategoryTemplate[] = [
  {
    id: "construccion",
    name: "Construcción y contratistas",
    description: "Obra, materiales, subcontratos y maquinaria.",
    categories: [
      { name: "Ingresos", children: list(["Contratos de obra", "Estimaciones", "Anticipos de clientes", "Remodelaciones"]) },
      {
        name: "Costo de obra",
        children: [
          { name: "Materiales", children: list(["Concreto y cemento", "Acero y varilla", "Madera", "Eléctrico", "Plomería"]) },
          { name: "Subcontratistas" },
          { name: "Mano de obra directa" },
          { name: "Permisos y licencias" },
        ],
      },
      { name: "Maquinaria y equipo", children: list(["Renta de equipo", "Mantenimiento de maquinaria", "Herramienta menor"]) },
      { name: "Vehículos", children: list(["Combustible", "Mantenimiento", "Seguro vehicular"]) },
      ADMIN,
    ],
  },
  {
    id: "transporte",
    name: "Transporte y logística",
    description: "Fletes, combustible, casetas y flota.",
    categories: [
      { name: "Ingresos", children: list(["Fletes", "Última milla", "Almacenaje", "Maniobras"]) },
      {
        name: "Operación de flota",
        children: [
          { name: "Combustible", children: list(["Diésel", "Gasolina", "DEF / AdBlue"]) },
          { name: "Peajes y casetas" },
          { name: "Mantenimiento de unidades", children: list(["Llantas", "Refacciones", "Servicio preventivo"]) },
          { name: "Hospedaje y viáticos" },
        ],
      },
      { name: "Personal operativo", children: list(["Operadores", "Ayudantes", "Bonos por viaje"]) },
      { name: "Cumplimiento", children: list(["Permisos", "Seguros de carga", "Verificaciones"]) },
      ADMIN,
    ],
  },
  {
    id: "restaurantes",
    name: "Restaurantes y alimentos",
    description: "Insumos, cocina, sala y plataformas.",
    categories: [
      { name: "Ingresos", children: list(["Ventas en sala", "Para llevar", "Plataformas de entrega", "Eventos y banquetes"]) },
      {
        name: "Costo de alimentos",
        children: [
          { name: "Insumos", children: list(["Carnes", "Frutas y verduras", "Abarrotes", "Lácteos"]) },
          { name: "Bebidas", children: list(["Con alcohol", "Sin alcohol"]) },
          { name: "Desechables y empaques" },
        ],
      },
      { name: "Personal", children: list(["Cocina", "Meseros", "Propinas repartidas"]) },
      { name: "Local", children: list(["Renta", "Gas", "Luz y agua", "Limpieza y control de plagas"]) },
      { name: "Comisiones de plataformas", children: list(["Uber Eats", "DoorDash", "Terminal bancaria"]) },
      ADMIN,
    ],
  },
  {
    id: "comercio",
    name: "Comercio y tiendas",
    description: "Mercancía, punto de venta y envíos.",
    categories: [
      { name: "Ingresos", children: list(["Ventas en tienda", "Ventas en línea", "Mayoreo"]) },
      { name: "Costo de mercancía", children: list(["Compras a proveedores", "Fletes de compra", "Mermas"]) },
      { name: "Ventas en línea", children: list(["Comisiones de marketplace", "Envíos a clientes", "Devoluciones"]) },
      { name: "Marketing", children: list(["Publicidad digital", "Material impreso", "Promociones"]) },
      { name: "Local", children: list(["Renta", "Luz", "Mantenimiento", "Seguridad"]) },
      ADMIN,
    ],
  },
  {
    id: "servicios",
    name: "Servicios profesionales",
    description: "Consultoría, agencias y despachos.",
    categories: [
      { name: "Ingresos", children: list(["Honorarios", "Proyectos", "Igualas mensuales", "Reembolso de gastos"]) },
      { name: "Costo del servicio", children: list(["Subcontratación", "Freelancers", "Herramientas del proyecto"]) },
      { name: "Desarrollo profesional", children: list(["Cursos", "Certificaciones", "Membresías"]) },
      { name: "Viajes con clientes", children: list(["Vuelos", "Hospedaje", "Comidas de negocio"]) },
      { name: "Marketing", children: list(["Sitio web", "Publicidad", "Eventos"]) },
      ADMIN,
    ],
  },
  {
    id: "salud",
    name: "Salud",
    description: "Consultorios, clínicas y laboratorios.",
    categories: [
      { name: "Ingresos", children: list(["Consultas", "Procedimientos", "Aseguradoras", "Laboratorio"]) },
      { name: "Insumos médicos", children: list(["Material de curación", "Medicamentos", "Instrumental"]) },
      { name: "Equipo médico", children: list(["Arrendamiento", "Mantenimiento", "Calibración"]) },
      { name: "Personal clínico", children: list(["Médicos", "Enfermería", "Recepción"]) },
      { name: "Cumplimiento", children: list(["Licencias sanitarias", "Residuos biológicos", "Seguro de responsabilidad"]) },
      ADMIN,
    ],
  },
  {
    id: "bienes-raices",
    name: "Bienes raíces y rentas",
    description: "Propiedades, inquilinos y mantenimiento.",
    categories: [
      { name: "Ingresos", children: list(["Rentas", "Depósitos", "Comisiones por venta", "Cargos por mora"]) },
      {
        name: "Propiedades",
        children: [
          { name: "Mantenimiento", children: list(["Plomería", "Electricidad", "Pintura", "Jardinería"]) },
          { name: "Impuesto predial" },
          { name: "Seguros de inmueble" },
          { name: "Cuotas de condominio" },
        ],
      },
      { name: "Financiamiento", children: list(["Intereses hipotecarios", "Comisiones de crédito"]) },
      { name: "Servicios", children: list(["Agua", "Luz", "Gas", "Internet"]) },
      ADMIN,
    ],
  },
  {
    id: "manufactura",
    name: "Manufactura",
    description: "Materia prima, producción y planta.",
    categories: [
      { name: "Ingresos", children: list(["Venta de producto", "Maquila", "Exportaciones"]) },
      { name: "Materia prima", children: list(["Materiales directos", "Empaque", "Fletes de compra"]) },
      {
        name: "Producción",
        children: [
          { name: "Mano de obra directa" },
          { name: "Mantenimiento de planta", children: list(["Preventivo", "Correctivo", "Refacciones"]) },
          { name: "Energía industrial" },
          { name: "Control de calidad" },
        ],
      },
      { name: "Logística", children: list(["Almacén", "Fletes de venta", "Aduanas"]) },
      ADMIN,
    ],
  },
];

export function templateById(id: string) {
  return CATEGORY_TEMPLATES.find((template) => template.id === id) ?? null;
}

function key(name: string) {
  return name.trim().toLocaleLowerCase("es");
}

type Existing = { name: string; children?: Existing[] };

/** Counts the nodes a template would add on top of an existing tree, matching by name at each level. */
export function missingCount(existing: Existing[], nodes: TemplateNode[]): number {
  let count = 0;
  for (const node of nodes) {
    const match = existing.find((item) => key(item.name) === key(node.name));
    if (!match) count += 1 + countAll(node.children ?? []);
    else count += missingCount(match.children ?? [], node.children ?? []);
  }
  return count;
}

function countAll(nodes: TemplateNode[]): number {
  return nodes.reduce((sum, node) => sum + 1 + countAll(node.children ?? []), 0);
}

export function sameName(a: string, b: string) {
  return key(a) === key(b);
}
