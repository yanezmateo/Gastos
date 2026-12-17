"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { ArrowRight, CheckCircle2, Wallet } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function RegisterPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 6) {
      setError("Usá una contraseña de al menos 6 caracteres.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const supabase = createClient();
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            display_name: displayName.trim() || email.trim().split("@")[0],
          },
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      if (data.session) {
        router.replace("/onboarding");
        router.refresh();
      } else {
        setPendingConfirm(true);
      }
    } catch {
      setError("No se pudo crear la cuenta.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-canvas px-4 py-10">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 340, damping: 30 }}
        className="w-full max-w-md rounded-[24px] border border-border bg-surface p-7"
      >
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-ink text-white">
            <Wallet className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-[24px] font-normal tracking-[-0.02em] text-ink">
              Crear cuenta
            </h1>
            <p className="text-sm text-ink-muted">Cada usuario tiene sus gastos separados</p>
          </div>
        </div>

        {pendingConfirm ? (
          <div className="space-y-4 rounded-[16px] bg-sage/25 p-4 text-sm text-ink">
            <div className="flex items-center gap-2 font-medium">
              <CheckCircle2 className="h-5 w-5 text-ink" />
              Revisá tu correo
            </div>
            <p className="text-ink-secondary">
              Te enviamos un link de confirmación a <strong>{email}</strong>. Apenas lo confirmes ya podés iniciar sesión.
            </p>
            <Link
              href="/login"
              className="inline-flex h-11 w-full items-center justify-center rounded-full bg-ink px-5 text-sm font-medium text-white"
            >
              Ir a iniciar sesión
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-muted">
                Nombre
              </label>
              <input
                type="text"
                required
                placeholder="Ej: Sofi"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-[12px] border border-border bg-surface-subtle px-3.5 py-3 text-ink outline-none focus:border-ink"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-muted">
                Email
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                placeholder="tu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-[12px] border border-border bg-surface-subtle px-3.5 py-3 text-ink outline-none focus:border-ink"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-muted">
                Contraseña (mín. 6 caracteres)
              </label>
              <input
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-[12px] border border-border bg-surface-subtle px-3.5 py-3 text-ink outline-none focus:border-ink"
              />
            </div>

            {error && (
              <p className="rounded-[12px] bg-ember/10 px-3.5 py-2.5 text-xs font-medium text-ember">
                {error}
              </p>
            )}

            <motion.button
              type="submit"
              whileTap={{ scale: 0.98 }}
              disabled={loading}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink px-6 text-[15px] font-medium text-white disabled:opacity-60"
            >
              {loading ? "Creando..." : "Empezar configuración"}
              <ArrowRight className="h-4 w-4" />
            </motion.button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-ink-muted">
          ¿Ya tenés cuenta?{" "}
          <Link href="/login" className="font-medium text-ios-blue hover:underline">
            Iniciar sesión
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
