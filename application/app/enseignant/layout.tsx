"use client";

import { RequireBackend } from "@/components/providers/BackendProvider";
import { TeacherProvider } from "@/components/providers/TeacherProvider";
import { TeacherGate } from "@/components/layout/TeacherGate";

export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireBackend>
      <TeacherProvider>
        <TeacherGate>{children}</TeacherGate>
      </TeacherProvider>
    </RequireBackend>
  );
}
