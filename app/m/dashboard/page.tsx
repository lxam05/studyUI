"use client";
import { Dashboard } from "@/components/dashboard";

// A static segment, so it wins over /m/[slug] and still sits inside the shared shell.
export default function DashboardPage() {
  return <Dashboard />;
}
