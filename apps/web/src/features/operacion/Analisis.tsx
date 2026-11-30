import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Egg,
  TrendingDown,
  TrendingUp,
  Wallet,
  Wheat,
  ShoppingCart,
  Activity,
} from "lucide-react";
import {
  Page,
  Panel,
  State,
  Table,
  useData,
  num,
  moneda,
  type Row,
} from "./common";

const TALLA_ORDER = ["P", "CH", "M", "G", "XG", "XXG"];
const CATEGORIA_LABEL: Record<string, string> = {
  ALIMENTO: "Alimento",
  INSUMOS_VITAMINAS: "Vitaminas / Insumos",
  MAPLES_VACIOS: "Maples vacíos",
  TRANSPORTE_FLETE: "Transporte / Flete",
  VETERINARIA: "Veterinaria",
  VARIOS: "Varios / Operación",
};

function shortDate(iso: string) {
  if (!iso || iso.length < 10) return iso;
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}

function intFmt(n: number) {
  return new Intl.NumberFormat("es-BO").format(Math.round(n));
}

export function Analisis() {
  const q = useData<Row>("/analisis");
  const invQ = useData<Row>("/inventario");
  const ventasQ = useData<Row>("/ventas");
  const cajaQ = useData<Row>("/caja");
  const prodQ = useData<Row[]>("/produccion");
  const sucQ = useData<Row[]>("/sucesos");

  const [selected, setSelected] = useState("");
  const data = q.data;
  const lotes: Row[] = data?.lotes ?? [];
  const l = lotes.find((x) => x.id === selected) ?? lotes[0];

  // Métricas derivadas de producción
  const prodAll: Row[] = prodQ.data ?? [];
  const prodLoteAsc = [...prodAll]
    .filter((p) => !l || p.loteId === l.id)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  const ultimos14 = prodLoteAsc.slice(-14);

  const totalHuevos14 = ultimos14.reduce((a, p) => a + Number(p.totalHuevos ?? 0), 0);
  const totalRotos14 = ultimos14.reduce((a, p) => a + Number(p.huevosRotos ?? 0), 0);
  const pctRotura14 = totalHuevos14 > 0 ? (totalRotos14 / totalHuevos14) * 100 : null;
  const totalMaples14 = totalHuevos14 / 30;
  const totalCajas14 = totalHuevos14 / 360;

  // Variación semanal de postura
  const deltaPostura =
    l &&
    l.actual?.dias === 7 &&
    l.previo?.dias === 7 &&
    l.actual?.postura !== null &&
    l.previo?.postura !== null
      ? l.actual.postura - l.previo.postura
      : null;

  const posturaEnRango =
    l?.actual?.postura !== null &&
    l?.actual?.postura !== undefined &&
    l?.referencia?.posturaMin !== null &&
    l?.referencia?.posturaMin !== undefined
      ? l.actual.postura >= l.referencia.posturaMin &&
        l.actual.postura <= l.referencia.posturaMax
      : null;

  // Censo y viabilidad
  const avesVivasTotal = lotes.reduce((a, x) => a + Number(x.avesActuales ?? 0), 0);
  const avesInicialesTotal = lotes.reduce(
    (a, x) => a + Number(x.avesIniciales ?? 0),
    0,
  );
  const viabilidad =
    avesInicialesTotal > 0 ? (avesVivasTotal / avesInicialesTotal) * 100 : null;
  const bajasSemanaTotal = lotes.reduce(
    (a, x) => a + Number(x.bajasSemana ?? 0),
    0,
  );

  // Inventario y stock
  const stockRows: Row[] = invQ.data?.stock ?? [];
  const pendientesClasificar: Row[] = invQ.data?.pendientes ?? [];
  const huevosPendientesClasificar = pendientesClasificar.reduce(
    (a, p) => a + Number(p.pendientes ?? 0),
    0,
  );
  const huevosEnStock = stockRows.reduce(
    (a, s) => a + Number(s.maplesDisponibles ?? 0) * 30 + Number(s.huevosSueltos ?? 0),
    0,
  );

  // Ventas y cobranza
  const notas: Row[] = ventasQ.data?.notas ?? [];
  const detalles: Row[] = ventasQ.data?.detalles ?? [];
  const clientes: Row[] = ventasQ.data?.clientes ?? [];
  const ventasTotales = notas
    .filter((n) => n.estado !== "ANULADA")
    .reduce((a, n) => a + Number(n.total ?? 0), 0);
  const cobradoTotal = notas
    .filter((n) => n.estado !== "ANULADA")
    .reduce((a, n) => a + Number(n.pagado ?? 0), 0);
  const porCobrarTotal = Math.max(0, ventasTotales - cobradoTotal);
  const tasaCobranza =
    ventasTotales > 0 ? (cobradoTotal / ventasTotales) * 100 : null;
  const notasPendientes = notas.filter(
    (n) => n.estado !== "ANULADA" && Number(n.total) - Number(n.pagado) > 0.005,
  );

  // Caja y gastos
  const movsCaja: Row[] = cajaQ.data?.movimientos ?? [];
  const arqueos: Row[] = cajaQ.data?.arqueos ?? [];
  const saldoCaja: number | null = cajaQ.data?.saldo ?? null;
  const arqueoUltimaPendiente =
    Boolean(data?.semana?.hasta) &&
    movsCaja.some(
      (m) => m.fecha >= data!.semana.desde && m.fecha <= data!.semana.hasta,
    ) &&
    !arqueos.some((a) => a.fechaFin >= data!.semana.hasta);

  // Seguimientos sanitarios vencidos o para hoy
  const sucesosPendientes = (sucQ.data ?? []).filter(
    (s: Row) =>
      s.tipo !== "BAJA" &&
      s.proximaFecha &&
      data?.hoy &&
      s.proximaFecha <= data.hoy,
  );

  // Alertas accionables del día
  const alertas: {
    id: string;
    nivel: "amber" | "emerald" | "blue";
    titulo: string;
    detalle: string;
    to: string;
    accion: string;
  }[] = [];

  if (data?.coberturaMin !== null && data?.coberturaMin !== undefined && data.coberturaMin < 7) {
    alertas.push({
      id: "alimento",
      nivel: "amber",
      titulo: `Alimento para ${num(data.coberturaMin)}–${num(data.coberturaMax)} días`,
      detalle: `Quedan ${intFmt(data.alimentoKg)} kg (${num(data.alimentoKg / 44, 1)} bolsas de 44 kg). Conviene programar reposición esta semana.`,
      to: "/inventario",
      accion: "Ver almacén",
    });
  }
  if (huevosPendientesClasificar > 0) {
    alertas.push({
      id: "clasificar",
      nivel: "blue",
      titulo: `${intFmt(huevosPendientesClasificar)} huevos pendientes de clasificar`,
      detalle: `Equivale a ${num(huevosPendientesClasificar / 30, 1)} maples listos para ingresar al stock por talla.`,
      to: "/inventario",
      accion: "Clasificar ahora",
    });
  }
  if (porCobrarTotal > 0.01) {
    alertas.push({
      id: "cobros",
      nivel: "amber",
      titulo: `${moneda(porCobrarTotal)} por cobrar en ${notasPendientes.length} remisión(es)`,
      detalle: `Tasa de cobranza actual: ${num(tasaCobranza, 0)}%. Registra abonos al recibir efectivo.`,
      to: "/ventas",
      accion: "Gestionar cobros",
    });
  }
  if (sucesosPendientes.length > 0) {
    const first = sucesosPendientes[0];
    alertas.push({
      id: "suceso",
      nivel: "blue",
      titulo: `${sucesosPendientes.length} seguimiento(s) de galpón programado(s)`,
      detalle: `${first.tipo}: ${first.producto || first.descripcion} (${first.proximaFecha}).`,
      to: "/produccion",
      accion: "Abrir bitácora",
    });
  }
  if (arqueoUltimaPendiente && data?.semana) {
    alertas.push({
      id: "arqueo",
      nivel: "emerald",
      titulo: `Arqueo semanal pendiente (${shortDate(data.semana.desde)}–${shortDate(data.semana.hasta)})`,
      detalle: "La última semana ya cerró. Concilia el efectivo contado para bloquear el período.",
      to: "/finanzas",
      accion: "Conciliar caja",
    });
  }

  // Datos Gráfico 1: Curva de postura vs rango Hy-Line con eje inteligente
  const seriePostura = (l?.serie ?? []).slice(-21).map((pt: Row) => {
    const prodMatch = prodLoteAsc.find((p) => p.fecha === pt.fecha);
    return {
      ...pt,
      label: shortDate(pt.fecha),
      totalHuevos: prodMatch?.totalHuevos ?? null,
      huevosRotos: prodMatch?.huevosRotos ?? null,
      avesVivas: prodMatch?.avesVivas ?? null,
    };
  });

  const posturaValues = seriePostura
    .flatMap((p: Row) => [p.postura, p.min, p.max])
    .filter((v: number | null) => v !== null && v !== undefined) as number[];
  const minPosturaVal = posturaValues.length ? Math.min(...posturaValues) : 0;
  const yDomainPostura: [number, number] =
    minPosturaVal >= 75
      ? [Math.max(0, Math.floor((minPosturaVal - 5) / 5) * 5), 100]
      : [0, 100];

  // Datos Gráfico 2: Producción diaria (maples sanos vs rotos)
  const serieProduccionDiaria = ultimos14.map((p) => {
    const sanos = Number(p.totalHuevos) - Number(p.huevosRotos);
    return {
      fecha: p.fecha,
      label: shortDate(p.fecha),
      sanos,
      rotos: Number(p.huevosRotos),
      maples: Number((sanos / 30).toFixed(1)),
      pctRotura: p.totalHuevos
        ? Number(((p.huevosRotos / p.totalHuevos) * 100).toFixed(2))
        : 0,
    };
  });

  // Datos Gráfico 3: Stock vs Ventas por Talla (maples)
  const tallasChart = TALLA_ORDER.map((t) => {
    const st = stockRows.find((s) => s.tallaId === t);
    const stockMaples = st
      ? Number(((st.maplesDisponibles * 30 + st.huevosSueltos) / 30).toFixed(1))
      : 0;
    const vendidosMaples = detalles
      .filter((d) => d.tallaId === t)
      .reduce(
        (a, d) =>
          a + Number(d.cantidadMaples ?? 0) + Number(d.cantidadSueltos ?? 0) / 30,
        0,
      );
    return {
      talla: t,
      stockMaples,
      vendidosMaples: Number(vendidosMaples.toFixed(1)),
    };
  });

  // Datos Gráfico 4: Flujo de Caja por Fecha + Gastos por Categoría
  const flujoByFechaMap = new Map<string, { fecha: string; label: string; ingresos: number; egresos: number }>();
  for (const m of [...movsCaja].sort((a, b) => a.fecha.localeCompare(b.fecha))) {
    const cur = flujoByFechaMap.get(m.fecha) ?? {
      fecha: m.fecha,
      label: shortDate(m.fecha),
      ingresos: 0,
      egresos: 0,
    };
    if (m.tipo === "INGRESO") cur.ingresos += Number(m.monto);
    else cur.egresos += Number(m.monto);
    flujoByFechaMap.set(m.fecha, cur);
  }
  const serieCaja = Array.from(flujoByFechaMap.values()).slice(-14);

  const gastosPorCategoriaMap = new Map<string, number>();
  let totalEgresosCaja = 0;
  for (const m of movsCaja) {
    if (m.tipo !== "EGRESO") continue;
    const v = Number(m.monto);
    totalEgresosCaja += v;
    const k = m.categoria || "VARIOS";
    gastosPorCategoriaMap.set(k, (gastosPorCategoriaMap.get(k) ?? 0) + v);
  }
  const gastosCategorias = Array.from(gastosPorCategoriaMap.entries())
    .map(([cat, monto]) => ({
      cat,
      label: CATEGORIA_LABEL[cat] ?? cat,
      monto,
      pct: totalEgresosCaja > 0 ? (monto / totalEgresosCaja) * 100 : 0,
    }))
    .sort((a, b) => b.monto - a.monto);

  // Cartera comercial por cliente
  const resumenClientes = clientes.map((c) => {
    const notasCli = notas.filter(
      (n) => n.clienteId === c.id && n.estado !== "ANULADA",
    );
    const comprado = notasCli.reduce((a, n) => a + Number(n.total ?? 0), 0);
    const pagado = notasCli.reduce((a, n) => a + Number(n.pagado ?? 0), 0);
    return {
      ...c,
      remisiones: notasCli.length,
      comprado,
      pagado,
      saldo: Math.max(0, comprado - pagado),
    };
  });

  return (
    <Page
      title="Rendimiento por edad"
      description="Panel ejecutivo de postura, inventario, ventas y flujo de caja. Referencias técnicas Hy-Line Brown, diciembre de 2025."
    >
      <State query={q}>
        {/* 1. KPIs Ejecutivos Principales */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {/* Postura semanal */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-emerald-700" />
                Postura semanal (ave-día)
              </span>
              {deltaPostura !== null && (
                <span
                  className={`inline-flex items-center gap-0.5 text-xs font-semibold px-2 py-0.5 rounded-full ${
                    deltaPostura >= 0
                      ? "bg-emerald-50 text-emerald-800"
                      : "bg-amber-50 text-amber-800"
                  }`}
                >
                  {deltaPostura >= 0 ? (
                    <TrendingUp className="w-3 h-3" />
                  ) : (
                    <TrendingDown className="w-3 h-3" />
                  )}
                  {deltaPostura >= 0 ? "+" : ""}
                  {deltaPostura.toFixed(1)} pts
                </span>
              )}
            </div>
            <div className="flex items-baseline gap-2">
              <p className="text-2xl font-bold text-slate-900">
                {l?.actual?.postura !== null && l?.actual?.postura !== undefined
                  ? `${num(l.actual.postura)}%`
                  : "Sin datos"}
              </p>
              {posturaEnRango !== null && (
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                    posturaEnRango
                      ? "bg-emerald-100 text-emerald-900"
                      : "bg-amber-100 text-amber-900"
                  }`}
                >
                  {posturaEnRango ? "En rango Hy-Line" : "Revisar rango"}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              {l?.referencia?.posturaMin
                ? `Meta edad (${l.edad} sem): ${l.referencia.posturaMin}–${l.referencia.posturaMax}% · ${l.actual.dias}/7 días`
                : "Registra 7 días para comparar semanas"}
            </p>
          </div>

          {/* Producción 14 días */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                <Egg className="w-4 h-4 text-emerald-700" />
                Producción ({ultimos14.length} días)
              </span>
              {pctRotura14 !== null && (
                <span
                  className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                    pctRotura14 <= 1
                      ? "bg-emerald-50 text-emerald-800"
                      : "bg-amber-50 text-amber-800"
                  }`}
                >
                  Rotura {pctRotura14.toFixed(2)}%
                </span>
              )}
            </div>
            <p className="text-2xl font-bold text-slate-900">
              {totalHuevos14 > 0 ? `${intFmt(totalHuevos14)} huevos` : "Sin datos"}
            </p>
            <p className="text-xs text-slate-500">
              {totalHuevos14 > 0
                ? `${intFmt(totalMaples14)} maples · ${num(totalCajas14, 1)} cajas · ${intFmt(totalRotos14)} rotos`
                : "Aún sin recolecciones registradas"}
            </p>
          </div>

          {/* Censo y viabilidad */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                Aves vivas y viabilidad
              </span>
              {viabilidad !== null && (
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                  {viabilidad.toFixed(2)}% vivas
                </span>
              )}
            </div>
            <p className="text-2xl font-bold text-slate-900">
              {intFmt(avesVivasTotal)}{" "}
              <span className="text-sm font-normal text-slate-500">
                / {intFmt(avesInicialesTotal)}
              </span>
            </p>
            <p className="text-xs text-slate-500">
              {avesInicialesTotal - avesVivasTotal} bajas acumuladas ·{" "}
              {bajasSemanaTotal} en la última semana
            </p>
          </div>

          {/* Alimento y cobertura */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                <Wheat className="w-4 h-4 text-amber-600" />
                Alimento en almacén
              </span>
              {data?.coberturaMin !== null && data?.coberturaMin !== undefined && (
                <span
                  className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                    data.coberturaMin < 7
                      ? "bg-amber-100 text-amber-900"
                      : "bg-emerald-50 text-emerald-800"
                  }`}
                >
                  {data.coberturaMin < 7 ? "Reponer pronto" : "Stock saludable"}
                </span>
              )}
            </div>
            <p className="text-2xl font-bold text-slate-900">
              {num(data?.alimentoKg, 0)} kg{" "}
              <span className="text-sm font-normal text-slate-500">
                ({num((data?.alimentoKg ?? 0) / 44, 1)} bolsas)
              </span>
            </p>
            <p className="text-xs text-slate-500">
              {data?.coberturaMin !== null && data?.coberturaMin !== undefined
                ? `Cobertura: ${num(data.coberturaMin)}–${num(data.coberturaMax)} días (${num(data.consumoMin, 0)}–${num(data.consumoMax, 0)} kg/día)`
                : "Sin referencia de consumo"}
            </p>
          </div>

          {/* Ventas y cobranza */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                <ShoppingCart className="w-4 h-4 text-emerald-700" />
                Ventas remitidas y cobranza
              </span>
              {tasaCobranza !== null && (
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800">
                  {tasaCobranza.toFixed(0)}% cobrado
                </span>
              )}
            </div>
            <p className="text-2xl font-bold text-slate-900">
              {moneda(ventasTotales)}
            </p>
            <p className="text-xs text-slate-500">
              Cobrado: {moneda(cobradoTotal)} ·{" "}
              <span
                className={
                  porCobrarTotal > 0 ? "text-amber-700 font-semibold" : ""
                }
              >
                Por cobrar: {moneda(porCobrarTotal)}
              </span>
            </p>
          </div>

          {/* Caja y stock huevos */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                <Wallet className="w-4 h-4 text-emerald-700" />
                Caja chica y stock listo
              </span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-800">
                {num(huevosEnStock / 30, 0)} maples
              </span>
            </div>
            <p className="text-2xl font-bold text-emerald-900">
              {saldoCaja !== null ? moneda(saldoCaja) : "Sin datos"}
            </p>
            <p className="text-xs text-slate-500">
              En almacén: {intFmt(huevosEnStock)} huevos (
              {num(huevosEnStock / 360, 1)} cajas)
              {huevosPendientesClasificar > 0
                ? ` · ${intFmt(huevosPendientesClasificar)} por clasificar`
                : ""}
            </p>
          </div>
        </div>

        {/* 2. Centro de Alertas Operativas */}
        {alertas.length > 0 && (
          <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-slate-900 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                Qué requiere atención hoy
              </h2>
              <span className="text-xs text-slate-500">
                {alertas.length} punto(s) activo(s)
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {alertas.map((a) => (
                <div
                  key={a.id}
                  className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2 ${
                    a.nivel === "amber"
                      ? "bg-amber-50/70 border-amber-200"
                      : a.nivel === "blue"
                        ? "bg-blue-50/60 border-blue-200"
                        : "bg-emerald-50/60 border-emerald-200"
                  }`}
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {a.titulo}
                    </p>
                    <p className="text-xs text-slate-600 mt-1">{a.detalle}</p>
                  </div>
                  <Link
                    to={a.to}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:text-emerald-950"
                  >
                    {a.accion}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Selector de lote */}
        {lotes.length > 1 && (
          <label className="block max-w-md text-sm">
            Analizar lote
            <select
              className="op-input mt-1"
              value={l?.id ?? ""}
              onChange={(e) => setSelected(e.target.value)}
            >
              {lotes.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.galpon} · {x.codigo}
                </option>
              ))}
            </select>
          </label>
        )}

        {/* 3. Gráfico Principal: Curva de Postura vs Estándar Hy-Line Brown */}
        {l && (
          <Panel
            title={`Curva de postura real vs estándar Hy-Line Brown · ${l.galpon} (${l.codigo})`}
          >
            <div className="h-72 sm:h-80 w-full">
              {seriePostura.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={seriePostura}
                    margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="posturaFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#059669" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: "#64748b" }}
                    />
                    <YAxis
                      unit="%"
                      domain={yDomainPostura}
                      tick={{ fontSize: 11, fill: "#64748b" }}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "12px",
                        borderColor: "#e2e8f0",
                        fontSize: "12px",
                      }}
                      formatter={(value: number, name: string) => [
                        `${num(value, 2)}%`,
                        name,
                      ]}
                      labelFormatter={(_label, payload) => {
                        const row = payload?.[0]?.payload;
                        if (!row) return "";
                        const extra = row.totalHuevos
                          ? ` · ${intFmt(row.totalHuevos)} huevos / ${intFmt(row.avesVivas)} aves`
                          : "";
                        return `${row.fecha}${extra}`;
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Area
                      type="monotone"
                      dataKey="postura"
                      name="Postura registrada"
                      stroke="#047857"
                      strokeWidth={2.5}
                      fill="url(#posturaFill)"
                      dot={{ r: 3.5, fill: "#047857" }}
                      activeDot={{ r: 5 }}
                      connectNulls={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="max"
                      name="Hy-Line máximo"
                      stroke="#2563eb"
                      strokeWidth={1.5}
                      dot={false}
                      strokeDasharray="5 5"
                    />
                    <Line
                      type="monotone"
                      dataKey="min"
                      name="Hy-Line mínimo"
                      stroke="#d97706"
                      strokeWidth={1.5}
                      dot={false}
                      strokeDasharray="5 5"
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-sm text-slate-500">
                  Aún no hay recolecciones. Registra producción para ver la
                  curva real comparada con la guía Hy-Line Brown.
                </p>
              )}
            </div>
          </Panel>
        )}

        {/* 4. Gráficos Operativos: Producción Diaria & Demanda vs Stock por Talla */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Panel title="Recolección diaria (huevos sanos vs rotos)">
            <div className="h-64 w-full">
              {serieProduccionDiaria.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={serieProduccionDiaria}
                    margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: "#64748b" }}
                    />
                    <YAxis tick={{ fontSize: 11, fill: "#64748b" }} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "12px",
                        borderColor: "#e2e8f0",
                        fontSize: "12px",
                      }}
                      formatter={(value: number, name: string) => [
                        intFmt(value),
                        name,
                      ]}
                      labelFormatter={(_l, payload) => {
                        const row = payload?.[0]?.payload;
                        return row
                          ? `${row.fecha} · ${row.maples} maples · Rotura ${row.pctRotura}%`
                          : "";
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Bar
                      dataKey="sanos"
                      name="Huevos sanos"
                      fill="#059669"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="rotos"
                      name="Rotos"
                      fill="#f59e0b"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-sm text-slate-500">
                  Sin recolecciones en el período.
                </p>
              )}
            </div>
          </Panel>

          <Panel title="Ventas vs stock en almacén por talla (maples)">
            <div className="h-64 w-full">
              {tallasChart.some((t) => t.stockMaples > 0 || t.vendidosMaples > 0) ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={tallasChart}
                    margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="talla"
                      tick={{ fontSize: 12, fill: "#334155", fontWeight: 600 }}
                    />
                    <YAxis tick={{ fontSize: 11, fill: "#64748b" }} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "12px",
                        borderColor: "#e2e8f0",
                        fontSize: "12px",
                      }}
                      formatter={(value: number, name: string) => [
                        `${num(value, 1)} maples`,
                        name,
                      ]}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Bar
                      dataKey="vendidosMaples"
                      name="Maples vendidos"
                      fill="#047857"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="stockMaples"
                      name="Maples en stock"
                      fill="#3b82f6"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-sm text-slate-500">
                  Clasifica huevos o registra ventas para ver la rotación por talla.
                </p>
              )}
            </div>
          </Panel>
        </div>

        {/* 5. Flujo de Caja + Desglose de Gastos y Comparativa Semanal */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Panel title="Flujo de caja (ingresos vs egresos en Bs)">
            <div className="h-56 w-full">
              {serieCaja.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={serieCaja}
                    margin={{ top: 8, right: 8, left: -8, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: "#64748b" }}
                    />
                    <YAxis tick={{ fontSize: 11, fill: "#64748b" }} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "12px",
                        borderColor: "#e2e8f0",
                        fontSize: "12px",
                      }}
                      formatter={(value: number, name: string) => [
                        moneda(value),
                        name,
                      ]}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Bar
                      dataKey="ingresos"
                      name="Ingresos (Bs)"
                      fill="#10b981"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="egresos"
                      name="Egresos (Bs)"
                      fill="#f43f5e"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-sm text-slate-500">
                  Sin movimientos de caja registrados.
                </p>
              )}
            </div>
            {gastosCategorias.length > 0 && (
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <p className="text-xs font-semibold text-slate-700">
                  Composición de egresos ({moneda(totalEgresosCaja)})
                </p>
                <div className="space-y-1.5">
                  {gastosCategorias.slice(0, 5).map((g) => (
                    <div key={g.cat} className="space-y-0.5">
                      <div className="flex justify-between text-xs text-slate-600">
                        <span>{g.label}</span>
                        <span className="font-medium text-slate-900">
                          {moneda(g.monto)} ({g.pct.toFixed(0)}%)
                        </span>
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 rounded-full"
                          style={{ width: `${Math.min(100, g.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Panel>

          {/* Comparativa Semana Actual vs Semana Previa */}
          {l && (
            <Panel
              title={`Comparativa semanal: ${data?.semana.desde} al ${data?.semana.hasta}`}
            >
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b text-xs text-slate-500">
                      <th className="py-2 pr-3">Indicador</th>
                      <th className="py-2 px-3">Semana previa</th>
                      <th className="py-2 pl-3">Última semana</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="py-2.5 pr-3 text-slate-600">Días registrados</td>
                      <td className="py-2.5 px-3">{l.previo.dias}/7</td>
                      <td className="py-2.5 pl-3 font-semibold text-slate-900">
                        {l.actual.dias}/7
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3 text-slate-600">Huevos totales</td>
                      <td className="py-2.5 px-3">{intFmt(l.previo.huevos)}</td>
                      <td className="py-2.5 pl-3 font-semibold text-slate-900">
                        {intFmt(l.actual.huevos)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3 text-slate-600">Postura ave-día</td>
                      <td className="py-2.5 px-3">
                        {l.previo.postura !== null
                          ? `${num(l.previo.postura)}%`
                          : "Sin datos"}
                      </td>
                      <td className="py-2.5 pl-3 font-semibold text-emerald-800">
                        {l.actual.postura !== null
                          ? `${num(l.actual.postura)}%`
                          : "Sin datos"}
                        {deltaPostura !== null && (
                          <span className="ml-1.5 text-xs font-normal text-slate-500">
                            ({deltaPostura >= 0 ? "+" : ""}
                            {deltaPostura.toFixed(1)} pts)
                          </span>
                        )}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3 text-slate-600">
                        Alimento medido
                      </td>
                      <td className="py-2.5 px-3">
                        {l.previo.alimento !== null
                          ? `${num(l.previo.alimento)} g/ave`
                          : "Sin medición"}
                      </td>
                      <td className="py-2.5 pl-3 font-semibold text-slate-900">
                        {l.actual.alimento !== null
                          ? `${num(l.actual.alimento)} g/ave`
                          : "Sin medición"}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3 text-slate-600">
                        Alimento estimado (ración)
                      </td>
                      <td className="py-2.5 px-3">
                        {l.previo.alimentoEstimado !== null
                          ? `${num(l.previo.alimentoEstimado)} g/ave`
                          : "Sin datos"}
                      </td>
                      <td className="py-2.5 pl-3">
                        {l.actual.alimentoEstimado !== null
                          ? `${num(l.actual.alimentoEstimado)} g/ave`
                          : "Sin datos"}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3 text-slate-600">Agua por ave</td>
                      <td className="py-2.5 px-3">
                        {l.previo.aguaPorAve !== null
                          ? `${num(l.previo.aguaPorAve)} ml/ave`
                          : "Sin datos"}
                      </td>
                      <td className="py-2.5 pl-3 font-semibold text-slate-900">
                        {l.actual.aguaPorAve !== null
                          ? `${num(l.actual.aguaPorAve)} ml/ave`
                          : "Sin datos"}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-slate-500">
                Postura = todos los huevos recolectados ÷ aves vivas de los días
                registrados × 100. Solo se comparan semanas con los siete días
                registrados. No se rellenan días faltantes con cero.
              </p>
            </Panel>
          )}
        </div>

        {/* 6. Cartera Comercial y Cuentas por Cobrar */}
        {resumenClientes.length > 0 && (
          <Panel title="Cartera de clientes y cobranza">
            <Table
              rows={resumenClientes}
              columns={[
                ["Cliente", "nombre"],
                ["Remisiones", "remisiones"],
                ["Total comprado", (r) => moneda(r.comprado)],
                ["Cobrado", (r) => moneda(r.pagado)],
                [
                  "Por cobrar",
                  (r) => (
                    <span
                      className={
                        r.saldo > 0.01
                          ? "font-semibold text-amber-700"
                          : "text-slate-500"
                      }
                    >
                      {moneda(r.saldo)}
                    </span>
                  ),
                ],
                [
                  "Estado",
                  (r) =>
                    r.saldo > 0.01 ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-900">
                        Saldo pendiente
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-900">
                        <CheckCircle2 className="w-3 h-3" />
                        Al día
                      </span>
                    ),
                ],
              ]}
            />
          </Panel>
        )}

        {/* 7. Lotes y Censo */}
        <Panel title="Lotes y censo">
          <Table
            rows={lotes}
            columns={[
              ["Galpón", "galpon"],
              ["Lote", "codigo"],
              [
                "Edad",
                (r) =>
                  r.edad === null ? "Por confirmar" : `${r.edad} semanas`,
              ],
              ["Iniciales", "avesIniciales"],
              ["Vivas", "avesActuales"],
              ["Bajas acumuladas", (r) => r.avesIniciales - r.avesActuales],
              ["Mortalidad acumulada", (r) => num(r.mortalidad, 2) + "%"],
              [
                "Rango de postura actual",
                (r) =>
                  r.referencia?.posturaMin
                    ? `${r.referencia.posturaMin}–${r.referencia.posturaMax}%`
                    : "Sin rango",
              ],
            ]}
          />
        </Panel>

        {/* 8. Consumos diarios por ave */}
        {l && (
          <Panel title="Consumos diarios por ave (últimos registros)">
            <Table
              rows={l.serie.slice(-14).reverse()}
              columns={[
                ["Fecha", "fecha"],
                [
                  "Postura",
                  (r) =>
                    r.postura === null
                      ? "Censo no disponible"
                      : num(r.postura) + "%",
                ],
                [
                  "Alimento medido",
                  (r) =>
                    r.alimento === null
                      ? "Sin medición"
                      : num(r.alimento) + " g/ave/día",
                ],
                [
                  "Agua",
                  (r) =>
                    r.agua === null
                      ? "No registrada"
                      : num(r.agua) + " ml/ave/día",
                ],
                [
                  "Referencia de postura",
                  (r) =>
                    r.min === null
                      ? "Fuera de tabla / crianza"
                      : `${r.min}–${r.max}%`,
                ],
              ]}
            />
          </Panel>
        )}

        {/* 9. Nota metodológica */}
        <Panel title="Cómo interpretar estos datos">
          <p className="text-sm text-slate-600">
            {data?.fuente}. Las tablas cubren las semanas 1–100; fuera de ese
            rango no se extrapola. La guía es una referencia de manejo para
            sistemas convencionales, no una garantía de resultados. Dieta,
            temperatura, sanidad y sistema de alojamiento influyen. La fase de
            alimentación en postura depende de producción y tamaño del huevo; no
            se cambia solo por edad. La cobertura agrupa alimentos y debe
            revisarse por tipo antes de comprar. No se presentan márgenes ni
            ganancias simuladas.
          </p>
        </Panel>
      </State>
    </Page>
  );
}
