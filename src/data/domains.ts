import type { Domain } from "@/lib/types";

/** Ordered left to right; the Atlas lays out columns in this order. */
export const domains: Domain[] = [
  {
    id: "programming",
    name: "Programming",
    color: "var(--domain-1)",
    icon: "Code2",
  },
  {
    id: "dsa",
    name: "DSA",
    color: "var(--domain-2)",
    icon: "Binary",
  },
  {
    id: "cs-core",
    name: "CS Core",
    color: "var(--domain-3)",
    icon: "Cpu",
  },
  {
    id: "math",
    name: "Math",
    color: "var(--domain-4)",
    icon: "Sigma",
  },
  {
    id: "frontend",
    name: "Frontend",
    color: "var(--domain-5)",
    icon: "LayoutDashboard",
  },
  {
    id: "backend",
    name: "Backend",
    color: "var(--domain-6)",
    icon: "Server",
  },
  {
    id: "cloud",
    name: "Cloud/DevOps",
    color: "var(--domain-7)",
    icon: "Cloud",
  },
  {
    id: "ai",
    name: "AI",
    color: "var(--domain-8)",
    icon: "BrainCircuit",
  },
  {
    id: "quant",
    name: "Quant",
    color: "var(--domain-9)",
    icon: "TrendingUp",
  },
  {
    id: "career",
    name: "Career",
    color: "var(--domain-10)",
    icon: "Target",
  },
];

export const domainById: Record<string, Domain> = Object.fromEntries(
  domains.map((d) => [d.id, d]),
);
