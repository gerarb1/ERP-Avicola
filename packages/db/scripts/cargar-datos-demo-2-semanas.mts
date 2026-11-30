import { Pool } from "pg";
import { randomUUID } from "node:crypto";
import {
  edadSemanas,
  referenciaHyLine,
  fechaBolivia,
  semanaAnteriorCompleta,
  centavos,
} from "@erp-avicola/shared";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("Falta DATABASE_URL");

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

const pool = new Pool({ connectionString: url });
const client = await pool.connect();

try {
  await client.query("BEGIN");

  const hoy = fechaBolivia();
  const ultima = semanaAnteriorCompleta(hoy);
  const previa = semanaAnteriorCompleta(ultima.desde);
  const ayer = shiftDays(hoy, -1);
  const fechasOperacion = daysBetween(
    previa.desde,
    ayer >= ultima.hasta ? ayer : ultima.hasta,
  );
  const fechaNacimiento = shiftDays(previa.desde, -39 * 7);
  const fechaLlegada = shiftDays(fechaNacimiento, 1);
  const fechaIngreso = shiftDays(previa.desde, -14);
  const diaApertura = shiftDays(previa.desde, -1);
  const edadIngreso = edadSemanas(fechaNacimiento, 0, fechaIngreso);

  // Obtener IDs de usuarios
  const usersRes = await client.query("SELECT id, rol FROM usuarios");
  const adminId = usersRes.rows.find((u) => u.rol === "administrador")?.id;
  const galponId =
    usersRes.rows.find((u) => u.rol === "encargado_galpon")?.id ?? adminId;
  const almacenId =
    usersRes.rows.find((u) => u.rol === "encargado_almacen")?.id ?? adminId;

  if (!adminId) {
    throw new Error(
      "No se encontró un usuario administrador en la base de datos",
    );
  }

  // 1. Galpones y lote de 2,500 aves
  const galponesRes = await client.query(
    "SELECT id, nombre, capacidad FROM galpones ORDER BY nombre",
  );
  const g1 = galponesRes.rows.find((g) => g.capacidad === 1500);
  const g2 = galponesRes.rows.find((g) => g.capacidad === 2500);
  if (!g2) throw new Error("No se encontró el galpón de 2500 aves");

  if (g1) {
    await client.query("UPDATE galpones SET activo = false WHERE id = $1", [
      g1.id,
    ]);
    await client.query(
      "UPDATE lotes_aves SET activo = false WHERE galpon_id = $1",
      [g1.id],
    );
  }

  const bajasConfig = [
    { idx: 1, cantidad: 1, causa: "Prolapso / causa natural" },
    { idx: 4, cantidad: 1, causa: "Asfixia mecánica en nidal" },
    { idx: 6, cantidad: 1, causa: "Muerte súbita por golpe de calor" },
    { idx: 9, cantidad: 1, causa: "Descarte sanitario por debilidad" },
    { idx: 12, cantidad: 1, causa: "Causa natural / hallazgo matutino" },
  ].filter((b) => b.idx < fechasOperacion.length);

  const totalBajas = bajasConfig.reduce((a, b) => a + b.cantidad, 0);
  const avesActuales = 2500 - totalBajas;

  const lote2Res = await client.query(
    "SELECT id FROM lotes_aves WHERE galpon_id = $1 ORDER BY created_at DESC LIMIT 1",
    [g2.id],
  );
  let loteId = lote2Res.rows[0]?.id;
  if (!loteId) {
    loteId = randomUUID();
    await client.query(
      `
      INSERT INTO lotes_aves (id, galpon_id, codigo, raza, aves_iniciales, aves_actuales, fecha_ingreso, edad_semanas_ingreso, edad_confirmada, racion_g, fecha_nacimiento, fecha_llegada, activo)
      VALUES ($1, $2, 'LOTE-2026-G2', 'Hy-Line Brown', 2500, $3, $4, $5, true, 114, $6, $7, true)
    `,
      [
        loteId,
        g2.id,
        avesActuales,
        fechaIngreso,
        edadIngreso,
        fechaNacimiento,
        fechaLlegada,
      ],
    );
  } else {
    await client.query(
      `
      UPDATE lotes_aves
      SET aves_iniciales = 2500, aves_actuales = $2, fecha_ingreso = $3, edad_semanas_ingreso = $4,
          edad_confirmada = true, racion_g = 114, fecha_nacimiento = $5, fecha_llegada = $6, activo = true
      WHERE id = $1
    `,
      [
        loteId,
        avesActuales,
        fechaIngreso,
        edadIngreso,
        fechaNacimiento,
        fechaLlegada,
      ],
    );
  }
  await client.query("UPDATE galpones SET activo = true WHERE id = $1", [
    g2.id,
  ]);

  // Limpiar tablas operativas
  await client.query("DELETE FROM lecturas_notificaciones");
  await client.query("DELETE FROM detalle_remision");
  await client.query("DELETE FROM pagos");
  await client.query("DELETE FROM notas_remision");
  await client.query("DELETE FROM clientes");
  await client.query("DELETE FROM movimientos_inventario");
  await client.query("DELETE FROM sucesos_galpon");
  await client.query("DELETE FROM mortalidad_diaria");
  await client.query("DELETE FROM produccion_diaria");
  await client.query("DELETE FROM movimientos_insumos");
  await client.query("DELETE FROM insumos");
  await client.query("DELETE FROM arqueos_semanales");
  await client.query("DELETE FROM movimientos_caja");

  // 2. Patrón productivo diario realista (14+ días dinámicos)
  const patronDiario = [
    { sanos: 2292, rotos: 14, kg: 282.5, agua: 472, obs: "Inicio de semana con consumo estable" },
    { sanos: 2288, rotos: 13, kg: 282.0, agua: 478, obs: "Temperatura 27°C al mediodía, ventilación abierta" },
    { sanos: 2282, rotos: 15, kg: 281.0, agua: 486, obs: "Inicio Complejo B + electrolitos en agua por 3 días" },
    { sanos: 2295, rotos: 12, kg: 283.5, agua: 484, obs: "Buena respuesta al suplemento vitamínico" },
    { sanos: 2298, rotos: 11, kg: 284.0, agua: 479, obs: "Cáscara uniforme, baja rotura en recolección" },
    { sanos: 2304, rotos: 12, kg: 284.5, agua: 482, obs: "Calibración de presión en bebederos niple" },
    { sanos: 2310, rotos: 10, kg: 285.0, agua: 485, obs: "Cierre de semana 1 con tendencia alcista" },
    { sanos: 2326, rotos: 11, kg: 285.5, agua: 490, obs: "Incremento sostenido en postura ave-día" },
    { sanos: 2338, rotos: 9, kg: 286.0, agua: 494, obs: "Alta uniformidad en tamaño Grande y Extra Grande" },
    { sanos: 2334, rotos: 10, kg: 286.5, agua: 492, obs: "Censo verificado tras baja matutina" },
    { sanos: 2345, rotos: 8, kg: 287.0, agua: 496, obs: "Pico productivo de la quincena tras manejo de agua" },
    { sanos: 2340, rotos: 11, kg: 286.0, agua: 491, obs: "Refuerzo vacunal en agua sin caída de consumo" },
    { sanos: 2332, rotos: 9, kg: 285.0, agua: 488, obs: "Lote tranquilo, buena calidad de cáscara" },
    { sanos: 2342, rotos: 10, kg: 286.5, agua: 495, obs: "Cierre de semana 2 con +1.8 pts sobre semana previa" },
    { sanos: 2336, rotos: 9, kg: 286.0, agua: 490, obs: "Inicio de nueva semana dentro de meta Hy-Line" },
    { sanos: 2344, rotos: 10, kg: 286.5, agua: 493, obs: "Consumo y postura regulares" },
    { sanos: 2339, rotos: 8, kg: 285.5, agua: 489, obs: "Excelente integridad de cáscara" },
    { sanos: 2341, rotos: 9, kg: 286.0, agua: 492, obs: "Recolección matutina y vespertina normal" },
    { sanos: 2335, rotos: 10, kg: 285.5, agua: 490, obs: "Ventilación y humedad controladas" },
    { sanos: 2340, rotos: 9, kg: 286.0, agua: 491, obs: "Lote estable en rango esperado" },
  ];

  const totalAlimentoConsumido = fechasOperacion.reduce(
    (a, _f, idx) => a + patronDiario[idx % patronDiario.length].kg,
    0,
  );
  const stockAlimentoFinal = Math.max(850, 5500 - totalAlimentoConsumido);

  // 3. Insumos
  const insumoAlimentoId = randomUUID();
  const insumoVitId = randomUUID();
  const insumoVacId = randomUUID();
  const insumoMaplesId = randomUUID();

  await client.query(
    `INSERT INTO insumos (id, nombre, tipo, unidad, stock, kg_bolsa) VALUES
      ($1, 'Alimento Postura Fase 2', 'ALIMENTO', 'kg', $2, 44.000),
      ($3, 'Complejo B + Electrolitos', 'VITAMINA', 'kg', 8.000, 1.000),
      ($4, 'Vacuna Cepa LaSota (New Castle)', 'VACUNA', 'dosis', 2500.000, 1.000),
      ($5, 'Maples de cartón vacíos', 'OTRO', 'unidad', 550.000, 1.000)`,
    [
      insumoAlimentoId,
      stockAlimentoFinal.toFixed(3),
      insumoVitId,
      insumoVacId,
      insumoMaplesId,
    ],
  );

  const fechaCompraExtra =
    fechasOperacion[Math.min(8, fechasOperacion.length - 1)];

  await client.query(
    `INSERT INTO movimientos_insumos (id, insumo_id, lote_id, fecha, tipo, cantidad, costo_total, motivo, vencimiento, registrado_por) VALUES
      ($1, $2, $3, $4, 'ENTRADA', 4400.000, 9200.00, 'Compra inicial 100 bolsas (44 kg) — Molino El Trigal', $5, $6),
      ($7, $8, $3, $4, 'ENTRADA', 10.000, 350.00, 'Stock quincenal Complejo B + Electrolitos', $9, $6),
      ($10, $11, $3, $4, 'ENTRADA', 5000.000, 420.00, 'Compra frascos Cepa LaSota — Veterinaria AgroSur', $12, $6),
      ($13, $14, NULL, $4, 'ENTRADA', 1500.000, 900.00, 'Compra 15 paquetes de maples de cartón', NULL, $6),
      ($15, $2, $3, $16, 'ENTRADA', 1100.000, 2300.00, 'Reposición 25 bolsas Alimento Postura Fase 2', $17, $6)`,
    [
      randomUUID(),
      insumoAlimentoId,
      loteId,
      diaApertura,
      shiftDays(hoy, 75),
      almacenId,
      randomUUID(),
      insumoVitId,
      shiftDays(hoy, 180),
      randomUUID(),
      insumoVacId,
      shiftDays(hoy, 120),
      randomUUID(),
      insumoMaplesId,
      randomUUID(),
      fechaCompraExtra,
      shiftDays(hoy, 90),
    ],
  );

  // 4. Bajas / Mortalidad
  for (const b of bajasConfig) {
    await client.query(
      `INSERT INTO mortalidad_diaria (id, lote_id, fecha, cantidad, causa, registrado_por)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        randomUUID(),
        loteId,
        fechasOperacion[b.idx],
        b.cantidad,
        b.causa,
        galponId,
      ],
    );
  }

  // 5. Sucesos sanitarios y de manejo
  const fVit = fechasOperacion[2];
  const fVac = fechasOperacion[Math.min(11, fechasOperacion.length - 1)];
  const sucesos = [
    {
      fecha: fVit,
      tipo: "VITAMINA",
      descripcion:
        "Suministro en agua de bebida por 3 días para soporte de postura ante ola de calor",
      producto: "Complejo B + Electrolitos",
      dosis: "1 g/L de agua",
      proxima_fecha: hoy,
    },
    {
      fecha: fechasOperacion[5],
      tipo: "OBSERVACION",
      descripcion:
        "Calibración de presión en líneas de bebederos niple y limpieza de tolvas",
      producto: null,
      dosis: null,
      proxima_fecha: null,
    },
    {
      fecha: fVac,
      tipo: "VACUNA",
      descripcion:
        "Refuerzo preventivo en agua de bebida según calendario sanitario",
      producto: "Cepa LaSota New Castle",
      dosis: "1 dosis/ave",
      proxima_fecha: shiftDays(hoy, 28),
    },
    {
      fecha: fechasOperacion[Math.min(12, fechasOperacion.length - 1)],
      tipo: "ALIMENTO",
      descripcion:
        "Control de granulometría y nivel de reserva de Alimento Postura Fase 2",
      producto: "Alimento Postura Fase 2",
      dosis: "114 g/ave/día",
      proxima_fecha: shiftDays(hoy, 4),
    },
  ];
  for (const s of sucesos) {
    await client.query(
      `INSERT INTO sucesos_galpon (id, lote_id, fecha, tipo, descripcion, producto, dosis, proxima_fecha, registrado_por)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        randomUUID(),
        loteId,
        s.fecha,
        s.tipo,
        s.descripcion,
        s.producto,
        s.dosis,
        s.proxima_fecha,
        galponId,
      ],
    );
  }

  await client.query(
    `INSERT INTO movimientos_insumos (id, insumo_id, lote_id, fecha, tipo, cantidad, costo_total, motivo, registrado_por) VALUES
      ($1, $2, $3, $4, 'SALIDA', 2.000, 0.00, 'Aplicación en agua de bebida (3 días) — Galpón 2', $5),
      ($6, $7, $3, $8, 'SALIDA', 2500.000, 0.00, 'Aplicación refuerzo New Castle lote G2', $5),
      ($9, $10, NULL, $11, 'SALIDA', 950.000, 0.00, 'Uso en clasificación y despachos de la quincena', $12)`,
    [
      randomUUID(),
      insumoVitId,
      loteId,
      fVit,
      galponId,
      randomUUID(),
      insumoVacId,
      fVac,
      randomUUID(),
      insumoMaplesId,
      fechasOperacion[Math.min(10, fechasOperacion.length - 1)],
      almacenId,
    ],
  );

  // 6. Producción diaria + Clasificación por tallas
  const stockRows = await client.query(
    "SELECT id, talla_id FROM inventario_stock",
  );
  const stockIdMap: Record<string, string> = {};
  for (const r of stockRows.rows) stockIdMap[r.talla_id] = r.id;
  const totalPorTalla: Record<string, number> = {
    P: 0,
    CH: 0,
    M: 0,
    G: 0,
    XG: 0,
    XXG: 0,
  };

  for (let idx = 0; idx < fechasOperacion.length; idx++) {
    const f = fechasOperacion[idx];
    const p = patronDiario[idx % patronDiario.length];
    const bajasPost = bajasConfig
      .filter((b) => fechasOperacion[b.idx] > f)
      .reduce((a, b) => a + b.cantidad, 0);
    const vivas = avesActuales + bajasPost;
    const total = p.sanos + p.rotos;
    const edad = edadSemanas(fechaIngreso, edadIngreso, f, fechaNacimiento);
    const ref = referenciaHyLine(edad);
    const kgPlan = ((vivas * 114) / 1000).toFixed(2);
    const aguaPlan = ref
      ? ((vivas * (ref.aguaMin + ref.aguaMax)) / 2000).toFixed(2)
      : null;
    const prodId = randomUUID();

    await client.query(
      `INSERT INTO produccion_diaria (
        id, lote_id, fecha, maples_recolectados, huevos_sueltos, total_huevos, huevos_rotos,
        kg_alimento, kg_planificado, agua_planificada_l, agua_l, aves_vivas,
        tipo_alimento, observaciones, pct_postura, fcr, registrado_por
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'Alimento Postura Fase 2',$13,$14,$15,$16)`,
      [
        prodId,
        loteId,
        f,
        Math.floor(p.sanos / 30),
        p.sanos % 30,
        total,
        p.rotos,
        p.kg.toFixed(2),
        kgPlan,
        aguaPlan,
        p.agua.toFixed(2),
        vivas,
        p.obs,
        ((total / vivas) * 100).toFixed(2),
        (p.kg / (total / 30)).toFixed(4),
        galponId,
      ],
    );

    await client.query(
      `INSERT INTO movimientos_insumos (id, insumo_id, lote_id, fecha, tipo, cantidad, costo_total, motivo, registrado_por)
       VALUES ($1, $2, $3, $4, 'SALIDA', $5, 0.00, 'Consumo diario galpón LOTE-2026-G2', $6)`,
      [randomUUID(), insumoAlimentoId, loteId, f, p.kg.toFixed(3), galponId],
    );

    // Clasificación por talla (dejamos 780 huevos del último día pendientes para demostrar clasificación)
    const isLast = idx === fechasOperacion.length - 1;
    const s = isLast ? Math.max(0, p.sanos - 780) : p.sanos;
    const pU = Math.round(s * 0.02);
    const chU = Math.round(s * 0.05);
    const mU = Math.round(s * 0.24);
    const gU = Math.round(s * 0.46);
    const xgU = Math.round(s * 0.18);
    const xxgU = s - (pU + chU + mU + gU + xgU);

    for (const [talla, u] of [
      ["P", pU],
      ["CH", chU],
      ["M", mU],
      ["G", gU],
      ["XG", xgU],
      ["XXG", xxgU],
    ] as const) {
      if (u <= 0) continue;
      totalPorTalla[talla] += u;
      await client.query(
        `INSERT INTO movimientos_inventario (
          id, inventario_stock_id, fecha, tipo, cantidad_maples, cantidad_sueltos,
          motivo, referencia_id, referencia_tipo, registrado_por
        ) VALUES ($1,$2,$3,'ENTRADA',$4,$5,'Clasificación diaria de recolección',$6,'PRODUCCION',$7)`,
        [
          randomUUID(),
          stockIdMap[talla],
          f,
          Math.floor(u / 30),
          u % 30,
          prodId,
          almacenId,
        ],
      );
    }
  }

  // 7. Mermas en almacén
  await client.query(
    `INSERT INTO movimientos_inventario (id, inventario_stock_id, fecha, tipo, cantidad_maples, cantidad_sueltos, motivo, registrado_por) VALUES
      ($1, $2, $3, 'MERMA', 0, 8, 'Rotura accidental en mesa de clasificación', $4),
      ($5, $6, $7, 'MERMA', 0, 6, 'Merma por estiba en tarima', $4)`,
    [
      randomUUID(),
      stockIdMap["M"],
      fechasOperacion[3],
      almacenId,
      randomUUID(),
      stockIdMap["G"],
      fechasOperacion[Math.min(10, fechasOperacion.length - 1)],
    ],
  );
  totalPorTalla["M"] -= 8;
  totalPorTalla["G"] -= 6;

  // 8. Clientes
  const c1Id = randomUUID();
  const c2Id = randomUUID();
  const c3Id = randomUUID();
  const c4Id = randomUUID();
  const clientesMap: Record<string, { nombre: string; saldo: number }> = {
    [c1Id]: { nombre: "Distribuidora Doña Elena — Mercado Central", saldo: 0 },
    [c2Id]: { nombre: "Supermercado El Valle — Sucursal 1", saldo: 0 },
    [c3Id]: { nombre: "Comercial Los Álamos — Mayorista", saldo: 0 },
    [c4Id]: { nombre: "Panadería y Pastelería La Espiga", saldo: 0 },
  };
  await client.query(
    `INSERT INTO clientes (id, nombre, telefono, direccion, saldo_pendiente, activo) VALUES
      ($1, 'Distribuidora Doña Elena — Mercado Central', '77123456', 'Calle Junín #45, Puesto 12', 0.00, true),
      ($2, 'Supermercado El Valle — Sucursal 1', '78901234', 'Av. Las Américas esq. 3er Anillo', 0.00, true),
      ($3, 'Comercial Los Álamos — Mayorista', '76543210', 'Terminal de Carga, Galpón 4', 0.00, true),
      ($4, 'Panadería y Pastelería La Espiga', '75432109', 'Av. Blanco Galindo Km 4', 0.00, true)`,
    [c1Id, c2Id, c3Id, c4Id],
  );

  // 9. Caja apertura + Remisiones + Cobros + Gastos
  const cajaLogs: { fecha: string; tipo: "INGRESO" | "EGRESO"; monto: number }[] =
    [];
  async function addCaja(
    fecha: string,
    tipo: "INGRESO" | "EGRESO",
    monto: number,
    categoria: string,
    descripcion: string,
    userId: string,
  ) {
    cajaLogs.push({ fecha, tipo, monto });
    await client.query(
      `INSERT INTO movimientos_caja (id, fecha, tipo, monto, categoria, descripcion, registrado_por)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [randomUUID(), fecha, tipo, monto.toFixed(2), categoria, descripcion, userId],
    );
  }

  await addCaja(
    diaApertura,
    "INGRESO",
    6000,
    "VARIOS",
    "Fondo de apertura de caja chica operativa",
    adminId,
  );
  await addCaja(
    diaApertura,
    "EGRESO",
    3200,
    "ALIMENTO",
    "Anticipo compra 100 bolsas Alimento Postura Fase 2",
    almacenId,
  );

  const remisiones = [
    {
      num: 1001,
      clienteId: c1Id,
      fecha: fechasOperacion[2],
      destino: "Mercado Central — Puesto 12",
      items: [
        { talla: "G", maples: 168, precio: 30 },
        { talla: "M", maples: 84, precio: 28 },
      ],
      pagos: [
        {
          fecha: fechasOperacion[2],
          monto: 7392,
          nota: "Pago total al contado contra entrega",
        },
      ],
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
        {
          fecha: fechasOperacion[4],
          monto: 3500,
          nota: "Anticipo en efectivo al descargar",
        },
        {
          fecha: fechasOperacion[9],
          monto: 1996,
          nota: "Cancelación de saldo pendiente remisión 1002",
        },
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
      pagos: [
        {
          fecha: fechasOperacion[5],
          monto: 2208,
          nota: "Pago contado en efectivo",
        },
      ],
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
      pagos: [
        {
          fecha: fechasOperacion[8],
          monto: 5976,
          nota: "Pago total contra entrega",
        },
      ],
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
      pagos: [
        {
          fecha: fechasOperacion[10],
          monto: 2800,
          nota: "Anticipo parcial — saldo a 5 días",
        },
      ],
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

  for (const r of remisiones) {
    const notaId = randomUUID();
    const total = r.items.reduce((a, it) => a + it.maples * it.precio, 0);
    const totalPagado = r.pagos.reduce((a, p) => a + p.monto, 0);
    const saldo = Math.max(0, total - totalPagado);
    const estado =
      saldo === 0 ? "PAGADA" : totalPagado > 0 ? "PARCIAL" : "PENDIENTE";
    const tipoPago =
      r.pagos.length === 1 && r.pagos[0].fecha === r.fecha && saldo === 0
        ? "CONTADO"
        : "CREDITO";
    clientesMap[r.clienteId].saldo += saldo;

    await client.query(
      `INSERT INTO notas_remision (id, numero_nota, cliente_id, fecha, destino, tipo_pago, subtotal, total, estado, registrado_por)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$7,$8,$9)`,
      [
        notaId,
        r.num,
        r.clienteId,
        r.fecha,
        r.destino,
        tipoPago,
        total.toFixed(2),
        estado,
        almacenId,
      ],
    );

    for (const it of r.items) {
      await client.query(
        `INSERT INTO detalle_remision (id, nota_id, talla_id, cantidad_maples, cantidad_sueltos, precio_unitario_maple, subtotal_linea)
         VALUES ($1,$2,$3,$4,0,$5,$6)`,
        [
          randomUUID(),
          notaId,
          it.talla,
          it.maples,
          it.precio.toFixed(2),
          (it.maples * it.precio).toFixed(2),
        ],
      );
      await client.query(
        `INSERT INTO movimientos_inventario (id, inventario_stock_id, fecha, tipo, cantidad_maples, cantidad_sueltos, motivo, referencia_id, referencia_tipo, registrado_por)
         VALUES ($1,$2,$3,'SALIDA',$4,0,$5,$6,'NOTA_REMISION',$7)`,
        [
          randomUUID(),
          stockIdMap[it.talla],
          r.fecha,
          it.maples,
          `Despacho remisión ${r.num} a ${r.destino}`,
          notaId,
          almacenId,
        ],
      );
      totalPorTalla[it.talla] -= it.maples * 30;
    }

    for (const p of r.pagos) {
      await client.query(
        `INSERT INTO pagos (id, nota_id, cliente_id, monto, fecha, metodo_pago, notas, registrado_por)
         VALUES ($1,$2,$3,$4,$5,'EFECTIVO',$6,$7)`,
        [
          randomUUID(),
          notaId,
          r.clienteId,
          p.monto.toFixed(2),
          p.fecha,
          p.nota,
          almacenId,
        ],
      );
      await addCaja(
        p.fecha,
        "INGRESO",
        p.monto,
        "VARIOS",
        `Cobro remisión ${r.num} — ${clientesMap[r.clienteId].nombre}`,
        almacenId,
      );
    }
  }

  for (const [cid, info] of Object.entries(clientesMap)) {
    await client.query(
      "UPDATE clientes SET saldo_pendiente = $1 WHERE id = $2",
      [info.saldo.toFixed(2), cid],
    );
  }

  // Actualizar stock remanente
  for (const [talla, totalU] of Object.entries(totalPorTalla)) {
    const finalU = Math.max(0, totalU);
    await client.query(
      `UPDATE inventario_stock SET maples_disponibles = $1, huevos_sueltos = $2, updated_at = NOW() WHERE id = $3`,
      [Math.floor(finalU / 30), finalU % 30, stockIdMap[talla]],
    );
  }

  // 10. Gastos operativos en Caja
  const gastosCaja: [string, number, string, string, string][] = [
    [fechasOperacion[1], 350, "INSUMOS_VITAMINAS", "Pago compra Complejo B + Electrolitos", galponId],
    [fechasOperacion[3], 120, "TRANSPORTE_FLETE", "Flete reparto Mercado Central", almacenId],
    [fechasOperacion[5], 450, "MAPLES_VACIOS", "Reposición maples de cartón para embalaje", almacenId],
    [fechasOperacion[6], 95, "VARIOS", "Cinta industrial, marcadores y limpieza", galponId],
    [fechaCompraExtra, 2300, "ALIMENTO", "Pago 25 bolsas Alimento Postura Fase 2", adminId],
    [fechasOperacion[10], 420, "VETERINARIA", "Compra vacuna Cepa LaSota + visita técnica", galponId],
    [fechasOperacion[11], 160, "TRANSPORTE_FLETE", "Flete entrega mayorista Terminal de Carga", almacenId],
    [fechasOperacion[13], 185, "VARIOS", "Repuestos bebederos niple y focos LED galpón", galponId],
  ];
  for (const [f, monto, cat, desc, uid] of gastosCaja) {
    await addCaja(f, "EGRESO", monto, cat, desc, uid);
  }

  // 11. Arqueo Semanal conciliado de Semana 1 (Semana 2 queda abierta para conciliar)
  let aperturaS1 = 0;
  let ingS1 = 0;
  let egrS1 = 0;
  for (const m of cajaLogs) {
    if (m.fecha > previa.hasta) continue;
    const v = centavos(m.monto);
    if (m.fecha < previa.desde) aperturaS1 += m.tipo === "INGRESO" ? v : -v;
    else if (m.tipo === "INGRESO") ingS1 += v;
    else egrS1 += v;
  }
  const esperadoS1 = aperturaS1 + ingS1 - egrS1;

  await client.query(
    `INSERT INTO arqueos_semanales (
      id, fecha_inicio, fecha_fin, saldo_anterior, total_ingresos, total_egresos,
      saldo_esperado, saldo_real, diferencia, conciliado, notas, registrado_por
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$7,0.00,true,'Arqueo semanal conciliado conforme sin diferencias.',$8)`,
    [
      randomUUID(),
      previa.desde,
      previa.hasta,
      (aperturaS1 / 100).toFixed(2),
      (ingS1 / 100).toFixed(2),
      (egrS1 / 100).toFixed(2),
      (esperadoS1 / 100).toFixed(2),
      adminId,
    ],
  );

  await client.query("COMMIT");
  console.log(
    `¡Datos operativos de 2 semanas (${previa.desde} al ${fechasOperacion[fechasOperacion.length - 1]}) cargados exitosamente!`,
  );
} catch (e) {
  await client.query("ROLLBACK");
  console.error("Error al cargar datos:", e);
  process.exit(1);
} finally {
  client.release();
  await pool.end();
}
