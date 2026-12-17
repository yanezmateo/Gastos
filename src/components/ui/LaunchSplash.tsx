"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { useApp } from "@/components/AppContext";

type SplashPhase = "orbit" | "tuck" | "exit";

// Se reproduce solo una vez por apertura fria de la app/PWA
let hasPlayedLaunchSplash = false;

const ORBIT_BILLS = [
  { id: 0, angleDeg: -90, tuckRotate: -17, tuckX: -6, tuckY: -22 },
  { id: 1, angleDeg: 30, tuckRotate: -10, tuckX: 2, tuckY: -18 },
  { id: 2, angleDeg: 150, tuckRotate: -4, tuckX: 8, tuckY: -14 },
] as const;

const ORBIT_RADIUS = 74;

function BanknoteSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 38"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="1.5"
        y="1.5"
        width="61"
        height="35"
        rx="4.5"
        fill="#A4CBB6"
        stroke="#5F947B"
        strokeWidth="2"
      />
      <rect
        x="6.5"
        y="6.5"
        width="51"
        height="25"
        rx="2.5"
        stroke="#5F947B"
        strokeWidth="1.5"
      />
      <ellipse
        cx="32"
        cy="19"
        rx="8.5"
        ry="7"
        fill="#95C1AA"
        stroke="#5F947B"
        strokeWidth="1.5"
      />
      <circle cx="13" cy="19" r="2" fill="#5F947B" />
      <circle cx="51" cy="19" r="2" fill="#5F947B" />
    </svg>
  );
}

function WalletBodySvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 128 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="walletLeather" x1="16" y1="8" x2="112" y2="88" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9C633D" />
          <stop offset="55%" stopColor="#7C4826" />
          <stop offset="100%" stopColor="#603418" />
        </linearGradient>
        <linearGradient id="walletPocket" x1="20" y1="26" x2="108" y2="90" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8F5733" />
          <stop offset="100%" stopColor="#5B3015" />
        </linearGradient>
      </defs>

      {/* Sombra suave sobre fondo crema */}
      <ellipse cx="64" cy="89" rx="46" ry="5" fill="#191A17" fillOpacity="0.1" />

      {/* Cuerpo principal de cuero */}
      <rect
        x="10"
        y="12"
        width="108"
        height="74"
        rx="12"
        fill="url(#walletLeather)"
      />

      {/* Borde superior de la abertura */}
      <path
        d="M14 14H114"
        stroke="#4D2912"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeOpacity="0.45"
      />

      {/* Bolsillo delantero con curva caracteristica */}
      <path
        d="M10 26C26 26 42 40 64 40C86 40 102 26 118 26V74C118 80.6274 112.627 86 106 86H22C15.3726 86 10 80.6274 10 74V26Z"
        fill="url(#walletPocket)"
      />
      <path
        d="M11 26C27 26 43 40 64 40C85 40 101 26 117 26"
        stroke="#B9845C"
        strokeWidth="1.4"
        strokeOpacity="0.6"
      />

      {/* Costuras de cuero */}
      <path
        d="M17 17H111C112.657 17 114 18.3431 114 20V75C114 78.3137 111.314 81 108 81H20C16.6863 81 14 78.3137 14 75V20C14 18.3431 15.3431 17 17 17Z"
        stroke="#B9845C"
        strokeWidth="1.3"
        strokeDasharray="3.2 2.8"
        strokeOpacity="0.65"
      />
    </svg>
  );
}

export function LaunchSplash() {
  const { loading, summary } = useApp();
  const [visible, setVisible] = useState(() => !hasPlayedLaunchSplash);
  const [phase, setPhase] = useState<SplashPhase>("orbit");
  const [minOrbitElapsed, setMinOrbitElapsed] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const sequenceStartedRef = useRef(false);

  const dataReady = !loading || summary !== null;

  useEffect(() => {
    if (!visible) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setReducedMotion(true);
    }

    const minTimer = window.setTimeout(() => {
      setMinOrbitElapsed(true);
    }, 900);

    // Seguro maximo para no bloquear la pantalla si falla o tarda la red
    const safetyTimer = window.setTimeout(() => {
      setMinOrbitElapsed(true);
    }, 2100);

    return () => {
      window.clearTimeout(minTimer);
      window.clearTimeout(safetyTimer);
    };
  }, [visible]);

  useEffect(() => {
    if (!visible || sequenceStartedRef.current) return;

    if (reducedMotion) {
      if (!dataReady) return;
      sequenceStartedRef.current = true;
      setPhase("exit");
      const t = window.setTimeout(() => {
        hasPlayedLaunchSplash = true;
        setVisible(false);
      }, 320);
      return () => window.clearTimeout(t);
    }

    if (!minOrbitElapsed) return;
    // Esperar a que carguen datos salvo que ya haya pasado suficiente tiempo
    const shouldForceProceed = !dataReady;
    let forceTimer: number | undefined;

    const startTuckSequence = () => {
      if (sequenceStartedRef.current) return;
      sequenceStartedRef.current = true;
      setPhase("tuck");

      window.setTimeout(() => {
        setPhase("exit");
      }, 620);

      window.setTimeout(() => {
        hasPlayedLaunchSplash = true;
        setVisible(false);
      }, 940);
    };

    if (!shouldForceProceed) {
      startTuckSequence();
      return;
    }

    forceTimer = window.setTimeout(startTuckSequence, 1100);
    return () => {
      if (forceTimer) window.clearTimeout(forceTimer);
    };
  }, [visible, minOrbitElapsed, dataReady, reducedMotion]);

  if (!visible) return null;

  return (
    <motion.div
      initial={{ opacity: 1, scale: 1 }}
      animate={
        phase === "exit"
          ? { opacity: 0, scale: 1.03 }
          : { opacity: 1, scale: 1 }
      }
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      className={`fixed inset-0 z-[100] flex select-none flex-col items-center justify-center bg-[#f5f1e8] ${
        phase === "exit" ? "pointer-events-none" : ""
      }`}
      aria-hidden={phase === "exit"}
    >
      <div className="relative flex h-56 w-56 items-center justify-center">
        {/* Aro orbital de billetes en fase orbit y entrando en fase tuck */}
        {!reducedMotion && (
          <motion.div
            className="absolute inset-0 flex items-center justify-center"
            animate={
              phase === "orbit"
                ? { rotate: 360 }
                : { rotate: 360 }
            }
            transition={
              phase === "orbit"
                ? { duration: 1.35, repeat: Infinity, ease: "linear" }
                : { duration: 0.25, ease: "easeOut" }
            }
          >
            {ORBIT_BILLS.map((bill) => {
              const rad = (bill.angleDeg * Math.PI) / 180;
              const orbitX = Math.round(Math.cos(rad) * ORBIT_RADIUS);
              const orbitY = Math.round(Math.sin(rad) * ORBIT_RADIUS);

              return (
                <motion.div
                  key={bill.id}
                  className="absolute"
                  initial={{
                    x: orbitX,
                    y: orbitY,
                    rotate: bill.angleDeg + 90,
                    scale: 0.92,
                    opacity: 0.95,
                  }}
                  animate={
                    phase === "orbit"
                      ? {
                          x: orbitX,
                          y: orbitY,
                          rotate: bill.angleDeg + 90,
                          scale: 0.95,
                          opacity: 1,
                        }
                      : {
                          x: bill.tuckX,
                          y: bill.tuckY,
                          rotate: bill.tuckRotate,
                          scale: 0.72,
                          opacity: 0,
                        }
                  }
                  transition={
                    phase === "orbit"
                      ? { duration: 0.3 }
                      : {
                          type: "spring",
                          stiffness: 250,
                          damping: 22,
                          delay: bill.id * 0.04,
                        }
                  }
                >
                  <BanknoteSvg className="h-8 w-12 drop-shadow-[0_3px_6px_rgba(25,26,23,0.12)]" />
                </motion.div>
              );
            })}
          </motion.div>
        )}

        {/* Billetera vectorial central (fase orbit + rebote al atrapar billetes) */}
        {!reducedMotion && (
          <motion.div
            className="relative z-10 flex items-center justify-center"
            animate={
              phase === "orbit"
                ? { scale: [0.97, 1.015, 0.97], opacity: 1 }
                : { scale: [1, 1.06, 1], opacity: 0 }
            }
            transition={
              phase === "orbit"
                ? { duration: 1.6, repeat: Infinity, ease: "easeInOut" }
                : {
                    scale: { duration: 0.32, ease: "easeOut" },
                    opacity: { duration: 0.22, delay: 0.18 },
                  }
            }
          >
            <WalletBodySvg className="h-24 w-32" />
          </motion.div>
        )}

        {/* Logo real definitivo que aparece al guardar los billetes */}
        <motion.div
          className="absolute inset-0 z-20 flex items-center justify-center"
          initial={{ opacity: reducedMotion ? 1 : 0, scale: reducedMotion ? 1 : 0.94 }}
          animate={
            reducedMotion || phase !== "orbit"
              ? { opacity: 1, scale: [0.94, 1.03, 1] }
              : { opacity: 0, scale: 0.94 }
          }
          transition={{
            opacity: { duration: 0.26, delay: reducedMotion ? 0 : 0.16 },
            scale: { duration: 0.42, delay: reducedMotion ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] },
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/icon-512.png"
            alt="Gastos"
            className="h-44 w-44 object-contain"
          />
        </motion.div>
      </div>

      <motion.p
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.08 }}
        className="mt-1 text-[20px] font-medium tracking-[-0.02em] text-[#191a17]"
      >
        Gastos
      </motion.p>
    </motion.div>
  );
}
