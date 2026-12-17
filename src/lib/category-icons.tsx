"use client";

import React from "react";
import {
  Car,
  Hamburger,
  HeartPulse,
  Home,
  Repeat,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Tag,
} from "lucide-react";
import type { Category } from "@/lib/types";

type CategoryLike = Pick<Category, "slug" | "icon" | "name">;

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  supermercado: ShoppingCart,
  "shopping-cart": ShoppingCart,
  comida: Hamburger,
  hamburger: Hamburger,
  utensils: Hamburger,
  transporte: Car,
  car: Car,
  hogar: Home,
  home: Home,
  suscripciones: Repeat,
  repeat: Repeat,
  salud: HeartPulse,
  "heart-pulse": HeartPulse,
  compras: ShoppingBag,
  "shopping-bag": ShoppingBag,
  innecesario: Sparkles,
  sparkles: Sparkles,
  otros: Tag,
  tag: Tag,
};

function resolveIconComponent(
  category?: CategoryLike | null,
): React.ComponentType<{ className?: string }> {
  if (!category) return Tag;

  const slugKey = category.slug?.trim().toLowerCase();
  if (slugKey && ICON_MAP[slugKey]) return ICON_MAP[slugKey];

  const iconKey = category.icon?.trim().toLowerCase();
  if (iconKey && ICON_MAP[iconKey]) return ICON_MAP[iconKey];

  const name = category.name?.trim().toLowerCase() ?? "";
  if (name.includes("super")) return ShoppingCart;
  if (name.includes("comida") || name.includes("salida") || name.includes("restaur")) return Hamburger;
  if (name.includes("transport") || name.includes("auto") || name.includes("uber") || name.includes("nafta")) return Car;
  if (name.includes("hogar") || name.includes("casa") || name.includes("alquiler")) return Home;
  if (name.includes("suscrip")) return Repeat;
  if (name.includes("salud") || name.includes("farmacia") || name.includes("medic")) return HeartPulse;
  if (name.includes("compra") || name.includes("ropa")) return ShoppingBag;
  if (name.includes("inneces") || name.includes("hormiga")) return Sparkles;

  return Tag;
}

export function CategoryIcon({
  category,
  className = "h-4 w-4",
}: {
  category?: CategoryLike | null;
  className?: string;
}) {
  const Icon = resolveIconComponent(category);
  return <Icon className={className} />;
}
