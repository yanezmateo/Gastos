"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { ArrowRight, Wallet } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (authError) {
        setError("Email o contraseña incorrectos.");
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setError("No se pudo iniciar sesión. Intentá de nuevo.");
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
              Gastos
            </h1>
            <p className="text-sm text-ink-muted">Entrá una vez y queda guardada en tu dispositivo</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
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
              Contraseña
            </label>
            <input
              type="password"
              required
              autoComplete="current-password"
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
            {loading ? "Entrando..." : "Entrar"}
            <ArrowRight className="h-4 w-4" />
          </motion.button>
        </form>

        <p className="mt-6 text-center text-sm text-ink-muted">
          ¿Primera vez?{" "}
          <Link href="/register" className="font-medium text-ios-blue hover:underline">
            Crear cuenta
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
