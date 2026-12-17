"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, Check, Copy, Plus, Smartphone, Sparkles, Trash2 } from "lucide-react";
import type { Currency } from "@/lib/types";

interface FixedDraft {
  id: string;
  title: string;
  amount: string;
  currency: Currency;
  categorySlug: string;
  dayOfMonth: number;
}

const SUBSCRIPTION_PRESETS: Array<{ title: string; currency: Currency }> = [
  { title: "Netflix", currency: "USD" },
  { title: "Max (HBO)", currency: "UYU" },
  { title: "Spotify", currency: "USD" },
  { title: "iCloud+", currency: "USD" },
  { title: "YouTube Premium", currency: "USD" },
  { title: "Disney+", currency: "UYU" },
  { title: "Gimnasio", currency: "UYU" },
];

const FIXED_PRESETS: Array<{ title: string; categorySlug: string; currency: Currency }> = [
  { title: "Psicóloga / Terapia", categorySlug: "salud", currency: "UYU" },
  { title: "Medicamentos", categorySlug: "salud", currency: "UYU" },
  { title: "Plan celular", categorySlug: "hogar", currency: "UYU" },
  { title: "Internet / Antel", categorySlug: "hogar", currency: "UYU" },
  { title: "Transporte / STM", categorySlug: "transporte", currency: "UYU" },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);

  // Paso 1: Sueldo
  const [salary, setSalary] = useState("");
  const [payDay, setPayDay] = useState("1");

  // Paso 2: Alquiler / Vivienda
  const [hasRent, setHasRent] = useState<boolean>(false);
  const [rentTitle, setRentTitle] = useState("Alquiler");
  const [rentAmount, setRentAmount] = useState("");
  const [rentCurrency, setRentCurrency] = useState<Currency>("UYU");
  const [rentDay, setRentDay] = useState("5");

  // Paso 3: Suscripciones
  const [subs, setSubs] = useState<FixedDraft[]>([]);
  const [customSubTitle, setCustomSubTitle] = useState("");

  // Paso 4: Otros gastos fijos no-NFC
  const [others, setOthers] = useState<FixedDraft[]>([]);
  const [customOtherTitle, setCustomOtherTitle] = useState("");

  // Paso 5: Apple Pay token opcional
  const [token, setToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function togglePreset(
    list: FixedDraft[],
    setList: React.Dispatch<React.SetStateAction<FixedDraft[]>>,
    title: string,
    currency: Currency,
    categorySlug: string,
  ) {
    const exists = list.find((item) => item.title === title);
    if (exists) {
      setList(list.filter((item) => item.title !== title));
    } else {
      setList([
        ...list,
        {
          id: `${title}-${Date.now()}`,
          title,
          amount: "",
          currency,
          categorySlug,
          dayOfMonth: 1,
        },
      ]);
    }
  }

  function updateDraft(
    setList: React.Dispatch<React.SetStateAction<FixedDraft[]>>,
    id: string,
    patch: Partial<FixedDraft>,
  ) {
    setList((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  async function generateTokenNow() {
    const res = await fetch("/api/webhook-token", { method: "POST" });
    if (res.ok) {
      const data = (await res.json()) as { token?: string };
      if (data.token) setToken(data.token);
    }
  }

  async function copyToken() {
    if (!token) return;
    await navigator.clipboard.writeText(token);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function finishOnboarding() {
    const numericSalary = Number(salary.replace(/\./g, "").replace(",", "."));
    if (!Number.isFinite(numericSalary) || numericSalary < 0) {
      setError("Ingresá tu sueldo mensual en UYU para continuar (puede ser 0 si querés).");
      setStep(1);
      return;
    }

    setSaving(true);
    setError(null);

    const recurringItems = [
      ...(hasRent && Number(rentAmount.replace(",", ".")) > 0
        ? [
            {
              title: rentTitle.trim() || "Alquiler",
              amount: Number(rentAmount.replace(",", ".")),
              currency: rentCurrency,
              categorySlug: "hogar",
              dayOfMonth: Number(rentDay) || 5,
            },
          ]
        : []),
      ...subs
        .filter((s) => Number(s.amount.replace(",", ".")) > 0)
        .map((s) => ({
          title: s.title,
          amount: Number(s.amount.replace(",", ".")),
          currency: s.currency,
          categorySlug: s.categorySlug,
          dayOfMonth: s.dayOfMonth,
        })),
      ...others
        .filter((o) => Number(o.amount.replace(",", ".")) > 0)
        .map((o) => ({
          title: o.title,
          amount: Number(o.amount.replace(",", ".")),
          currency: o.currency,
          categorySlug: o.categorySlug,
          dayOfMonth: o.dayOfMonth,
        })),
    ];

    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          salaryUYU: numericSalary || 0,
          salaryPayDay: Number(payDay) || 1,
          recurringItems,
        }),
      });

      if (!res.ok) {
        const j = (await res.json()) as { error?: string };
        throw new Error(j.error || "Error al guardar calibración");
      }

      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado");
      setSaving(false);
    }
  }

  return (
    <div className="min-h-dvh bg-canvas px-4 pb-12 pt-[calc(24px+env(safe-area-inset-top,0px))]">
      <div className="mx-auto max-w-lg">
        {/* Progreso minimalista */}
        <div className="mb-6">
          <div className="mb-2 flex items-center justify-between text-xs font-medium text-ink-muted">
            <span>Calibración inicial</span>
            <span className="tabular-nums">Paso {step} de 5</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-border">
            <motion.div
              className="h-full rounded-full bg-ink"
              animate={{ width: `${(step / 5) * 100}%` }}
              transition={{ type: "spring", stiffness: 320, damping: 30 }}
            />
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -14 }}
            transition={{ type: "spring", stiffness: 340, damping: 30 }}
            className="rounded-[24px] border border-border bg-surface p-6"
          >
            {step === 1 && (
              <div className="space-y-5">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-sage/40 px-3 py-1 text-xs font-medium text-ink">
                    <Sparkles className="h-3.5 w-3.5" />
                    Automático todos los meses
                  </span>
                  <h1 className="mt-3 text-[26px] font-normal tracking-[-0.02em] text-ink">
                    ¿Cuánto cobrás por mes?
                  </h1>
                  <p className="mt-1 text-sm text-ink-muted">
                    Lo acreditamos automáticamente cada mes. Si más adelante cambia, lo editás sin alterar meses anteriores.
                  </p>
                </div>

                <div className="rounded-[16px] bg-surface-subtle p-4">
                  <label className="block text-xs font-medium text-ink-muted">
                    Sueldo mensual en Pesos Uruguayos (UYU)
                  </label>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-2xl text-ink-muted">$U</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="45000"
                      value={salary}
                      onChange={(e) => setSalary(e.target.value)}
                      className="tabular-nums w-full bg-transparent text-[34px] font-normal tracking-[-0.02em] text-ink outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-ink-muted">
                    ¿Qué día del mes solés cobrar?
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={28}
                    value={payDay}
                    onChange={(e) => setPayDay(e.target.value)}
                    className="tabular-nums w-28 rounded-[12px] border border-border bg-surface-subtle px-3.5 py-2.5 text-ink outline-none focus:border-ink"
                  />
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-[24px] font-normal tracking-[-0.02em] text-ink">
                    ¿Pagás alquiler o gastos comunes?
                  </h2>
                  <p className="mt-1 text-sm text-ink-muted">
                    Al ser un pago fijo que no pasa por Apple Pay, la app lo deja agendado todos los meses.
                  </p>
                </div>

                <div className="flex gap-2">
                  {[
                    { val: true, label: "Sí, tengo vivienda fija" },
                    { val: false, label: "No por ahora" },
                  ].map((opt) => (
                    <button
                      key={String(opt.val)}
                      type="button"
                      onClick={() => setHasRent(opt.val)}
                      className={`flex-1 rounded-[14px] border px-4 py-3 text-sm font-medium transition-colors ${
                        hasRent === opt.val
                          ? "border-ink bg-ink text-white"
                          : "border-border bg-surface-subtle text-ink"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {hasRent && (
                  <div className="space-y-3 rounded-[16px] bg-ivory/70 p-4">
                    <input
                      type="text"
                      value={rentTitle}
                      onChange={(e) => setRentTitle(e.target.value)}
                      placeholder="Ej: Alquiler + Gastos comunes"
                      className="w-full rounded-[12px] border border-border bg-surface px-3.5 py-2.5 text-ink outline-none"
                    />
                    <div className="flex gap-2">
                      <div className="flex rounded-[12px] border border-border bg-surface p-1">
                        {(["UYU", "USD"] as const).map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setRentCurrency(c)}
                            className={`rounded-[8px] px-2.5 py-1 text-xs font-medium ${
                              rentCurrency === c ? "bg-ink text-white" : "text-ink-muted"
                            }`}
                          >
                            {c}
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        inputMode="decimal"
                        placeholder="Monto"
                        value={rentAmount}
                        onChange={(e) => setRentAmount(e.target.value)}
                        className="tabular-nums flex-1 rounded-[12px] border border-border bg-surface px-3.5 py-2.5 text-ink outline-none"
                      />
                      <input
                        type="number"
                        min={1}
                        max={28}
                        value={rentDay}
                        onChange={(e) => setRentDay(e.target.value)}
                        title="Día del mes"
                        className="tabular-nums w-16 rounded-[12px] border border-border bg-surface px-2.5 py-2.5 text-center text-ink outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-[24px] font-normal tracking-[-0.02em] text-ink">
                    ¿Pagás alguna suscripción?
                  </h2>
                  <p className="mt-1 text-sm text-ink-muted">
                    Tocá las que tengas (en USD o UYU) para cargarlas automático cada mes.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {SUBSCRIPTION_PRESETS.map((preset) => {
                    const active = subs.some((s) => s.title === preset.title);
                    return (
                      <button
                        key={preset.title}
                        type="button"
                        onClick={() =>
                          togglePreset(subs, setSubs, preset.title, preset.currency, "suscripciones")
                        }
                        className={`rounded-full border px-3.5 py-2 text-xs font-medium transition-colors ${
                          active
                            ? "border-ink bg-ink text-white"
                            : "border-border bg-surface-subtle text-ink"
                        }`}
                      >
                        {active ? "✓ " : "+ "}
                        {preset.title}
                      </button>
                    );
                  })}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Agregar otra suscripción..."
                    value={customSubTitle}
                    onChange={(e) => setCustomSubTitle(e.target.value)}
                    className="flex-1 rounded-[12px] border border-border bg-surface-subtle px-3.5 py-2 text-sm text-ink outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!customSubTitle.trim()) return;
                      togglePreset(subs, setSubs, customSubTitle.trim(), "USD", "suscripciones");
                      setCustomSubTitle("");
                    }}
                    className="flex items-center gap-1 rounded-[12px] border border-border bg-surface px-3.5 py-2 text-xs font-medium text-ink"
                  >
                    <Plus className="h-3.5 w-3.5" /> Agregar
                  </button>
                </div>

                {subs.length > 0 && (
                  <div className="space-y-2 pt-1">
                    {subs.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-2 rounded-[14px] border border-border bg-surface-subtle p-2.5"
                      >
                        <span className="min-w-0 flex-1 truncate pl-1 text-sm font-medium text-ink">
                          {item.title}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft(setSubs, item.id, {
                              currency: item.currency === "USD" ? "UYU" : "USD",
                            })
                          }
                          className="rounded-[8px] border border-border bg-surface px-2 py-1 text-xs font-medium text-ink"
                        >
                          {item.currency}
                        </button>
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder="Monto"
                          value={item.amount}
                          onChange={(e) =>
                            updateDraft(setSubs, item.id, { amount: e.target.value })
                          }
                          className="tabular-nums w-24 rounded-[8px] border border-border bg-surface px-2.5 py-1 text-right text-sm text-ink outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setSubs((p) => p.filter((x) => x.id !== item.id))}
                          className="p-1 text-ink-muted hover:text-ember"
                          aria-label="Quitar"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-[24px] font-normal tracking-[-0.02em] text-ink">
                    Otros gastos fijos mensuales
                  </h2>
                  <p className="mt-1 text-sm text-ink-muted">
                    Ejemplos que no pasan por Apple Pay: psicóloga, medicamentos, internet o celular.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {FIXED_PRESETS.map((preset) => {
                    const active = others.some((s) => s.title === preset.title);
                    return (
                      <button
                        key={preset.title}
                        type="button"
                        onClick={() =>
                          togglePreset(others, setOthers, preset.title, preset.currency, preset.categorySlug)
                        }
                        className={`rounded-full border px-3.5 py-2 text-xs font-medium transition-colors ${
                          active
                            ? "border-ink bg-ink text-white"
                            : "border-border bg-surface-subtle text-ink"
                        }`}
                      >
                        {active ? "✓ " : "+ "}
                        {preset.title}
                      </button>
                    );
                  })}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Agregar otro gasto fijo..."
                    value={customOtherTitle}
                    onChange={(e) => setCustomOtherTitle(e.target.value)}
                    className="flex-1 rounded-[12px] border border-border bg-surface-subtle px-3.5 py-2 text-sm text-ink outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!customOtherTitle.trim()) return;
                      togglePreset(others, setOthers, customOtherTitle.trim(), "UYU", "otros");
                      setCustomOtherTitle("");
                    }}
                    className="flex items-center gap-1 rounded-[12px] border border-border bg-surface px-3.5 py-2 text-xs font-medium text-ink"
                  >
                    <Plus className="h-3.5 w-3.5" /> Agregar
                  </button>
                </div>

                {others.length > 0 && (
                  <div className="space-y-2 pt-1">
                    {others.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-2 rounded-[14px] border border-border bg-surface-subtle p-2.5"
                      >
                        <span className="min-w-0 flex-1 truncate pl-1 text-sm font-medium text-ink">
                          {item.title}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft(setOthers, item.id, {
                              currency: item.currency === "USD" ? "UYU" : "USD",
                            })
                          }
                          className="rounded-[8px] border border-border bg-surface px-2 py-1 text-xs font-medium text-ink"
                        >
                          {item.currency}
                        </button>
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder="Monto"
                          value={item.amount}
                          onChange={(e) =>
                            updateDraft(setOthers, item.id, { amount: e.target.value })
                          }
                          className="tabular-nums w-24 rounded-[8px] border border-border bg-surface px-2.5 py-1 text-right text-sm text-ink outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setOthers((p) => p.filter((x) => x.id !== item.id))}
                          className="p-1 text-ink-muted hover:text-ember"
                          aria-label="Quitar"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {step === 5 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-sage/40 text-ink">
                    <Smartphone className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-[22px] font-normal tracking-[-0.02em] text-ink">
                      Conectar Apple Pay
                    </h2>
                    <p className="text-xs text-ink-muted">Opcional — también podés hacerlo después en Ajustes</p>
                  </div>
                </div>

                {!token ? (
                  <button
                    type="button"
                    onClick={generateTokenNow}
                    className="w-full rounded-[14px] border border-border bg-surface-subtle px-4 py-3 text-sm font-medium text-ink hover:bg-ivory/60"
                  >
                    Generar mi token personal ahora
                  </button>
                ) : (
                  <div className="space-y-2 rounded-[16px] bg-surface-subtle p-3.5">
                    <p className="text-xs font-medium text-ink-muted">
                      Tu token secreto para el Atajo de iOS:
                    </p>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 truncate rounded-[8px] bg-surface px-2.5 py-1.5 text-xs text-ink">
                        {token}
                      </code>
                      <button
                        type="button"
                        onClick={copyToken}
                        className="inline-flex items-center gap-1 rounded-full bg-ink px-3 py-1.5 text-xs font-medium text-white"
                      >
                        <Copy className="h-3 w-3" />
                        {copied ? "Copiado" : "Copiar"}
                      </button>
                    </div>
                  </div>
                )}

                <ol className="space-y-1.5 rounded-[16px] border border-border bg-surface p-3.5 text-xs leading-relaxed text-ink-secondary">
                  <li>1. Abrí <strong>Atajos</strong> → <strong>+</strong> → <strong>Editar</strong> → filtro <strong>Automatización</strong> → <strong>Wallet</strong> (<em>Cualquier tarjeta</em>, <strong>Ejecutar de inmediato</strong>).</li>
                  <li>2. Agregá <strong>Texto</strong> con la variable <strong>Cantidad</strong> de Wallet.</li>
                  <li>3. Agregá <strong>Obtener contenido de URL</strong> (<code>POST</code>, <strong>Solicitar cuerpo: JSON</strong>) apuntando al webhook de <em>Ajustes</em> con los campos <code>token</code>, <code>amount</code> (<em>Texto</em>), <code>merchant</code> (<em>Comercio</em>) y <code>card</code> (<em>Tarjeta o pase</em>).</li>
                </ol>
              </div>
            )}

            {error && (
              <p className="mt-4 rounded-[12px] bg-ember/10 px-3.5 py-2 text-xs font-medium text-ember">
                {error}
              </p>
            )}

            {/* Navegacion entre pasos */}
            <div className="mt-6 flex items-center justify-between gap-3">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => s - 1)}
                  className="inline-flex h-11 items-center gap-1.5 rounded-full border border-border px-4 text-sm font-medium text-ink"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Atrás
                </button>
              ) : (
                <div />
              )}

              {step < 5 ? (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setStep((s) => s + 1)}
                  className="inline-flex h-11 items-center gap-1.5 rounded-full bg-ink px-6 text-sm font-medium text-white"
                >
                  Siguiente
                  <ArrowRight className="h-4 w-4" />
                </motion.button>
              ) : (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  disabled={saving}
                  onClick={finishOnboarding}
                  className="inline-flex h-11 items-center gap-1.5 rounded-full bg-ink px-6 text-sm font-medium text-white disabled:opacity-60"
                >
                  <Check className="h-4 w-4" />
                  {saving ? "Preparando..." : "Empezar a usar Gastos"}
                </motion.button>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
