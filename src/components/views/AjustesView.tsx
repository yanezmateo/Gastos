"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  Check,
  Copy,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Smartphone,
  Trash2,
  X,
} from "lucide-react";
import { useApp, type TokenMeta } from "@/components/AppContext";
import { FeedbackCard } from "@/components/expenses/FeedbackCard";
import { ScreenshotImportCard } from "@/components/expenses/ScreenshotImportCard";
import { cardItemVariants, staggerContainerVariants } from "@/components/ui/MotionStagger";
import { CategoryIcon } from "@/lib/category-icons";
import { createClient } from "@/lib/supabase/client";
import { formatMoney, getCurrentMonthKey } from "@/lib/formatters";
import type { Currency, RecurringRule } from "@/lib/types";

export function AjustesView() {
  const router = useRouter();
  const {
    summary,
    monthKey,
    refresh,
    clearCache,
    tokenMeta,
    setTokenMeta,
    loadTokenMeta,
  } = useApp();

  // Sueldo
  const [salaryAmount, setSalaryAmount] = useState("");
  const [payDay, setPayDay] = useState("1");
  const [effectiveMonth, setEffectiveMonth] = useState(() => monthKey.slice(0, 7));
  const [savingSalary, setSavingSalary] = useState(false);
  const [salarySavedMsg, setSalarySavedMsg] = useState(false);

  // Nuevo recurrente
  const [recTitle, setRecTitle] = useState("");
  const [recAmount, setRecAmount] = useState("");
  const [recCurrency, setRecCurrency] = useState<Currency>("UYU");
  const [recCategoryId, setRecCategoryId] = useState("");
  const [recDay, setRecDay] = useState("1");
  const [addingRec, setAddingRec] = useState(false);

  // Editar recurrente
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editCurrency, setEditCurrency] = useState<Currency>("UYU");
  const [editDay, setEditDay] = useState("1");
  const [editCategoryId, setEditCategoryId] = useState("");
  const [savingRule, setSavingRule] = useState(false);

  // Nueva categoria
  const [catName, setCatName] = useState("");
  const [catColor, setCatColor] = useState("#5b8c85");

  // Apple Pay Token
  const [rawToken, setRawToken] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<"url" | "token" | null>(null);
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  useEffect(() => {
    if (!summary) return;
    setSalaryAmount(String(summary.salaryUYU || ""));
    setPayDay(String(summary.profile?.salary_pay_day || 1));
    setEffectiveMonth(monthKey.slice(0, 7));
    if (!recCategoryId && summary.categories[0]) {
      setRecCategoryId(summary.categories[0].id);
    }
  }, [summary, monthKey, recCategoryId]);

  useEffect(() => {
    void loadTokenMeta();
  }, [loadTokenMeta]);

  async function handleSaveSalary(e: React.FormEvent) {
    e.preventDefault();
    const numeric = Number(salaryAmount.replace(/\./g, "").replace(",", "."));
    if (!Number.isFinite(numeric) || numeric < 0) return;
    setSavingSalary(true);
    setSalarySavedMsg(false);
    try {
      const effectiveFrom = /^\d{4}-\d{2}$/.test(effectiveMonth)
        ? `${effectiveMonth}-01`
        : getCurrentMonthKey();

      await fetch("/api/salary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: numeric,
          effective_from: effectiveFrom,
          salary_pay_day: Number(payDay) || 1,
        }),
      });
      await refresh({ background: true });
      setSalarySavedMsg(true);
      setTimeout(() => setSalarySavedMsg(false), 2500);
    } finally {
      setSavingSalary(false);
    }
  }

  async function handleAddRecurring(e: React.FormEvent) {
    e.preventDefault();
    const numeric = Number(recAmount.replace(",", "."));
    if (!recTitle.trim() || !Number.isFinite(numeric) || numeric <= 0) return;
    setAddingRec(true);
    try {
      await fetch("/api/recurring", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: recTitle.trim(),
          amount: numeric,
          currency: recCurrency,
          category_id: recCategoryId || null,
          day_of_month: Number(recDay) || 1,
          start_month: monthKey,
        }),
      });
      setRecTitle("");
      setRecAmount("");
      await refresh({ background: true });
    } finally {
      setAddingRec(false);
    }
  }

  async function toggleRecurring(id: string, currentActive: boolean) {
    await fetch(`/api/recurring/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !currentActive }),
    });
    await refresh({ background: true });
  }

  async function deleteRecurring(id: string) {
    await fetch(`/api/recurring/${id}`, { method: "DELETE" });
    if (editingRuleId === id) setEditingRuleId(null);
    await refresh({ background: true });
  }

  function startEditingRule(rule: RecurringRule) {
    setEditingRuleId(rule.id);
    setEditTitle(rule.title);
    setEditAmount(String(rule.amount));
    setEditCurrency(rule.currency);
    setEditDay(String(rule.day_of_month));
    setEditCategoryId(rule.category_id ?? "");
  }

  function cancelEditingRule() {
    setEditingRuleId(null);
  }

  async function handleSaveRule(e: React.FormEvent, ruleId: string) {
    e.preventDefault();
    const numeric = Number(editAmount.replace(",", "."));
    if (!editTitle.trim() || !Number.isFinite(numeric) || numeric <= 0) return;
    setSavingRule(true);
    try {
      await fetch(`/api/recurring/${ruleId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle.trim(),
          amount: numeric,
          currency: editCurrency,
          day_of_month: Number(editDay) || 1,
          category_id: editCategoryId || null,
          sync_month_key: monthKey,
        }),
      });
      setEditingRuleId(null);
      await refresh({ background: true });
    } finally {
      setSavingRule(false);
    }
  }

  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!catName.trim()) return;
    await fetch("/api/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: catName.trim(), color: catColor }),
    });
    setCatName("");
    await refresh({ background: true });
  }

  async function generateNewToken() {
    const res = await fetch("/api/webhook-token", { method: "POST" });
    if (res.ok) {
      const data = (await res.json()) as { token: string; meta: TokenMeta };
      setRawToken(data.token);
      setTokenMeta([data.meta]);
      setTestResult(null);
    }
  }

  async function copyText(text: string, which: "url" | "token") {
    await navigator.clipboard.writeText(text);
    setCopiedKey(which);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  async function sendTestExpense() {
    if (!rawToken) return;
    setTestingWebhook(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/webhooks/apple-pay", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${rawToken}`,
        },
        body: JSON.stringify({
          amount: "150",
          currency: "UYU",
          merchant: "Prueba Apple Pay",
          card: "iPhone Test",
          idempotency_key: `test-${Date.now()}`,
        }),
      });
      if (res.ok) {
        setTestResult("¡Conexión verificada! Ya apareció el gasto de prueba en Inicio.");
        await refresh({ background: true });
      } else {
        setTestResult("No se pudo validar el webhook.");
      }
    } finally {
      setTestingWebhook(false);
    }
  }

  async function handleSignOut() {
    clearCache();
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  if (!summary) return null;

  const webhookUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/webhooks/apple-pay`
      : "/api/webhooks/apple-pay";

  return (
    <motion.div
      variants={staggerContainerVariants}
      initial="hidden"
      animate="visible"
      className="grid grid-cols-1 gap-4 lg:grid-cols-12"
    >
      {/* Columna izquierda: Sueldo + Gastos fijos */}
      <motion.div
        variants={staggerContainerVariants}
        className="space-y-4 lg:col-span-6"
      >
        {/* Sueldo mensual */}
        <motion.section
          variants={cardItemVariants}
          className="rounded-[24px] border border-border bg-surface p-5 md:p-6"
        >
          <h2 className="text-[18px] font-medium text-ink">Sueldo mensual (UYU)</h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Al cambiar el sueldo, se aplica desde el mes que elijas hacia adelante sin tocar meses pasados.
          </p>

          <form onSubmit={handleSaveSalary} className="mt-4 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-ink-muted">
                  Monto ($U)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={salaryAmount}
                  onChange={(e) => setSalaryAmount(e.target.value)}
                  className="tabular-nums w-full rounded-[12px] border border-border bg-surface-subtle px-3.5 py-2.5 text-ink outline-none focus:border-ink"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-muted">
                  Día cobro
                </label>
                <input
                  type="number"
                  min={1}
                  max={28}
                  value={payDay}
                  onChange={(e) => setPayDay(e.target.value)}
                  className="tabular-nums w-full rounded-[12px] border border-border bg-surface-subtle px-3.5 py-2.5 text-ink outline-none focus:border-ink"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-muted">
                  Aplica desde el mes
                </label>
                <input
                  type="month"
                  value={effectiveMonth}
                  onChange={(e) => setEffectiveMonth(e.target.value)}
                  className="tabular-nums rounded-[12px] border border-border bg-surface-subtle px-3 py-2 text-sm text-ink outline-none"
                />
              </div>

              <motion.button
                type="submit"
                whileTap={{ scale: 0.97 }}
                disabled={savingSalary}
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-ink px-5 text-xs font-medium text-white disabled:opacity-60"
              >
                <Check className="h-3.5 w-3.5" />
                {salarySavedMsg ? "Actualizado" : savingSalary ? "Guardando..." : "Guardar sueldo"}
              </motion.button>
            </div>
          </form>
        </motion.section>

        {/* Gastos fijos y suscripciones */}
        <motion.section
          variants={cardItemVariants}
          className="rounded-[24px] border border-border bg-surface p-5 md:p-6"
        >
          <h2 className="text-[18px] font-medium text-ink">Suscripciones y gastos fijos</h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Se generan automáticamente todos los meses (alquiler, HBO, Netflix, psicóloga, medicamentos).
          </p>

          <form onSubmit={handleAddRecurring} className="mt-4 space-y-2.5 rounded-[16px] bg-surface-subtle p-3.5">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                placeholder="Nombre (ej: Max HBO, Psicóloga)"
                value={recTitle}
                onChange={(e) => setRecTitle(e.target.value)}
                className="rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-ink outline-none"
              />
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setRecCurrency((c) => (c === "UYU" ? "USD" : "UYU"))}
                  className="rounded-[10px] border border-border bg-surface px-2.5 py-2 text-xs font-medium text-ink"
                >
                  {recCurrency}
                </button>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="Monto"
                  value={recAmount}
                  onChange={(e) => setRecAmount(e.target.value)}
                  className="tabular-nums min-w-0 flex-1 rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-ink outline-none"
                />
                <input
                  type="number"
                  min={1}
                  max={28}
                  value={recDay}
                  onChange={(e) => setRecDay(e.target.value)}
                  title="Día del mes"
                  className="tabular-nums w-14 rounded-[10px] border border-border bg-surface px-2 py-2 text-center text-sm text-ink outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <select
                value={recCategoryId}
                onChange={(e) => setRecCategoryId(e.target.value)}
                className="min-w-0 flex-1 rounded-[10px] border border-border bg-surface px-3 py-2 text-xs font-medium text-ink outline-none"
              >
                {summary.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={addingRec}
                className="inline-flex h-9 items-center gap-1 rounded-full bg-ink px-4 text-xs font-medium text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Agregar fijo
              </button>
            </div>
          </form>

          <div className="mt-4 divide-y divide-border">
            {summary.recurringRules.length === 0 ? (
              <p className="py-4 text-center text-xs text-ink-muted">
                No tenés gastos recurrentes configurados todavía.
              </p>
            ) : (
              summary.recurringRules.map((rule) =>
                editingRuleId === rule.id ? (
                  <form
                    key={rule.id}
                    onSubmit={(e) => handleSaveRule(e, rule.id)}
                    className="my-2 space-y-2.5 rounded-[16px] bg-surface-subtle p-3.5"
                  >
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        placeholder="Nombre del gasto fijo"
                        className="rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-ink outline-none"
                      />
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setEditCurrency((c) => (c === "UYU" ? "USD" : "UYU"))
                          }
                          className="rounded-[10px] border border-border bg-surface px-2.5 py-2 text-xs font-medium text-ink"
                        >
                          {editCurrency}
                        </button>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={editAmount}
                          onChange={(e) => setEditAmount(e.target.value)}
                          placeholder="Monto"
                          className="tabular-nums min-w-0 flex-1 rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-ink outline-none"
                        />
                        <input
                          type="number"
                          min={1}
                          max={28}
                          value={editDay}
                          onChange={(e) => setEditDay(e.target.value)}
                          title="Día del mes"
                          className="tabular-nums w-14 rounded-[10px] border border-border bg-surface px-2 py-2 text-center text-sm text-ink outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <select
                        value={editCategoryId}
                        onChange={(e) => setEditCategoryId(e.target.value)}
                        className="min-w-0 flex-1 rounded-[10px] border border-border bg-surface px-3 py-2 text-xs font-medium text-ink outline-none"
                      >
                        <option value="">Sin categoría</option>
                        {summary.categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={cancelEditingRule}
                          className="inline-flex h-8 items-center gap-1 rounded-full border border-border bg-surface px-3 text-xs font-medium text-ink-muted hover:text-ink"
                        >
                          <X className="h-3 w-3" />
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          disabled={savingRule}
                          className="inline-flex h-8 items-center gap-1 rounded-full bg-ink px-3.5 text-xs font-medium text-white disabled:opacity-60"
                        >
                          <Check className="h-3 w-3" />
                          {savingRule ? "Guardando..." : "Guardar"}
                        </button>
                      </div>
                    </div>
                  </form>
                ) : (
                  <div key={rule.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className={`truncate text-sm font-medium ${rule.is_active ? "text-ink" : "text-ink-muted line-through"}`}>
                        {rule.title}
                      </p>
                      <p className="tabular-nums text-xs text-ink-muted">
                        Día {rule.day_of_month} · {formatMoney(rule.amount, rule.currency)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleRecurring(rule.id, rule.is_active)}
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                          rule.is_active
                            ? "border-border bg-sage/35 text-ink"
                            : "border-border bg-surface-subtle text-ink-muted"
                        }`}
                      >
                        {rule.is_active ? "Activo" : "Pausado"}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditingRule(rule)}
                        className="p-1 text-ink-muted hover:text-ink"
                        aria-label="Editar recurrente"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteRecurring(rule.id)}
                        className="p-1 text-ink-muted hover:text-ember"
                        aria-label="Eliminar recurrente"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ),
              )
            )}
          </div>
        </motion.section>
      </motion.div>

      {/* Columna derecha: Importar capturas + Apple Pay + Categorías + Cuenta */}
      <motion.div
        variants={staggerContainerVariants}
        className="space-y-4 lg:col-span-6"
      >
        {/* Importar capturas con IA */}
        <motion.section
          variants={cardItemVariants}
          className="rounded-[24px] border border-border bg-surface p-5 md:p-6"
        >
          <ScreenshotImportCard />
        </motion.section>

        {/* Integracion Apple Pay */}
        <motion.section
          variants={cardItemVariants}
          className="rounded-[24px] border border-border bg-surface p-5 md:p-6"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-sage/40 text-ink">
                <Smartphone className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-[18px] font-medium text-ink">Apple Pay automático (iOS)</h2>
                <p className="text-xs text-ink-muted">
                  Registro silencioso en segundo plano desde Atajos
                </p>
              </div>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={generateNewToken}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-3.5 text-xs font-medium text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {tokenMeta.length > 0 ? "Rotar token" : "Generar token"}
            </motion.button>
          </div>

          <div className="mt-4 space-y-2.5 rounded-[16px] bg-surface-subtle p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-ink-muted">Endpoint Webhook:</span>
              <button
                type="button"
                onClick={() => copyText(webhookUrl, "url")}
                className="inline-flex items-center gap-1 text-ios-blue"
              >
                <Copy className="h-3 w-3" />
                {copiedKey === "url" ? "Copiado" : "Copiar URL"}
              </button>
            </div>
            <code className="block truncate rounded-[8px] bg-surface px-2.5 py-1.5 text-[11px] text-ink">
              {webhookUrl}
            </code>

            {rawToken ? (
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-ink">
                    Token nuevo (copialo ahora, no se vuelve a mostrar):
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText(rawToken, "token")}
                    className="inline-flex items-center gap-1 font-medium text-ios-blue"
                  >
                    <Copy className="h-3 w-3" />
                    {copiedKey === "token" ? "Copiado" : "Copiar"}
                  </button>
                </div>
                <code className="block break-all rounded-[8px] bg-surface px-2.5 py-1.5 text-[11px] text-ink">
                  {rawToken}
                </code>
                <button
                  type="button"
                  disabled={testingWebhook}
                  onClick={sendTestExpense}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-medium text-ink hover:border-ink"
                >
                  <Send className="h-3 w-3" />
                  {testingWebhook ? "Enviando prueba..." : "Enviar gasto de prueba ($U 150)"}
                </button>
                {testResult && (
                  <p className="text-xs font-medium text-ink">{testResult}</p>
                )}
              </div>
            ) : tokenMeta[0] ? (
              <p className="pt-1 text-ink-muted">
                Token activo: <code className="text-ink">{tokenMeta[0].token_prefix}••••••••</code>
              </p>
            ) : (
              <p className="pt-1 text-ink-muted">
                Todavía no generaste un token. Tocá &quot;Generar token&quot; arriba.
              </p>
            )}
          </div>

          <ol className="mt-4 space-y-2 text-xs leading-relaxed text-ink-secondary">
            <li>
              1. Abrí <strong>Atajos (Shortcuts)</strong> → tocá <strong>+</strong> → arriba a la derecha tocá <strong>Editar</strong>.
            </li>
            <li>
              2. Tocá el filtro <strong>Automatización</strong> → buscá <strong>Wallet</strong> (<em>&quot;Al realizar un pago sin contacto con mi tarjeta...&quot;</em>) → dejalo en <strong>Cualquier tarjeta</strong>, tocá la flechita <strong>&gt;</strong> y marcá <strong>Ejecutar de inmediato</strong> (desactivá <em>Notificar al ejecutar</em>).
            </li>
            <li>
              3. En <strong>Buscar</strong> agregá la acción <strong>Texto</strong> → tocá adentro e insertá la variable <strong>Cantidad</strong> de Wallet (evita que iOS envíe el monto vacío).
            </li>
            <li>
              4. Agregá <strong>Obtener contenido de URL</strong> → pegá la <strong>URL del webhook</strong> de arriba → tocá <strong>&gt;</strong> y dejá <strong>Método: POST</strong>, <strong>Encabezados:</strong> vacío, y <strong>Solicitar cuerpo: JSON</strong>.
            </li>
            <li>
              5. Tocá <strong>+ Agregar nuevo campo</strong> (tipo <strong>Texto</strong>) 4 veces con estas claves exactas en minúsculas:
              <ul className="mt-1 space-y-0.5 pl-3 text-[11px] text-ink-muted">
                <li>• <code>token</code> → tu token secreto de arriba</li>
                <li>• <code>amount</code> → variable <strong>Texto</strong> (del paso 3)</li>
                <li>• <code>merchant</code> → variable <strong>Comercio</strong> de Wallet</li>
                <li>• <code>card</code> → variable <strong>Tarjeta o pase</strong> de Wallet</li>
              </ul>
            </li>
            <li>
              6. Renombralo arriba a <strong>Gastos Apple Pay</strong> y salí con <strong>&lt;</strong> (se guarda solo).
            </li>
          </ol>
        </motion.section>

        {/* Categorias */}
        <motion.section
          variants={cardItemVariants}
          className="rounded-[24px] border border-border bg-surface p-5 md:p-6"
        >
          <h2 className="text-[18px] font-medium text-ink">Categorías</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {summary.categories.map((cat) => (
              <span
                key={cat.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-subtle px-3 py-1 text-xs font-medium text-ink"
              >
                <span
                  className="shrink-0"
                  style={{ color: cat.color }}
                >
                  <CategoryIcon category={cat} className="h-3.5 w-3.5" />
                </span>
                {cat.name}
              </span>
            ))}
          </div>

          <form onSubmit={handleAddCategory} className="mt-4 flex items-center gap-2">
            <input
              type="color"
              value={catColor}
              onChange={(e) => setCatColor(e.target.value)}
              className="h-10 w-10 cursor-pointer rounded-[10px] border border-border bg-surface p-1"
              aria-label="Color"
            />
            <input
              type="text"
              placeholder="Nueva categoría..."
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              className="min-w-0 flex-1 rounded-[12px] border border-border bg-surface-subtle px-3.5 py-2 text-sm text-ink outline-none"
            />
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-1 rounded-full border border-border bg-surface px-4 text-xs font-medium text-ink hover:border-ink"
            >
              <Plus className="h-3.5 w-3.5" />
              Crear
            </button>
          </form>
        </motion.section>

        {/* Comentarios y reportes */}
        <motion.section
          variants={cardItemVariants}
          className="rounded-[24px] border border-border bg-surface p-5 md:p-6"
        >
          <FeedbackCard />
        </motion.section>

        {/* Sesion */}
        <motion.section
          variants={cardItemVariants}
          className="flex items-center justify-between rounded-[24px] border border-border bg-surface p-5"
        >
          <div>
            <p className="text-sm font-medium text-ink">
              {summary.profile?.display_name || "Tu cuenta"}
            </p>
            <p className="text-xs text-ink-muted">Sesión persistente activa en este dispositivo</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-xs font-medium text-ember hover:bg-ember/10"
          >
            <LogOut className="h-3.5 w-3.5" />
            Cerrar sesión
          </button>
        </motion.section>
      </motion.div>
    </motion.div>
  );
}
