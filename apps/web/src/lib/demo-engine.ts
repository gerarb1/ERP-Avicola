import {
  edadSemanas,
  referenciaHyLine,
  fechaBolivia,
  semanaAnteriorCompleta,
  centavos,
} from "@erp-avicola/shared";

export type DemoRole =
  | "administrador"
  | "encargado_galpon"
  | "encargado_almacen";

type Row = Record<string, any>;

interface DemoState {
  anchorDate: string;
  usuarios: Row[];
  galpones: Row[];
  lotes: Row[];
  produccion: Row[];
  mortalidad: Row[];
  sucesos: Row[];
  stock: Row[];
  movimientosInventario: Row[];
  insumos: Row[];
  movimientosInsumos: Row[];
  clientes: Row[];
  notas: Row[];
  detalles: Row[];
  pagos: Row[];
  movimientosCaja: Row[];
  arqueos: Row[];
  notificacionesLeidas: string[];
  nextNumeroNota: number;
}

const STORAGE_KEY = "agro-insight-demo-state-v1";

export const DEMO_USERS: Record<
  DemoRole,
  { id: string; nombre: string; email: string; rol: DemoRole }
> = {
  administrador: {
    id: "demo-user-admin",
    nombre: "Gerardo Burgos (Demo)",
    email: "admin@altalaestancia.com",
    rol: "administrador",
  },
  encargado_galpon: {
    id: "demo-user-galpon",
    nombre: "Carlos Mamani (Demo)",
    email: "galpon@altalaestancia.com",
    rol: "encargado_galpon",
  },
  encargado_almacen: {
    id: "demo-user-almacen",
    nombre: "Lucía Quispe (Demo)",
    email: "almacen@altalaestancia.com",
    rol: "encargado_almacen",
  },
};

function shiftDays(isoDate: string, delta: number): string {
  const d = new Date(isoDate + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

function daysBetween(startIso: string, endIso: string): string[] {
  const out: string[] = [];
  let cur = startIso;
  while (cur <= endIso) {
    out.push(cur);
    cur = shiftDays(cur, 1);
  }
  return out;
}

function uid(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function createInitialDemoState(): DemoState {
  const hoy = fechaBolivia();
  const ultima = semanaAnteriorCompleta(hoy); // Semana 2 (Lun..Dom)
  const previa = semanaAnteriorCompleta(ultima.desde); // Semana 1 (Lun..Dom)

  // Días desde inicio de Semana 1 hasta ayer (mínimo 14 días completos; hoy queda abierto para probar registro)
  const ayer = shiftDays(hoy, -1);
  const fechasOperacion = daysBetween(previa.desde, ayer >= ultima.hasta ? ayer : ultima.hasta);

  // Nacimiento hace 39 semanas al inicio de Semana 1 -> ~40-41 semanas hoy (Hy-Line Brown en plena postura comercial)
  const fechaNacimiento = shiftDays(previa.desde, -39 * 7);
  const fechaLlegada = shiftDays(fechaNacimiento, 1);
  const fechaIngreso = shiftDays(previa.desde, -14);
  const diaApertura = shiftDays(previa.desde, -1);

  const adminId = DEMO_USERS.administrador.id;
  const galponUserId = DEMO_USERS.encargado_galpon.id;
  const almacenUserId = DEMO_USERS.encargado_almacen.id;

  const g1Id = "11111111-1111-4111-8111-111111111101";
  const g2Id = "11111111-1111-4111-8111-111111111102";
  const lote2Id = "22222222-2222-4222-8222-222222222202";

  const galpones = [
    { id: g1Id, nombre: "Galpón 1", capacidad: 1500, activo: false },
    { id: g2Id, nombre: "Galpón 2", capacidad: 2500, activo: true },
  ];

  // Bajas distribuidas en las 2 semanas (5 bajas totales = 0.20% mortalidad, muy realista en postura Hy-Line)
  const bajasConfig = [
    { idx: 1, cantidad: 1, causa: "Prolapso / causa natural" },
    { idx: 4, cantidad: 1, causa: "Asfixia mecánica en nidal" },
    { idx: 6, cantidad: 1, causa: "Muerte súbita por golpe de calor" },
    { idx: 9, cantidad: 1, causa: "Descarte sanitario por debilidad" },
    { idx: 12, cantidad: 1, causa: "Causa natural / hallazgo matutino" },
  ];

  const mortalidad: Row[] = bajasConfig
    .filter((b) => b.idx < fechasOperacion.length)
    .map((b, i) => ({
      id: `33333333-3333-4333-8333-33333333330${i + 1}`,
      loteId: lote2Id,
      fecha: fechasOperacion[b.idx],
      cantidad: b.cantidad,
      causa: b.causa,
      registradoPor: galponUserId,
      createdAt: fechasOperacion[b.idx] + "T11:30:00.000Z",
    }));

  const totalBajas = mortalidad.reduce((a, m) => a + m.cantidad, 0);
  const avesIniciales = 2500;
  const avesActuales = avesIniciales - totalBajas;

  const lotes: Row[] = [
    {
      id: lote2Id,
      galponId: g2Id,
      codigo: "LOTE-2026-G2",
      raza: "Hy-Line Brown",
      avesIniciales,
      avesActuales,
      fechaIngreso,
      edadSemanasIngreso: edadSemanas(fechaNacimiento, 0, fechaIngreso),
      edadConfirmada: true,
      racionG: 114,
      fechaNacimiento,
      fechaLlegada,
      activo: true,
      createdAt: fechaIngreso + "T12:00:00.000Z",
    },
  ];

  // Patrón realista de 14+ días:
  // Semana 1: leve baja por calor a mitad de semana (~92.3%), luego respuesta positiva a vitaminas + calibración de bebederos
  // Semana 2: repunte sostenido (~94.1%, +1.8 pts vs semana 1) dentro del rango Hy-Line Brown (91.8–97.1%)
  const patronDiario = [
    // Semana 1
    { sanos: 2292, rotos: 14, kg: 282.5, agua: 472, obs: "Inicio de semana con consumo estable" },
    { sanos: 2288, rotos: 13, kg: 282.0, agua: 478, obs: "Temperatura 27°C al mediodía, ventilación abierta" },
    { sanos: 2282, rotos: 15, kg: 281.0, agua: 486, obs: "Inicio Complejo B + electrolitos en agua por 3 días" },
    { sanos: 2295, rotos: 12, kg: 283.5, agua: 484, obs: "Buena respuesta al suplemento vitamínico" },
    { sanos: 2298, rotos: 11, kg: 284.0, agua: 479, obs: "Cáscara uniforme, baja rotura en recolección" },
    { sanos: 2304, rotos: 12, kg: 284.5, agua: 482, obs: "Calibración de presión en bebederos niple" },
    { sanos: 2310, rotos: 10, kg: 285.0, agua: 485, obs: "Cierre de semana 1 con tendencia alcista" },
    // Semana 2 (repunte sostenido)
    { sanos: 2326, rotos: 11, kg: 285.5, agua: 490, obs: "Incremento sostenido en postura ave-día" },
    { sanos: 2338, rotos: 9, kg: 286.0, agua: 494, obs: "Alta uniformidad en tamaño Grande y Extra Grande" },
    { sanos: 2334, rotos: 10, kg: 286.5, agua: 492, obs: "Censo verificado tras baja matutina" },
    { sanos: 2345, rotos: 8, kg: 287.0, agua: 496, obs: "Pico productivo de la quincena tras manejo de agua" },
    { sanos: 2340, rotos: 11, kg: 286.0, agua: 491, obs: "Refuerzo vacunal en agua sin caída de consumo" },
    { sanos: 2332, rotos: 9, kg: 285.0, agua: 488, obs: "Lote tranquilo, buena calidad de cáscara" },
    { sanos: 2342, rotos: 10, kg: 286.5, agua: 495, obs: "Cierre de semana 2 con +1.8 pts sobre semana previa" },
    // Días adicionales si hoy > lunes (semana en curso)
    { sanos: 2336, rotos: 9, kg: 286.0, agua: 490, obs: "Inicio de nueva semana dentro de meta Hy-Line" },
    { sanos: 2344, rotos: 10, kg: 286.5, agua: 493, obs: "Consumo y postura regulares" },
    { sanos: 2339, rotos: 8, kg: 285.5, agua: 489, obs: "Excelente integridad de cáscara" },
    { sanos: 2341, rotos: 9, kg: 286.0, agua: 492, obs: "Recolección matutina y vespertina normal" },
    { sanos: 2335, rotos: 10, kg: 285.5, agua: 490, obs: "Ventilación y humedad controladas" },
    { sanos: 2340, rotos: 9, kg: 286.0, agua: 491, obs: "Lote estable en rango esperado" },
  ];

  const insumoAlimentoId = "44444444-4444-4444-8444-444444444401";
  const insumoVitId = "44444444-4444-4444-8444-444444444402";
  const insumoVacId = "44444444-4444-4444-8444-444444444403";
  const insumoMaplesId = "44444444-4444-4444-8444-444444444404";

  const produccion: Row[] = [];
  const movimientosInsumos: Row[] = [];

  // Entradas iniciales de insumos
  movimientosInsumos.push(
    {
      id: "55555555-5555-4555-8555-555555555501",
      insumoId: insumoAlimentoId,
      loteId: lote2Id,
      fecha: diaApertura,
      tipo: "ENTRADA",
      cantidad: "4400.000",
      costoTotal: "9200.00",
      motivo: "Compra inicial 100 bolsas (44 kg) — Molino El Trigal",
      vencimiento: shiftDays(hoy, 75),
      registradoPor: almacenUserId,
      createdAt: diaApertura + "T13:00:00.000Z",
    },
    {
      id: "55555555-5555-4555-8555-555555555502",
      insumoId: insumoVitId,
      loteId: lote2Id,
      fecha: diaApertura,
      tipo: "ENTRADA",
      cantidad: "10.000",
      costoTotal: "350.00",
      motivo: "Stock quincenal Complejo B + Electrolitos",
      vencimiento: shiftDays(hoy, 180),
      registradoPor: almacenUserId,
      createdAt: diaApertura + "T13:15:00.000Z",
    },
    {
      id: "55555555-5555-4555-8555-555555555503",
      insumoId: insumoVacId,
      loteId: lote2Id,
      fecha: diaApertura,
      tipo: "ENTRADA",
      cantidad: "5000.000",
      costoTotal: "420.00",
      motivo: "Compra frascos Cepa LaSota — Veterinaria AgroSur",
      vencimiento: shiftDays(hoy, 120),
      registradoPor: almacenUserId,
      createdAt: diaApertura + "T13:30:00.000Z",
    },
    {
      id: "55555555-5555-4555-8555-555555555504",
      insumoId: insumoMaplesId,
      loteId: null,
      fecha: diaApertura,
      tipo: "ENTRADA",
      cantidad: "1500.000",
      costoTotal: "900.00",
      motivo: "Compra 15 paquetes de maples de cartón",
      vencimiento: null,
      registradoPor: almacenUserId,
      createdAt: diaApertura + "T14:00:00.000Z",
    },
  );

  // Compra adicional de alimento en Semana 2 para mantener ~5.3 días de cobertura
  const fechaCompraExtraAlimento = fechasOperacion[Math.min(8, fechasOperacion.length - 1)];
  movimientosInsumos.push({
    id: "55555555-5555-4555-8555-555555555505",
    insumoId: insumoAlimentoId,
    loteId: lote2Id,
    fecha: fechaCompraExtraAlimento,
    tipo: "ENTRADA",
    cantidad: "1100.000",
    costoTotal: "2300.00",
    motivo: "Reposición 25 bolsas Alimento Postura Fase 2",
    vencimiento: shiftDays(hoy, 90),
    registradoPor: almacenUserId,
    createdAt: fechaCompraExtraAlimento + "T15:00:00.000Z",
  });

  let totalAlimentoConsumido = 0;

  fechasOperacion.forEach((f, idx) => {
    const p = patronDiario[idx % patronDiario.length];
    const bajasPosteriores = mortalidad
      .filter((m) => m.fecha > f)
      .reduce((a, m) => a + m.cantidad, 0);
    const vivas = avesActuales + bajasPosteriores;
    const total = p.sanos + p.rotos;
    const edad = edadSemanas(fechaIngreso, lotes[0].edadSemanasIngreso, f, fechaNacimiento);
    const ref = referenciaHyLine(edad);
    const racion = 114;
    const kgPlan = (vivas * racion) / 1000;
    const aguaPlan = ref ? (vivas * (ref.aguaMin + ref.aguaMax)) / 2000 : null;
    const prodId = `66666666-6666-4666-8666-66666666${String(idx + 1).padStart(4, "0")}`;

    totalAlimentoConsumido += p.kg;

    produccion.push({
      id: prodId,
      loteId: lote2Id,
      fecha: f,
      maplesRecolectados: Math.floor(p.sanos / 30),
      huevosSueltos: p.sanos % 30,
      totalHuevos: total,
      huevosRotos: p.rotos,
      kgAlimento: p.kg.toFixed(2),
      kgPlanificado: kgPlan.toFixed(2),
      aguaPlanificadaL: aguaPlan !== null ? aguaPlan.toFixed(2) : null,
      aguaL: p.agua.toFixed(2),
      avesVivas: vivas,
      tipoAlimento: "Alimento Postura Fase 2",
      observaciones: p.obs,
      pctPostura: ((total / vivas) * 100).toFixed(2),
      fcr: (p.kg / (total / 30)).toFixed(4),
      registradoPor: galponUserId,
      createdAt: f + "T17:00:00.000Z",
    });

    movimientosInsumos.push({
      id: `55555555-5555-4555-8555-55555566${String(idx + 1).padStart(4, "0")}`,
      insumoId: insumoAlimentoId,
      loteId: lote2Id,
      fecha: f,
      tipo: "SALIDA",
      cantidad: p.kg.toFixed(3),
      costoTotal: "0.00",
      motivo: "Consumo diario galpón LOTE-2026-G2",
      vencimiento: null,
      registradoPor: galponUserId,
      createdAt: f + "T17:10:00.000Z",
    });
  });

  // Salidas de vitamina, vacuna y maples vacíos
  const fVit = fechasOperacion[2];
  const fVac = fechasOperacion[Math.min(11, fechasOperacion.length - 1)];
  movimientosInsumos.push(
    {
      id: "55555555-5555-4555-8555-555555555591",
      insumoId: insumoVitId,
      loteId: lote2Id,
      fecha: fVit,
      tipo: "SALIDA",
      cantidad: "2.000",
      costoTotal: "0.00",
      motivo: "Aplicación en agua de bebida (3 días) — Galpón 2",
      vencimiento: null,
      registradoPor: galponUserId,
      createdAt: fVit + "T12:00:00.000Z",
    },
    {
      id: "55555555-5555-4555-8555-555555555592",
      insumoId: insumoVacId,
      loteId: lote2Id,
      fecha: fVac,
      tipo: "SALIDA",
      cantidad: "2500.000",
      costoTotal: "0.00",
      motivo: "Aplicación refuerzo New Castle lote G2",
      vencimiento: null,
      registradoPor: galponUserId,
      createdAt: fVac + "T12:00:00.000Z",
    },
    {
      id: "55555555-5555-4555-8555-555555555593",
      insumoId: insumoMaplesId,
      loteId: null,
      fecha: fechasOperacion[Math.min(10, fechasOperacion.length - 1)],
      tipo: "SALIDA",
      cantidad: "950.000",
      costoTotal: "0.00",
      motivo: "Uso en clasificación y despachos de la quincena",
      vencimiento: null,
      registradoPor: almacenUserId,
      createdAt: fechasOperacion[Math.min(10, fechasOperacion.length - 1)] + "T16:00:00.000Z",
    },
  );

  // Stock remanente exacto de alimento (~1,518 kg si son 14 días = ~5.2–5.5 días de cobertura -> dispara alerta útil < 7d!)
  const stockAlimento = Math.max(850, 5500 - totalAlimentoConsumido);
  const insumos: Row[] = [
    {
      id: insumoAlimentoId,
      nombre: "Alimento Postura Fase 2",
      tipo: "ALIMENTO",
      unidad: "kg",
      stock: stockAlimento.toFixed(3),
      kgBolsa: "44.000",
    },
    {
      id: insumoVitId,
      nombre: "Complejo B + Electrolitos",
      tipo: "VITAMINA",
      unidad: "kg",
      stock: "8.000",
      kgBolsa: "1.000",
    },
    {
      id: insumoVacId,
      nombre: "Vacuna Cepa LaSota (New Castle)",
      tipo: "VACUNA",
      unidad: "dosis",
      stock: "2500.000",
      kgBolsa: "1.000",
    },
    {
      id: insumoMaplesId,
      nombre: "Maples de cartón vacíos",
      tipo: "OTRO",
      unidad: "unidad",
      stock: "550.000",
      kgBolsa: "1.000",
    },
  ];

  // Sucesos / Bitácora del galpón (uno con seguimiento programado para hoy para mostrar alerta activa)
  const sucesos: Row[] = [
    {
      id: "77777777-7777-4777-8777-777777777701",
      loteId: lote2Id,
      fecha: fVit,
      tipo: "VITAMINA",
      descripcion: "Suministro en agua de bebida por 3 días para soporte de postura ante ola de calor",
      producto: "Complejo B + Electrolitos",
      dosis: "1 g/L de agua",
      proximaFecha: hoy,
      registradoPor: galponUserId,
      createdAt: fVit + "T12:10:00.000Z",
    },
    {
      id: "77777777-7777-4777-8777-777777777702",
      loteId: lote2Id,
      fecha: fechasOperacion[5],
      tipo: "OBSERVACION",
      descripcion: "Calibración de presión en líneas de bebederos niple y limpieza de tolvas",
      producto: null,
      dosis: null,
      proximaFecha: null,
      registradoPor: galponUserId,
      createdAt: fechasOperacion[5] + "T14:00:00.000Z",
    },
    {
      id: "77777777-7777-4777-8777-777777777703",
      loteId: lote2Id,
      fecha: fVac,
      tipo: "VACUNA",
      descripcion: "Refuerzo preventivo en agua de bebida según calendario sanitario",
      producto: "Cepa LaSota New Castle",
      dosis: "1 dosis/ave",
      proximaFecha: shiftDays(hoy, 28),
      registradoPor: galponUserId,
      createdAt: fVac + "T11:00:00.000Z",
    },
    {
      id: "77777777-7777-4777-8777-777777777704",
      loteId: lote2Id,
      fecha: fechasOperacion[Math.min(12, fechasOperacion.length - 1)],
      tipo: "ALIMENTO",
      descripcion: "Control de granulometría y nivel de reserva de Alimento Postura Fase 2",
      producto: "Alimento Postura Fase 2",
      dosis: "114 g/ave/día",
      proximaFecha: shiftDays(hoy, 4),
      registradoPor: galponUserId,
      createdAt: fechasOperacion[Math.min(12, fechasOperacion.length - 1)] + "T15:30:00.000Z",
    },
  ];

  // Stock por tallas + Clasificación diaria (dejamos ~780 huevos de la última recolección pendientes para demostrar el flujo en Almacén)
  const tallasList = ["P", "CH", "M", "G", "XG", "XXG"] as const;
  const stockIdMap: Record<string, string> = {};
  const stockUnidades: Record<string, number> = { P: 0, CH: 0, M: 0, G: 0, XG: 0, XXG: 0 };
  const stock: Row[] = tallasList.map((t, i) => {
    const sid = `88888888-8888-4888-8888-88888888880${i + 1}`;
    stockIdMap[t] = sid;
    return {
      id: sid,
      tallaId: t,
      maplesDisponibles: 0,
      huevosSueltos: 0,
      updatedAt: hoy + "T12:00:00.000Z",
    };
  });

  const movimientosInventario: Row[] = [];
  let movSeq = 1;

  produccion.forEach((p, idx) => {
    const sanosTotales = p.totalHuevos - p.huevosRotos;
    // En el último día dejamos 780 huevos (26 maples) pendientes de clasificar para que la vista de Almacén sea interactiva
    const isLast = idx === produccion.length - 1;
    const s = isLast ? Math.max(0, sanosTotales - 780) : sanosTotales;

    const pU = Math.round(s * 0.02);
    const chU = Math.round(s * 0.05);
    const mU = Math.round(s * 0.24);
    const gU = Math.round(s * 0.46);
    const xgU = Math.round(s * 0.18);
    const xxgU = s - (pU + chU + mU + gU + xgU);

    const desglose: [string, number][] = [
      ["P", pU],
      ["CH", chU],
      ["M", mU],
      ["G", gU],
      ["XG", xgU],
      ["XXG", xxgU],
    ];

    for (const [tallaId, u] of desglose) {
      if (u <= 0) continue;
      stockUnidades[tallaId] += u;
      movimientosInventario.push({
        id: `99999999-9999-4999-8999-${String(movSeq++).padStart(12, "0")}`,
        inventarioStockId: stockIdMap[tallaId],
        fecha: p.fecha,
        tipo: "ENTRADA",
        cantidadMaples: Math.floor(u / 30),
        cantidadSueltos: u % 30,
        motivo: "Clasificación diaria de recolección",
        referenciaId: p.id,
        referenciaTipo: "PRODUCCION",
        registradoPor: almacenUserId,
        createdAt: p.fecha + "T18:00:00.000Z",
      });
    }
  });

  // 2 mermas realistas en almacén
  const mermas = [
    { fecha: fechasOperacion[3], talla: "M", u: 8, motivo: "Rotura accidental en mesa de clasificación" },
    { fecha: fechasOperacion[Math.min(10, fechasOperacion.length - 1)], talla: "G", u: 6, motivo: "Merma por estiba en tarima" },
  ];
  for (const m of mermas) {
    stockUnidades[m.talla] -= m.u;
    movimientosInventario.push({
      id: `99999999-9999-4999-8999-${String(movSeq++).padStart(12, "0")}`,
      inventarioStockId: stockIdMap[m.talla],
      fecha: m.fecha,
      tipo: "MERMA",
      cantidadMaples: 0,
      cantidadSueltos: m.u,
      motivo: m.motivo,
      referenciaId: null,
      referenciaTipo: null,
      registradoPor: almacenUserId,
      createdAt: m.fecha + "T18:30:00.000Z",
    });
  }

  // Clientes
  const c1Id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01";
  const c2Id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa02";
  const c3Id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa03";
  const c4Id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa04";

  const clientes: Row[] = [
    {
      id: c1Id,
      nombre: "Distribuidora Doña Elena — Mercado Central",
      telefono: "77123456",
      direccion: "Calle Junín #45, Puesto 12",
      saldoPendiente: "0.00",
      activo: true,
    },
    {
      id: c2Id,
      nombre: "Supermercado El Valle — Sucursal 1",
      telefono: "78901234",
      direccion: "Av. Las Américas esq. 3er Anillo",
      saldoPendiente: "0.00",
      activo: true,
    },
    {
      id: c3Id,
      nombre: "Comercial Los Álamos — Mayorista",
      telefono: "76543210",
      direccion: "Terminal de Carga, Galpón 4",
      saldoPendiente: "0.00",
      activo: true,
    },
    {
      id: c4Id,
      nombre: "Panadería y Pastelería La Espiga",
      telefono: "75432109",
      direccion: "Av. Blanco Galindo Km 4",
      saldoPendiente: "0.00",
      activo: true,
    },
  ];

  // 6 Notas de Remisión realistas (mix de PAGADA, PARCIAL y PENDIENTE para mostrar cuentas por cobrar y permitir registrar abonos)
  const remisionesSeed = [
    {
      num: 1001,
      clienteId: c1Id,
      fecha: fechasOperacion[2],
      destino: "Mercado Central — Puesto 12",
      items: [
        { talla: "G", maples: 168, precio: 30 },
        { talla: "M", maples: 84, precio: 28 },
      ],
      pagos: [{ fecha: fechasOperacion[2], monto: 7392, nota: "Pago total al contado contra entrega" }],
    },
    {
      num: 1002,
      clienteId: c2Id,
      fecha: fechasOperacion[4],
      destino: "Sucursal Las Américas",
      items: [
        { talla: "G", maples: 132, precio: 30 },
        { talla: "XG", maples: 48, precio: 32 },
      ],
      pagos: [
        { fecha: fechasOperacion[4], monto: 3500, nota: "Anticipo en efectivo al descargar" },
        { fecha: fechasOperacion[9], monto: 1996, nota: "Cancelación de saldo pendiente remisión 1002" },
      ],
    },
    {
      num: 1003,
      clienteId: c4Id,
      fecha: fechasOperacion[5],
      destino: "Planta Panadería La Espiga",
      items: [
        { talla: "M", maples: 48, precio: 28 },
        { talla: "CH", maples: 24, precio: 25 },
        { talla: "P", maples: 12, precio: 22 },
      ],
      pagos: [{ fecha: fechasOperacion[5], monto: 2208, nota: "Pago contado en efectivo" }],
    },
    {
      num: 1004,
      clienteId: c3Id,
      fecha: fechasOperacion[8],
      destino: "Terminal de Carga Mayorista",
      items: [
        { talla: "G", maples: 108, precio: 30 },
        { talla: "XG", maples: 60, precio: 32 },
        { talla: "XXG", maples: 24, precio: 34 },
      ],
      pagos: [{ fecha: fechasOperacion[8], monto: 5976, nota: "Pago total contra entrega" }],
    },
    {
      num: 1005,
      clienteId: c1Id,
      fecha: fechasOperacion[10],
      destino: "Mercado Central — Puesto 12",
      items: [
        { talla: "G", maples: 96, precio: 30 },
        { talla: "M", maples: 60, precio: 28 },
      ],
      pagos: [{ fecha: fechasOperacion[10], monto: 2800, nota: "Anticipo parcial — saldo a 5 días" }],
    },
    {
      num: 1006,
      clienteId: c2Id,
      fecha: fechasOperacion[12],
      destino: "Sucursal Las Américas",
      items: [
        { talla: "G", maples: 60, precio: 30 },
        { talla: "XG", maples: 36, precio: 32 },
        { talla: "M", maples: 36, precio: 28 },
      ],
      pagos: [],
    },
  ];

  const notas: Row[] = [];
  const detalles: Row[] = [];
  const pagos: Row[] = [];
  const movimientosCaja: Row[] = [];
  let cajaSeq = 1;

  // Movimientos de apertura de caja (antes de Semana 1)
  movimientosCaja.push(
    {
      id: `cccccccc-cccc-4ccc-8ccc-${String(cajaSeq++).padStart(12, "0")}`,
      fecha: diaApertura,
      tipo: "INGRESO",
      monto: "6000.00",
      categoria: "VARIOS",
      descripcion: "Fondo de apertura de caja chica operativa",
      registradoPor: adminId,
      createdAt: diaApertura + "T09:00:00.000Z",
    },
    {
      id: `cccccccc-cccc-4ccc-8ccc-${String(cajaSeq++).padStart(12, "0")}`,
      fecha: diaApertura,
      tipo: "EGRESO",
      monto: "3200.00",
      categoria: "ALIMENTO",
      descripcion: "Anticipo compra 100 bolsas Alimento Postura Fase 2",
      registradoPor: almacenUserId,
      createdAt: diaApertura + "T13:05:00.000Z",
    },
  );

  remisionesSeed.forEach((r, idx) => {
    const notaId = `bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb0${idx + 1}`;
    const clienteObj = clientes.find((c) => c.id === r.clienteId)!;
    let total = 0;

    r.items.forEach((it, lineIdx) => {
      const sub = it.maples * it.precio;
      total += sub;
      detalles.push({
        id: `dddddddd-dddd-4ddd-8ddd-${String(idx * 10 + lineIdx + 1).padStart(12, "0")}`,
        notaId,
        tallaId: it.talla,
        cantidadMaples: it.maples,
        cantidadSueltos: 0,
        precioUnitarioMaple: it.precio.toFixed(2),
        subtotalLinea: sub.toFixed(2),
      });

      stockUnidades[it.talla] -= it.maples * 30;
      movimientosInventario.push({
        id: `99999999-9999-4999-8999-${String(movSeq++).padStart(12, "0")}`,
        inventarioStockId: stockIdMap[it.talla],
        fecha: r.fecha,
        tipo: "SALIDA",
        cantidadMaples: it.maples,
        cantidadSueltos: 0,
        motivo: `Despacho remisión ${r.num} a ${r.destino}`,
        referenciaId: notaId,
        referenciaTipo: "NOTA_REMISION",
        registradoPor: almacenUserId,
        createdAt: r.fecha + "T19:00:00.000Z",
      });
    });

    const totalPagado = r.pagos.reduce((a, p) => a + p.monto, 0);
    const saldo = Math.max(0, total - totalPagado);
    const estado =
      saldo === 0 ? "PAGADA" : totalPagado > 0 ? "PARCIAL" : "PENDIENTE";
    const tipoPago =
      r.pagos.length === 1 && r.pagos[0].fecha === r.fecha && saldo === 0
        ? "CONTADO"
        : "CREDITO";

    clienteObj.saldoPendiente = (
      Number(clienteObj.saldoPendiente) + saldo
    ).toFixed(2);

    notas.push({
      id: notaId,
      numeroNota: r.num,
      clienteId: r.clienteId,
      fecha: r.fecha,
      destino: r.destino,
      tipoPago,
      subtotal: total.toFixed(2),
      total: total.toFixed(2),
      estado,
      registradoPor: almacenUserId,
      createdAt: r.fecha + "T19:05:00.000Z",
    });

    r.pagos.forEach((p, pIdx) => {
      pagos.push({
        id: `eeeeeeee-eeee-4eee-8eee-${String(idx * 10 + pIdx + 1).padStart(12, "0")}`,
        notaId,
        clienteId: r.clienteId,
        monto: p.monto.toFixed(2),
        fecha: p.fecha,
        metodoPago: "EFECTIVO",
        notas: p.nota,
        registradoPor: almacenUserId,
        createdAt: p.fecha + "T19:15:00.000Z",
      });

      movimientosCaja.push({
        id: `cccccccc-cccc-4ccc-8ccc-${String(cajaSeq++).padStart(12, "0")}`,
        fecha: p.fecha,
        tipo: "INGRESO",
        monto: p.monto.toFixed(2),
        categoria: "VARIOS",
        descripcion: `Cobro remisión ${r.num} — ${clienteObj.nombre}`,
        registradoPor: almacenUserId,
        createdAt: p.fecha + "T19:16:00.000Z",
      });
    });
  });

  // Actualizar stock final por talla
  for (const st of stock) {
    const finalU = Math.max(0, stockUnidades[st.tallaId]);
    st.maplesDisponibles = Math.floor(finalU / 30);
    st.huevosSueltos = finalU % 30;
  }

  // Gastos operativos realistas en Caja Chica (Semana 1 y Semana 2)
  const gastosCaja = [
    { fecha: fechasOperacion[1], monto: 350, cat: "INSUMOS_VITAMINAS", desc: "Pago compra Complejo B + Electrolitos", user: galponUserId },
    { fecha: fechasOperacion[3], monto: 120, cat: "TRANSPORTE_FLETE", desc: "Flete reparto Mercado Central", user: almacenUserId },
    { fecha: fechasOperacion[5], monto: 450, cat: "MAPLES_VACIOS", desc: "Reposición maples de cartón para embalaje", user: almacenUserId },
    { fecha: fechasOperacion[6], monto: 95, cat: "VARIOS", desc: "Cinta industrial, marcadores y limpieza", user: galponUserId },
    { fecha: fechaCompraExtraAlimento, monto: 2300, cat: "ALIMENTO", desc: "Pago 25 bolsas Alimento Postura Fase 2", user: adminId },
    { fecha: fechasOperacion[10], monto: 420, cat: "VETERINARIA", desc: "Compra vacuna Cepa LaSota + visita técnica", user: galponUserId },
    { fecha: fechasOperacion[11], monto: 160, cat: "TRANSPORTE_FLETE", desc: "Flete entrega mayorista Terminal de Carga", user: almacenUserId },
    { fecha: fechasOperacion[13], monto: 185, cat: "VARIOS", desc: "Repuestos bebederos niple y focos LED galpón", user: galponUserId },
  ];

  for (const g of gastosCaja) {
    movimientosCaja.push({
      id: `cccccccc-cccc-4ccc-8ccc-${String(cajaSeq++).padStart(12, "0")}`,
      fecha: g.fecha,
      tipo: "EGRESO",
      monto: g.monto.toFixed(2),
      categoria: g.cat,
      descripcion: g.desc,
      registradoPor: g.user,
      createdAt: g.fecha + "T16:30:00.000Z",
    });
  }

  // Calcular arqueo semanal conciliado para Semana 1 (previa.desde..previa.hasta)
  // Dejamos Semana 2 abierta para poder demostrar conciliación semanal
  let aperturaS1 = 0;
  let ingS1 = 0;
  let egrS1 = 0;
  for (const m of movimientosCaja) {
    if (m.fecha > previa.hasta) continue;
    const v = centavos(m.monto);
    if (m.fecha < previa.desde) aperturaS1 += m.tipo === "INGRESO" ? v : -v;
    else if (m.tipo === "INGRESO") ingS1 += v;
    else egrS1 += v;
  }
  const esperadoS1 = aperturaS1 + ingS1 - egrS1;

  const arqueos: Row[] = [
    {
      id: "ffffffff-ffff-4fff-8fff-fffffffffff1",
      fechaInicio: previa.desde,
      fechaFin: previa.hasta,
      saldoAnterior: (aperturaS1 / 100).toFixed(2),
      totalIngresos: (ingS1 / 100).toFixed(2),
      totalEgresos: (egrS1 / 100).toFixed(2),
      saldoEsperado: (esperadoS1 / 100).toFixed(2),
      saldoReal: (esperadoS1 / 100).toFixed(2),
      diferencia: "0.00",
      conciliado: true,
      notas: "Arqueo semanal conciliado conforme sin diferencias.",
      registradoPor: adminId,
      createdAt: shiftDays(previa.hasta, 1) + "T10:00:00.000Z",
    },
  ];

  return {
    anchorDate: hoy,
    usuarios: Object.values(DEMO_USERS).map((u) => ({ ...u, activo: true })),
    galpones,
    lotes,
    produccion,
    mortalidad,
    sucesos,
    stock,
    movimientosInventario,
    insumos,
    movimientosInsumos,
    clientes,
    notas,
    detalles,
    pagos,
    movimientosCaja,
    arqueos,
    notificacionesLeidas: [],
    nextNumeroNota: 1007,
  };
}

function loadState(): DemoState {
  const hoy = fechaBolivia();
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoState;
      if (parsed && parsed.anchorDate === hoy && Array.isArray(parsed.produccion)) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  const fresh = createInitialDemoState();
  saveState(fresh);
  return fresh;
}

function saveState(state: DemoState) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function resetDemoState() {
  const fresh = createInitialDemoState();
  saveState(fresh);
  return fresh;
}

function computeAnalisis(state: DemoState) {
  const hoy = fechaBolivia();
  const ultima = semanaAnteriorCompleta(hoy);
  const anterior = semanaAnteriorCompleta(ultima.desde);

  const activos = state.lotes
    .filter((l) => l.activo)
    .map((l) => ({
      lote: l,
      galpon: state.galpones.find((g) => g.id === l.galponId)?.nombre ?? "Galpón",
    }))
    .filter((x) => state.galpones.find((g) => g.id === x.lote.galponId)?.activo);

  const produccionAsc = [...state.produccion].sort((a, b) =>
    a.fecha.localeCompare(b.fecha),
  );

  function resumen(id: string, desde: string, hasta: string) {
    const rows = produccionAsc.filter(
      (p) =>
        p.loteId === id &&
        p.fecha >= desde &&
        p.fecha <= hasta &&
        p.avesVivas !== null,
    );
    const aveDias = rows.reduce((a, p) => a + p.avesVivas, 0);
    const huevos = rows.reduce((a, p) => a + p.totalHuevos, 0);
    const kg = rows.reduce((a, p) => a + Number(p.kgAlimento ?? 0), 0);
    const agua = rows.reduce((a, p) => a + Number(p.aguaL ?? 0), 0);
    return {
      dias: rows.length,
      aveDias,
      huevos,
      kg,
      agua,
      postura: aveDias ? (huevos / aveDias) * 100 : null,
      alimento:
        aveDias && rows.every((p) => p.kgAlimento !== null)
          ? (kg * 1000) / aveDias
          : null,
      alimentoEstimado:
        aveDias && rows.every((p) => p.kgPlanificado !== null)
          ? (rows.reduce((a, p) => a + Number(p.kgPlanificado), 0) * 1000) /
            aveDias
          : null,
      aguaPorAve: rows.some((p) => p.aguaL === null)
        ? null
        : aveDias
          ? (agua * 1000) / aveDias
          : null,
    };
  }

  const lotesData: Row[] = activos.map(({ lote: l, galpon }): Row => {
    const edad = l.edadConfirmada
      ? edadSemanas(l.fechaIngreso, l.edadSemanasIngreso, hoy, l.fechaNacimiento)
      : null;
    const ref = edad !== null ? referenciaHyLine(edad) : null;
    const actual = resumen(l.id, ultima.desde, ultima.hasta);
    const previo = resumen(l.id, anterior.desde, anterior.hasta);
    const serie = produccionAsc
      .filter((p) => p.loteId === l.id)
      .map((p) => {
        const r = l.edadConfirmada
          ? referenciaHyLine(
              edadSemanas(
                l.fechaIngreso,
                l.edadSemanasIngreso,
                p.fecha,
                l.fechaNacimiento,
              ),
            )
          : null;
        return {
          fecha: p.fecha,
          postura: p.avesVivas ? (p.totalHuevos / p.avesVivas) * 100 : null,
          min: r?.posturaMin ?? null,
          max: r?.posturaMax ?? null,
          alimento:
            p.avesVivas && p.kgAlimento !== null
              ? (Number(p.kgAlimento) * 1000) / p.avesVivas
              : null,
          agua:
            p.avesVivas && p.aguaL !== null
              ? (Number(p.aguaL) * 1000) / p.avesVivas
              : null,
        };
      });
    return {
      ...l,
      galpon,
      edad,
      referencia: ref,
      actual,
      previo,
      serie,
      mortalidad: l.avesIniciales
        ? ((l.avesIniciales - l.avesActuales) / l.avesIniciales) * 100
        : 0,
      bajasSemana: state.mortalidad
        .filter(
          (b) =>
            b.loteId === l.id &&
            b.fecha >= ultima.desde &&
            b.fecha <= ultima.hasta,
        )
        .reduce((a, b) => a + b.cantidad, 0),
    };
  });

  const consumoMin = lotesData.reduce(
    (a, l) =>
      a + (l.referencia ? (l.avesActuales * l.referencia.alimentoMin) / 1000 : 0),
    0,
  );
  const consumoMax = lotesData.reduce(
    (a, l) =>
      a + (l.referencia ? (l.avesActuales * l.referencia.alimentoMax) / 1000 : 0),
    0,
  );
  const referenciasCompletas = lotesData.every(
    (l) => l.avesActuales === 0 || l.referencia !== null,
  );
  const alimentoKg = state.insumos
    .filter((i) => i.tipo === "ALIMENTO")
    .reduce((a, i) => a + Number(i.stock), 0);

  return {
    hoy,
    semana: ultima,
    semanaPrevia: anterior,
    lotes: lotesData,
    alimentoKg,
    consumoMin,
    consumoMax,
    coberturaMin:
      referenciasCompletas && consumoMax ? alimentoKg / consumoMax : null,
    coberturaMax:
      referenciasCompletas && consumoMin ? alimentoKg / consumoMin : null,
    fuente: "Hy-Line Brown · diciembre 2025 · pp. 4–6; nutrición pp. 13–18",
  };
}

function checkCajaAbierta(state: DemoState, fecha: string) {
  if (state.arqueos.some((a) => a.fechaFin >= fecha)) {
    throw new Error(
      "La caja de esa fecha ya tiene un arqueo. Registra una corrección en un período abierto",
    );
  }
}

export async function demoApiClient<T>(
  endpoint: string,
  options: RequestInit = {},
  currentUser: { userId: string; userRole: DemoRole; userName: string },
): Promise<T> {
  const method = (options.method ?? "GET").toUpperCase();
  const body = options.body ? JSON.parse(String(options.body)) : {};
  const state = loadState();
  const hoy = fechaBolivia();

  const wrap = (data: unknown) => ({ success: true, data }) as T;

  if (endpoint === "/auth/logout" && method === "POST") {
    return wrap({});
  }
  if (endpoint === "/auth/me" && method === "GET") {
    return wrap({
      id: currentUser.userId,
      nombre: currentUser.userName,
      rol: currentUser.userRole,
      cambiarPassword: false,
    });
  }
  if (endpoint === "/equipo" && method === "GET") {
    return wrap(
      state.usuarios.map((u) => ({ id: u.id, nombre: u.nombre, rol: u.rol })),
    );
  }

  if (endpoint === "/galpones" && method === "GET") {
    const rows = state.lotes
      .filter((l) => l.activo)
      .map((l) => {
        const g = state.galpones.find((x) => x.id === l.galponId);
        if (!g?.activo) return null;
        const edad = l.edadConfirmada
          ? edadSemanas(l.fechaIngreso, l.edadSemanasIngreso, hoy, l.fechaNacimiento)
          : null;
        return {
          ...l,
          galpon: g.nombre,
          edad,
          referencia: edad !== null ? referenciaHyLine(edad) : null,
        };
      })
      .filter(Boolean);
    return wrap(rows);
  }

  if (endpoint === "/produccion" && method === "GET") {
    return wrap(
      [...state.produccion].sort((a, b) => b.fecha.localeCompare(a.fecha)),
    );
  }

  if (endpoint === "/produccion" && method === "POST") {
    const l = state.lotes.find((x) => x.id === body.loteId && x.activo);
    if (!l) throw new Error("Lote activo no encontrado");
    if (body.fecha < l.fechaIngreso)
      throw new Error("La fecha es anterior al ingreso del lote");
    if (
      state.produccion.some(
        (p) => p.loteId === body.loteId && p.fecha === body.fecha,
      )
    )
      throw new Error("Ya existe una recolección para este lote y fecha");
    const bajasPost = state.mortalidad
      .filter((m) => m.loteId === l.id && m.fecha > body.fecha)
      .reduce((a, m) => a + m.cantidad, 0);
    const aves = l.avesActuales + bajasPost;
    const sanos = Number(body.huevosSanos ?? 0);
    const rotos = Number(body.huevosRotos ?? 0);
    const total = sanos + rotos;
    if (aves <= 0 || total > aves)
      throw new Error(
        "Revisa el censo: no puede haber más huevos diarios que aves vivas",
      );
    const ref = l.edadConfirmada
      ? referenciaHyLine(
          edadSemanas(
            l.fechaIngreso,
            l.edadSemanasIngreso,
            body.fecha,
            l.fechaNacimiento,
          ),
        )
      : null;
    const racion =
      l.racionG ?? (ref ? (ref.alimentoMin + ref.alimentoMax) / 2 : null);
    const rec = {
      id: uid("prod"),
      loteId: l.id,
      fecha: body.fecha,
      maplesRecolectados: Math.floor(sanos / 30),
      huevosSueltos: sanos % 30,
      totalHuevos: total,
      huevosRotos: rotos,
      kgAlimento:
        body.kgAlimento !== undefined ? Number(body.kgAlimento).toFixed(2) : null,
      kgPlanificado:
        racion !== null ? ((aves * racion) / 1000).toFixed(2) : null,
      aguaPlanificadaL: ref
        ? ((aves * (ref.aguaMin + ref.aguaMax)) / 2000).toFixed(2)
        : null,
      aguaL: body.aguaL !== undefined ? Number(body.aguaL).toFixed(2) : null,
      avesVivas: aves,
      tipoAlimento: body.tipoAlimento ?? null,
      observaciones: body.observaciones ?? "",
      pctPostura: ((total / aves) * 100).toFixed(2),
      fcr:
        total && body.kgAlimento !== undefined
          ? (Number(body.kgAlimento) / (total / 30)).toFixed(4)
          : null,
      registradoPor: currentUser.userId,
      createdAt: new Date().toISOString(),
    };
    state.produccion.push(rec);
    saveState(state);
    return wrap(rec);
  }

  if (endpoint === "/mortalidad" && method === "POST") {
    const l = state.lotes.find((x) => x.id === body.loteId && x.activo);
    if (!l) throw new Error("Lote activo no encontrado");
    const cant = Number(body.cantidad);
    if (cant > l.avesActuales)
      throw new Error("Las bajas exceden las aves vivas");
    for (const p of state.produccion) {
      if (p.loteId === l.id && p.fecha >= body.fecha && p.avesVivas !== null) {
        const vivas = p.avesVivas - cant;
        if (vivas < p.totalHuevos)
          throw new Error(
            "La baja contradice una recolección existente; revisa fecha y cantidad",
          );
        p.avesVivas = vivas;
        p.pctPostura = vivas ? ((p.totalHuevos / vivas) * 100).toFixed(2) : null;
      }
    }
    l.avesActuales -= cant;
    const baja = {
      id: uid("mort"),
      loteId: l.id,
      fecha: body.fecha,
      cantidad: cant,
      causa: body.causa,
      registradoPor: currentUser.userId,
      createdAt: new Date().toISOString(),
    };
    state.mortalidad.push(baja);
    saveState(state);
    return wrap(baja);
  }

  if (endpoint === "/sucesos" && method === "GET") {
    const combined: Row[] = [
      ...state.sucesos,
      ...state.mortalidad.map(
        (b): Row => ({
          ...b,
          tipo: "BAJA",
          descripcion: `${b.cantidad} bajas. ${b.causa}`,
        }),
      ),
    ].sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
    return wrap(combined);
  }

  if (endpoint === "/sucesos" && method === "POST") {
    if (body.proximaFecha && body.proximaFecha < body.fecha)
      throw new Error("La próxima fecha debe ser posterior al suceso");
    const s = {
      id: uid("suc"),
      loteId: body.loteId,
      fecha: body.fecha,
      tipo: body.tipo,
      descripcion: body.descripcion,
      producto: body.producto || null,
      dosis: body.dosis || null,
      proximaFecha: body.proximaFecha || null,
      registradoPor: currentUser.userId,
      createdAt: new Date().toISOString(),
    };
    state.sucesos.push(s);
    saveState(state);
    return wrap(s);
  }

  if (endpoint === "/inventario" && method === "GET") {
    const movsDesc = [...state.movimientosInventario].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    );
    const prodDesc = [...state.produccion].sort((a, b) =>
      b.fecha.localeCompare(a.fecha),
    );
    return wrap({
      stock: state.stock,
      movimientos: movsDesc,
      pendientes: prodDesc
        .map((p) => ({
          ...p,
          pendientes:
            p.totalHuevos -
            p.huevosRotos -
            state.movimientosInventario
              .filter((m) => m.referenciaId === p.id && m.tipo === "ENTRADA")
              .reduce(
                (a, m) => a + m.cantidadMaples * 30 + m.cantidadSueltos,
                0,
              ),
        }))
        .filter((p) => p.pendientes > 0),
    });
  }

  if (endpoint === "/inventario/clasificar" && method === "POST") {
    const p = state.produccion.find((x) => x.id === body.produccionId);
    if (!p || body.fecha < p.fecha)
      throw new Error("Recolección o fecha inválida");
    const unidades =
      body.unidades ??
      Number(body.cajas || 0) * 360 +
        Number(body.maples || 0) * 30 +
        Number(body.sueltos || 0);
    if (unidades <= 0)
      throw new Error("Indica al menos una caja, maple o huevo");
    const yaClasificados = state.movimientosInventario
      .filter((m) => m.referenciaId === p.id && m.tipo === "ENTRADA")
      .reduce((a, m) => a + m.cantidadMaples * 30 + m.cantidadSueltos, 0);
    const disponible = p.totalHuevos - p.huevosRotos - yaClasificados;
    if (unidades > disponible)
      throw new Error("La clasificación excede los huevos sanos pendientes");
    const st = state.stock.find((s) => s.tallaId === body.tallaId);
    if (!st) throw new Error("Talla sin stock inicializado");
    const finalU = st.maplesDisponibles * 30 + st.huevosSueltos + unidades;
    st.maplesDisponibles = Math.floor(finalU / 30);
    st.huevosSueltos = finalU % 30;
    state.movimientosInventario.push({
      id: uid("mov"),
      inventarioStockId: st.id,
      fecha: body.fecha,
      tipo: "ENTRADA",
      cantidadMaples: Math.floor(unidades / 30),
      cantidadSueltos: unidades % 30,
      motivo: "Clasificación de recolección",
      referenciaId: p.id,
      referenciaTipo: "PRODUCCION",
      registradoPor: currentUser.userId,
      createdAt: new Date().toISOString(),
    });
    saveState(state);
    return wrap({ clasificados: unidades });
  }

  if (endpoint === "/inventario/merma" && method === "POST") {
    const st = state.stock.find((s) => s.tallaId === body.tallaId);
    if (!st) throw new Error("Talla sin stock inicializado");
    const u = Number(body.unidades);
    const finalU = st.maplesDisponibles * 30 + st.huevosSueltos - u;
    if (finalU < 0) throw new Error(`Stock insuficiente para talla ${body.tallaId}`);
    st.maplesDisponibles = Math.floor(finalU / 30);
    st.huevosSueltos = finalU % 30;
    state.movimientosInventario.push({
      id: uid("merma"),
      inventarioStockId: st.id,
      fecha: body.fecha,
      tipo: "MERMA",
      cantidadMaples: Math.floor(u / 30),
      cantidadSueltos: u % 30,
      motivo: body.motivo,
      referenciaId: null,
      referenciaTipo: null,
      registradoPor: currentUser.userId,
      createdAt: new Date().toISOString(),
    });
    saveState(state);
    return wrap({ merma: u });
  }

  if (endpoint === "/insumos" && method === "GET") {
    return wrap({
      insumos: [...state.insumos].sort((a, b) => a.nombre.localeCompare(b.nombre)),
      movimientos: [...state.movimientosInsumos].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt),
      ),
    });
  }

  if (endpoint === "/insumos" && method === "POST") {
    if (state.insumos.some((i) => i.nombre === body.nombre))
      throw new Error("Ya existe un insumo con ese nombre");
    const item = {
      id: uid("ins"),
      nombre: body.nombre,
      tipo: body.tipo,
      unidad: body.unidad,
      stock: "0.000",
      kgBolsa: String(body.kgBolsa ?? 44),
    };
    state.insumos.push(item);
    saveState(state);
    return wrap(item);
  }

  if (endpoint === "/insumos/movimientos" && method === "POST") {
    const ins = state.insumos.find((i) => i.id === body.insumoId);
    if (!ins) throw new Error("Insumo inválido");
    const cant = Number(body.cantidad);
    const final = Number(ins.stock) + (body.tipo === "ENTRADA" ? cant : -cant);
    if (final < -0.00001) throw new Error(`Stock insuficiente de ${ins.nombre}`);
    if (body.pagarCaja && Number(body.costoTotal) > 0) {
      checkCajaAbierta(state, body.fecha);
      state.movimientosCaja.push({
        id: uid("caja"),
        fecha: body.fecha,
        tipo: "EGRESO",
        monto: Number(body.costoTotal).toFixed(2),
        categoria: ins.tipo === "ALIMENTO" ? "ALIMENTO" : "INSUMOS_VITAMINAS",
        descripcion: "Compra de insumo: " + body.motivo,
        registradoPor: currentUser.userId,
        createdAt: new Date().toISOString(),
      });
    }
    ins.stock = Math.max(0, final).toFixed(3);
    const mov = {
      id: uid("mins"),
      insumoId: ins.id,
      fecha: body.fecha,
      tipo: body.tipo,
      cantidad: cant.toFixed(3),
      costoTotal: Number(body.costoTotal ?? 0).toFixed(2),
      motivo: body.motivo,
      vencimiento: body.vencimiento || null,
      registradoPor: currentUser.userId,
      createdAt: new Date().toISOString(),
    };
    state.movimientosInsumos.push(mov);
    saveState(state);
    return wrap(mov);
  }

  if (endpoint === "/ventas" && method === "GET") {
    const notasDesc = [...state.notas].sort((a, b) => b.numeroNota - a.numeroNota);
    return wrap({
      clientes: [...state.clientes].sort((a, b) =>
        a.nombre.localeCompare(b.nombre),
      ),
      notas: notasDesc.map((n) => ({
        ...n,
        cliente: state.clientes.find((c) => c.id === n.clienteId)?.nombre,
        pagado:
          state.pagos
            .filter((p) => p.notaId === n.id)
            .reduce((a, p) => a + centavos(p.monto), 0) / 100,
      })),
      detalles: state.detalles,
      pagos: [...state.pagos].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt),
      ),
    });
  }

  if (endpoint === "/clientes" && method === "POST") {
    const c = {
      id: uid("cli"),
      nombre: body.nombre,
      telefono: body.telefono ?? "",
      direccion: body.direccion ?? "",
      saldoPendiente: "0.00",
      activo: true,
    };
    state.clientes.push(c);
    saveState(state);
    return wrap(c);
  }

  if (endpoint === "/ventas" && method === "POST") {
    const cli = state.clientes.find((c) => c.id === body.clienteId && c.activo);
    if (!cli) throw new Error("Cliente inválido");
    const lines: Row[] = (body.items as Row[]).map((i): Row => {
      const unidades = (Number(i.cajas) * 12 + Number(i.maples)) * 30 + Number(i.sueltos);
      if (!unidades) throw new Error("Cada línea requiere al menos un huevo");
      return {
        ...i,
        unidades,
        subtotal: Math.round((unidades * centavos(i.precioMaple)) / 30),
      };
    });
    const total = lines.reduce((a, i) => a + i.subtotal, 0);
    const abonado = centavos(body.pagado ?? 0);
    if (abonado > total) throw new Error("El pago supera el total");
    if (abonado > 0) checkCajaAbierta(state, body.fecha);

    // Validar stock antes de descontar
    for (const l of lines) {
      const st = state.stock.find((s) => s.tallaId === l.tallaId);
      if (!st || st.maplesDisponibles * 30 + st.huevosSueltos < l.unidades) {
        throw new Error(`Stock insuficiente para talla ${l.tallaId}`);
      }
    }

    const numeroNota = state.nextNumeroNota++;
    const nota = {
      id: uid("nota"),
      numeroNota,
      clienteId: cli.id,
      fecha: body.fecha,
      destino: body.destino,
      tipoPago: abonado === total ? "CONTADO" : "CREDITO",
      subtotal: (total / 100).toFixed(2),
      total: (total / 100).toFixed(2),
      estado: abonado === total ? "PAGADA" : abonado ? "PARCIAL" : "PENDIENTE",
      registradoPor: currentUser.userId,
      createdAt: new Date().toISOString(),
    };
    state.notas.push(nota);

    for (const l of lines) {
      const st = state.stock.find((s) => s.tallaId === l.tallaId)!;
      const finalU = st.maplesDisponibles * 30 + st.huevosSueltos - l.unidades;
      st.maplesDisponibles = Math.floor(finalU / 30);
      st.huevosSueltos = finalU % 30;
      state.movimientosInventario.push({
        id: uid("mov"),
        inventarioStockId: st.id,
        fecha: body.fecha,
        tipo: "SALIDA",
        cantidadMaples: Math.floor(l.unidades / 30),
        cantidadSueltos: l.unidades % 30,
        motivo: `Despacho remisión ${numeroNota} a ${body.destino}`,
        referenciaId: nota.id,
        referenciaTipo: "NOTA_REMISION",
        registradoPor: currentUser.userId,
        createdAt: new Date().toISOString(),
      });
      state.detalles.push({
        id: uid("det"),
        notaId: nota.id,
        tallaId: l.tallaId,
        cantidadMaples: Math.floor(l.unidades / 30),
        cantidadSueltos: l.unidades % 30,
        precioUnitarioMaple: Number(l.precioMaple).toFixed(2),
        subtotalLinea: (l.subtotal / 100).toFixed(2),
      });
    }

    cli.saldoPendiente = (
      Number(cli.saldoPendiente) +
      (total - abonado) / 100
    ).toFixed(2);

    if (abonado > 0) {
      state.pagos.push({
        id: uid("pago"),
        notaId: nota.id,
        clienteId: cli.id,
        monto: (abonado / 100).toFixed(2),
        fecha: body.fecha,
        metodoPago: "EFECTIVO",
        notas: "Pago inicial",
        registradoPor: currentUser.userId,
        createdAt: new Date().toISOString(),
      });
      state.movimientosCaja.push({
        id: uid("caja"),
        fecha: body.fecha,
        tipo: "INGRESO",
        monto: (abonado / 100).toFixed(2),
        categoria: "VARIOS",
        descripcion: `Cobro remisión ${numeroNota} — ${cli.nombre}`,
        registradoPor: currentUser.userId,
        createdAt: new Date().toISOString(),
      });
    }

    saveState(state);
    return wrap(nota);
  }

  if (endpoint === "/pagos" && method === "POST") {
    const n = state.notas.find((x) => x.id === body.notaId);
    if (!n || n.estado === "ANULADA") throw new Error("Nota no encontrada");
    if (body.fecha < n.fecha) throw new Error("El pago es anterior a la venta");
    const abonado = state.pagos
      .filter((p) => p.notaId === n.id)
      .reduce((a, p) => a + centavos(p.monto), 0);
    const nuevo = abonado + centavos(body.monto);
    if (nuevo > centavos(n.total))
      throw new Error("El pago excede el saldo pendiente");
    checkCajaAbierta(state, body.fecha);

    const p = {
      id: uid("pago"),
      notaId: n.id,
      clienteId: n.clienteId,
      monto: Number(body.monto).toFixed(2),
      fecha: body.fecha,
      metodoPago: "EFECTIVO",
      notas: body.notas ?? "",
      registradoPor: currentUser.userId,
      createdAt: new Date().toISOString(),
    };
    state.pagos.push(p);
    n.estado = nuevo === centavos(n.total) ? "PAGADA" : "PARCIAL";
    const cli = state.clientes.find((c) => c.id === n.clienteId);
    if (cli) {
      cli.saldoPendiente = Math.max(
        0,
        Number(cli.saldoPendiente) - Number(body.monto),
      ).toFixed(2);
    }
    state.movimientosCaja.push({
      id: uid("caja"),
      fecha: body.fecha,
      tipo: "INGRESO",
      monto: Number(body.monto).toFixed(2),
      categoria: "VARIOS",
      descripcion: `Abono remisión ${n.numeroNota}. ${body.notas ?? ""}`.slice(0, 300),
      registradoPor: currentUser.userId,
      createdAt: new Date().toISOString(),
    });
    saveState(state);
    return wrap(p);
  }

  if (endpoint === "/caja" && method === "GET") {
    const admin = currentUser.userRole === "administrador";
    const movimientos = state.movimientosCaja
      .filter((m) => admin || m.registradoPor === currentUser.userId)
      .sort(
        (a, b) =>
          b.fecha.localeCompare(a.fecha) ||
          b.createdAt.localeCompare(a.createdAt),
      );
    const arqueos = admin
      ? [...state.arqueos].sort((a, b) => b.fechaFin.localeCompare(a.fechaFin))
      : [];
    return wrap({
      movimientos,
      arqueos,
      saldo: admin
        ? movimientos.reduce(
            (a, m) => a + (m.tipo === "INGRESO" ? 1 : -1) * centavos(m.monto),
            0,
          ) / 100
        : null,
    });
  }

  if (endpoint === "/caja" && method === "POST") {
    checkCajaAbierta(state, body.fecha);
    const mov = {
      id: uid("caja"),
      fecha: body.fecha,
      tipo: body.tipo,
      monto: Number(body.monto).toFixed(2),
      categoria: body.categoria ?? "VARIOS",
      descripcion: body.descripcion,
      registradoPor: currentUser.userId,
      createdAt: new Date().toISOString(),
    };
    state.movimientosCaja.push(mov);
    saveState(state);
    return wrap(mov);
  }

  if (endpoint === "/arqueos" && method === "POST") {
    const start = new Date(body.fechaInicio + "T12:00:00Z");
    const end = new Date(body.fechaFin + "T12:00:00Z");
    if (
      start.getUTCDay() !== 1 ||
      end.getUTCDay() !== 0 ||
      end.getTime() - start.getTime() !== 6 * 86400000 ||
      body.fechaFin >= hoy
    ) {
      throw new Error(
        "Selecciona una semana completa de lunes a domingo ya finalizada",
      );
    }
    if (state.arqueos.some((a) => a.fechaFin >= body.fechaInicio)) {
      throw new Error(
        "Este período ya está cerrado o precede a un arqueo existente",
      );
    }
    let apertura = 0;
    let ing = 0;
    let egr = 0;
    for (const m of state.movimientosCaja) {
      if (m.fecha > body.fechaFin) continue;
      const v = centavos(m.monto);
      if (m.fecha < body.fechaInicio) apertura += m.tipo === "INGRESO" ? v : -v;
      else if (m.tipo === "INGRESO") ing += v;
      else egr += v;
    }
    const esperado = apertura + ing - egr;
    const diferencia = centavos(body.saldoReal) - esperado;
    if (diferencia !== 0 && !String(body.notas ?? "").trim()) {
      throw new Error("Explica la diferencia para dejar constancia");
    }
    const r = {
      id: uid("arq"),
      fechaInicio: body.fechaInicio,
      fechaFin: body.fechaFin,
      saldoAnterior: (apertura / 100).toFixed(2),
      totalIngresos: (ing / 100).toFixed(2),
      totalEgresos: (egr / 100).toFixed(2),
      saldoEsperado: (esperado / 100).toFixed(2),
      saldoReal: Number(body.saldoReal).toFixed(2),
      diferencia: (diferencia / 100).toFixed(2),
      conciliado: diferencia === 0,
      notas: body.notas ?? "",
      registradoPor: currentUser.userId,
      createdAt: new Date().toISOString(),
    };
    state.arqueos.push(r);
    saveState(state);
    return wrap(r);
  }

  if (endpoint === "/analisis" && method === "GET") {
    return wrap(computeAnalisis(state));
  }

  if (endpoint === "/notificaciones" && method === "GET") {
    const datos = computeAnalisis(state);
    const items: { id: string; titulo: string; texto: string }[] = datos.lotes.map(
      (l) => {
        const completa = l.actual.dias === 7 && l.previo.dias === 7;
        const cambio =
          completa && l.actual.postura !== null && l.previo.postura !== null
            ? l.actual.postura - l.previo.postura
            : null;
        const consumo =
          completa && l.actual.alimento !== null && l.previo.alimento !== null
            ? l.actual.alimento - l.previo.alimento
            : null;
        return {
          id: `semanal:${datos.semana.desde}:${l.id}`,
          titulo: `${l.galpon} · ${datos.semana.desde} al ${datos.semana.hasta}`,
          texto: completa
            ? `Postura ${l.actual.postura!.toFixed(1)}% (${cambio! >= 0 ? "+" : ""}${cambio!.toFixed(1)} puntos frente a la semana anterior). Alimento ${l.actual.alimento !== null ? l.actual.alimento.toFixed(1) + " g/ave/día medidos" + (consumo !== null ? ` (${consumo >= 0 ? "+" : ""}${consumo.toFixed(1)} g de variación)` : "") : "estimado por ración"}. Agua: ${l.actual.aguaPorAve === null ? "sin medición completa" : l.actual.aguaPorAve.toFixed(1) + " ml/ave/día"}. Bajas: ${l.bajasSemana}.`
            : `Resumen incompleto: ${l.actual.dias}/7 días esta semana y ${l.previo.dias}/7 la anterior. Bajas registradas: ${l.bajasSemana}.`,
        };
      },
    );

    if (datos.coberturaMin !== null && datos.coberturaMin < 7) {
      items.push({
        id: `alimento:${datos.semana.desde}`,
        titulo: "Revisar alimento en almacén",
        texto: `Cobertura estimada de ${datos.coberturaMin.toFixed(1)} a ${datos.coberturaMax!.toFixed(1)} días para toda la granja; revisar disponibilidad por tipo de alimento.`,
      });
    }

    if (currentUser.userRole !== "encargado_almacen") {
      for (const e of state.sucesos.filter(
        (s) => s.proximaFecha && s.proximaFecha <= datos.hoy,
      )) {
        items.push({
          id: `suceso:${e.id}`,
          titulo: "Seguimiento de galpón pendiente",
          texto: `${e.tipo}: ${e.producto || e.descripcion}. Fecha programada ${e.proximaFecha}. Revisa la bitácora.`,
        });
      }
    }

    return wrap(
      items.map((i) => ({
        ...i,
        leida: state.notificacionesLeidas.includes(currentUser.userId + ":" + i.id),
      })),
    );
  }

  if (endpoint === "/notificaciones/leer" && method === "POST") {
    const key = currentUser.userId + ":" + body.id;
    if (!state.notificacionesLeidas.includes(key)) {
      state.notificacionesLeidas.push(key);
      saveState(state);
    }
    return wrap({});
  }

  if (endpoint === "/granja" && method === "GET") {
    return wrap({ galpones: state.galpones, lotes: state.lotes });
  }

  if (endpoint.startsWith("/granja/lotes/") && method === "POST") {
    const id = endpoint.split("/").pop();
    const l = state.lotes.find((x) => x.id === id && x.activo);
    if (!l) throw new Error("Lote activo no encontrado");
    if (body.fechaNacimiento !== undefined) l.fechaNacimiento = body.fechaNacimiento;
    if (body.fechaLlegada !== undefined) l.fechaLlegada = body.fechaLlegada;
    if (body.racionG !== undefined) l.racionG = body.racionG;
    if (body.edadSemanasIngreso !== undefined) {
      l.edadSemanasIngreso = body.edadSemanasIngreso;
      l.edadConfirmada = true;
    }
    saveState(state);
    return wrap(l);
  }

  if (endpoint === "/cuentas" && method === "GET") {
    return wrap(state.usuarios);
  }

  if (endpoint === "/cuentas" && method === "POST") {
    if (state.usuarios.some((u) => u.email === body.email))
      throw new Error("Ya existe una cuenta con ese correo");
    const u = {
      id: uid("usr"),
      nombre: body.nombre,
      email: body.email,
      rol: body.rol,
      activo: true,
    };
    state.usuarios.push(u);
    saveState(state);
    return wrap({ ...u, password: "Demo-" + uid("pw").slice(0, 10) });
  }

  if (endpoint.startsWith("/cuentas/") && endpoint.endsWith("/estado") && method === "POST") {
    const id = endpoint.split("/")[2];
    const u = state.usuarios.find((x) => x.id === id);
    if (!u) throw new Error("Usuario no encontrado");
    u.activo = Boolean(body.activo);
    saveState(state);
    return wrap(u);
  }

  if (endpoint.startsWith("/cuentas/") && endpoint.endsWith("/restablecer") && method === "POST") {
    const id = endpoint.split("/")[2];
    const u = state.usuarios.find((x) => x.id === id);
    if (!u) throw new Error("Usuario no encontrado");
    return wrap({ email: u.email, password: "Demo-" + uid("pw").slice(0, 10) });
  }

  throw new Error(
    "En modo demostración esta acción de seguridad está deshabilitada.",
  );
}
