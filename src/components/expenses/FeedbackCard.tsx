"use client";

import React, { useRef, useState } from "react";
import { motion } from "motion/react";
import { Check, Loader2, MessageSquare, Paperclip, Send, X } from "lucide-react";

type FeedbackCategory = "sugerencia" | "error" | "otro";

interface FeedbackImage {
  id: string;
  name: string;
  dataUrl: string;
}

const MAX_SCREENSHOTS = 3;

async function compressScreenshot(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("No se pudo leer la imagen"));
      el.src = objectUrl;
    });

    const maxWidth = 1200;
    const maxHeight = 2000;
    const scale = Math.min(1, maxWidth / img.width, maxHeight / img.height);
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("No se pudo procesar la imagen");
    ctx.drawImage(img, 0, 0, width, height);

    return canvas.toDataURL("image/jpeg", 0.8);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function FeedbackCard() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [category, setCategory] = useState<FeedbackCategory>("sugerencia");
  const [message, setMessage] = useState("");
  const [screenshots, setScreenshots] = useState<FeedbackImage[]>([]);
  const [sending, setSending] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [sentResult, setSentResult] = useState<{ emailed: boolean } | null>(null);

  async function handleSelectFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    setErrMsg(null);
    setSentResult(null);

    const slots = Math.max(0, MAX_SCREENSHOTS - screenshots.length);
    const toProcess = files.slice(0, slots);
    if (toProcess.length === 0) {
      setErrMsg(`Podés adjuntar hasta ${MAX_SCREENSHOTS} capturas.`);
      return;
    }

    try {
      const compressed = await Promise.all(
        toProcess.map(async (file, idx) => ({
          id: `${Date.now()}-${idx}-${file.name}`,
          name: file.name || `captura-${idx + 1}.jpg`,
          dataUrl: await compressScreenshot(file),
        })),
      );
      setScreenshots((prev) => [...prev, ...compressed].slice(0, MAX_SCREENSHOTS));
    } catch {
      setErrMsg("No pudimos procesar alguna de las capturas.");
    }
  }

  function removeScreenshot(id: string) {
    setScreenshots((prev) => prev.filter((s) => s.id !== id));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim() || sending) return;

    setSending(true);
    setErrMsg(null);
    setSentResult(null);

    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          message: message.trim(),
          screenshots: screenshots.map((s) => ({ name: s.name, dataUrl: s.dataUrl })),
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        emailed?: boolean;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        throw new Error(data.error || "No se pudo enviar el comentario.");
      }

      setMessage("");
      setScreenshots([]);
      setSentResult({ emailed: Boolean(data.emailed) });
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Error al enviar");
    } finally {
      setSending(false);
    }
  }

  return (
    <div>
      <div className="flex items-center gap-2.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-surface-subtle text-ink">
          <MessageSquare className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-[18px] font-medium text-ink">Comentarios y reportes</h2>
          <p className="text-xs text-ink-muted">
            Reportá un error o dejá una sugerencia con capturas
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        {/* Tipo */}
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { value: "sugerencia", label: "Sugerencia" },
              { value: "error", label: "Error" },
              { value: "otro", label: "Otro" },
            ] as const
          ).map((opt) => {
            const active = category === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setCategory(opt.value)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "border-ink bg-ink text-white"
                    : "border-border bg-surface-subtle text-ink-secondary hover:text-ink"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Texto */}
        <textarea
          rows={3}
          placeholder="Contame qué pasó, qué cambiarías o qué idea tenés para la app..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="w-full resize-none rounded-[14px] border border-border bg-surface-subtle px-3.5 py-2.5 text-sm text-ink outline-none focus:border-ink"
        />

        {/* Adjuntar capturas */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleSelectFiles}
          className="hidden"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={sending || screenshots.length >= MAX_SCREENSHOTS}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface-subtle px-3.5 text-xs font-medium text-ink hover:border-ink disabled:opacity-50"
          >
            <Paperclip className="h-3.5 w-3.5" />
            Adjuntar capturas (hasta {MAX_SCREENSHOTS})
          </button>

          {screenshots.length > 0 && (
            <span className="tabular-nums text-xs text-ink-muted">
              {screenshots.length} / {MAX_SCREENSHOTS}
            </span>
          )}
        </div>

        {screenshots.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {screenshots.map((shot) => (
              <div
                key={shot.id}
                className="relative h-20 w-16 shrink-0 overflow-hidden rounded-[10px] border border-border bg-surface-subtle"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={shot.dataUrl}
                  alt={shot.name}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => removeScreenshot(shot.id)}
                  aria-label="Quitar captura"
                  className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-ink/80 text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {errMsg && (
          <p className="rounded-[12px] bg-ember/10 px-3 py-2 text-xs font-medium text-ember">
            {errMsg}
          </p>
        )}

        {sentResult && (
          <p className="flex items-center gap-1.5 rounded-[12px] bg-sage/35 px-3 py-2 text-xs font-medium text-ink">
            <Check className="h-3.5 w-3.5" />
            {sentResult.emailed
              ? "¡Enviado! Quedó guardado y se mandó por mail."
              : "¡Comentario guardado!"}
          </p>
        )}

        <motion.button
          type="submit"
          whileTap={{ scale: 0.98 }}
          disabled={sending || !message.trim()}
          className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-ink px-4 text-xs font-medium text-white disabled:opacity-50"
        >
          {sending ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Enviando...
            </>
          ) : (
            <>
              <Send className="h-3.5 w-3.5" />
              Enviar comentario
            </>
          )}
        </motion.button>
      </form>
    </div>
  );
}
