import React from "react";
import { AppProvider } from "@/components/AppContext";
import { AppShell } from "@/components/navigation/AppShell";

export const dynamic = "force-dynamic";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppProvider>
      <AppShell>{children}</AppShell>
    </AppProvider>
  );
}
