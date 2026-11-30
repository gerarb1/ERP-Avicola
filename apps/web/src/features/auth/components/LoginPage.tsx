import React, { useEffect, useState } from "react";
import { apiClient } from "@/lib/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuthStore } from "../auth-store";
import { Button } from "@/shared/components/ui/Button";
import {
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  Egg,
  Package,
  ChartNoAxesCombined,
} from "lucide-react";
import type { DemoRole } from "@/lib/demo-engine";

const DEMO_CREDENTIALS: Record<string, { password: string; role: DemoRole }> = {
  "admin@altalaestancia.com": {
    password: "DemoAdmin2026!",
    role: "administrador",
  },
  "galpon@altalaestancia.com": {
    password: "DemoGalpon2026!",
    role: "encargado_galpon",
  },
  "almacen@altalaestancia.com": {
    password: "DemoAlmacen2026!",
    role: "encargado_almacen",
  },
};

export function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const login = useAuthStore((s) => s.login);
  const enterDemo = useAuthStore((s) => s.enterDemo);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const cache = useQueryClient();

  const startDemo = (role: DemoRole) => {
    cache.clear();
    enterDemo(role);
    if (role === "administrador") navigate("/bi");
    else if (role === "encargado_galpon") navigate("/produccion");
    else navigate("/inventario");
  };

  useEffect(() => {
    const demoParam = searchParams.get("demo");
    if (!demoParam) return;
    if (demoParam === "galpon") startDemo("encargado_galpon");
    else if (demoParam === "almacen") startDemo("encargado_almacen");
    else startDemo("administrador");
  }, [searchParams]);
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    const demoMatch = DEMO_CREDENTIALS[email.trim().toLowerCase()];
    if (demoMatch && password === demoMatch.password) {
      startDemo(demoMatch.role);
      setLoading(false);
      return;
    }
    try {
      const result = await apiClient<{
        data: {
          token: string;
          userId: string;
          userName: string;
          userRole: string;
          cambiarPassword: boolean;
        };
      }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      cache.clear();
      login(result.data);
      navigate("/");
    } catch (error) {
      setErrorMsg((error as Error).message);
    } finally {
      setLoading(false);
    }
  };
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center py-8 sm:py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center space-y-2">
        <img
          src="/pwa-192x192.png"
          alt="Agro Insight"
          className="w-16 h-16 rounded-2xl mx-auto shadow-md object-contain"
        />
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Agro Insight
        </h1>
        <p className="text-xs text-slate-500">
          Alta La Estancia · Gestión y Analítica Avícola
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-6 sm:py-8 px-5 sm:px-8 shadow-sm border border-slate-200 rounded-2xl space-y-6">
          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Correo Electrónico
              </label>
              <div className="relative">
                <input
                  id="login-email"
                  autoComplete="username"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="usuario@altalaestancia.com"
                  className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                  required
                />
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Contraseña
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  autoComplete="current-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                  required
                />
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              </div>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white font-medium rounded-xl text-xs sm:text-sm shadow-xs transition-colors"
            >
              {loading ? "Accediendo..." : "Iniciar Sesión"}
            </Button>
          </form>

          <Link
            to="/recuperar-cuenta"
            className="block text-sm text-emerald-800 underline"
          >
            Olvidé mi contraseña
          </Link>
          <p className="text-xs text-slate-500">
            Ingresa con la cuenta asignada por administración. Tu perfil
            determina las operaciones disponibles.
          </p>
        </div>

        <div className="mt-4 bg-gradient-to-br from-emerald-50 to-white p-5 shadow-sm border border-emerald-200/80 rounded-2xl space-y-3">
          <div className="flex items-start gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-100 text-emerald-800 shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Demostración interactiva · 2 semanas de uso
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Explora la granja con 2,500 aves Hy-Line Brown, 14 días de
                postura, clasificación por tallas, remisiones, caja y dashboard
                completo sin afectar datos reales.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => startDemo("administrador")}
            className="w-full py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-xl text-xs sm:text-sm shadow-xs transition-colors flex items-center justify-center gap-2"
          >
            <ChartNoAxesCombined className="w-4 h-4" />
            Ver Demo Completa (Dashboard Administración)
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => startDemo("encargado_galpon")}
              className="py-2 px-3 bg-white hover:bg-emerald-50 text-emerald-900 border border-emerald-200 font-medium rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5"
            >
              <Egg className="w-3.5 h-3.5 text-emerald-700" />
              Vista Galpón
            </button>
            <button
              type="button"
              onClick={() => startDemo("encargado_almacen")}
              className="py-2 px-3 bg-white hover:bg-emerald-50 text-emerald-900 border border-emerald-200 font-medium rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5"
            >
              <Package className="w-3.5 h-3.5 text-emerald-700" />
              Vista Almacén
            </button>
          </div>
        </div>

        <div className="text-center mt-4 flex items-center justify-center gap-1.5 text-xs text-slate-400">
          <ShieldCheck className="w-4 h-4 text-emerald-700" />
          <span>Sesiones de 8 horas · Permisos por perfil</span>
        </div>
      </div>
    </div>
  );
}
