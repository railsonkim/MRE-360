"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowRightLeft,
  BarChart3,
  ChevronRight,
  FileText,
  Home,
  LayoutList,
  PlusCircle,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const MENU: { rotulo: string; icone: LucideIcon; href: string }[] = [
  { rotulo: "Painel Gerencial", icone: Home, href: "/" },
  { rotulo: "Nova Demanda", icone: PlusCircle, href: "/nova-demanda" },
  { rotulo: "Minhas Demandas", icone: LayoutList, href: "#" },
  { rotulo: "Demandas da Equipe", icone: Users, href: "#" },
  { rotulo: "Escalonamentos", icone: ArrowRightLeft, href: "#" },
  { rotulo: "Indicadores", icone: BarChart3, href: "#" },
  { rotulo: "Relatórios", icone: FileText, href: "#" },
  { rotulo: "Cadastros e Parâmetros", icone: Settings, href: "#" },
];

export function Cabecalho() {
  return (
    <header className="bg-gradient-to-r from-eq-navy-950 via-eq-navy-900 to-eq-navy-800 text-white">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-6 gap-y-2 px-6 py-4">
        <Link href="/" className="flex items-baseline gap-1">
          <span className="text-3xl font-extrabold tracking-tight">MRE 360</span>
          <span className="h-2 w-10 -translate-y-1 rounded-full bg-eq-green-500" />
        </Link>
        <span className="hidden h-8 w-px bg-white/30 sm:block" />
        <h1 className="text-xl font-semibold">Central de Gestão de Relacionamento</h1>
        <div className="ml-auto flex items-center gap-3">
          <ChevronRight className="size-9 text-eq-green-500" strokeWidth={3.5} />
          <p className="max-w-64 text-sm leading-snug text-white/90">
            Gestão, resolutividade e resposta ao cliente em toda a cadeia.
          </p>
        </div>
      </div>
    </header>
  );
}

export function MenuLateral() {
  const pathname = usePathname();
  return (
    <aside className="hidden w-56 shrink-0 lg:block">
      <nav className="sticky top-5 rounded-xl bg-eq-navy-900 p-2 text-white shadow-md">
        {MENU.map(({ rotulo, icone: Icone, href }) => {
          const ativo = href !== "#" && pathname === href;
          return (
            <Link
              key={rotulo}
              href={href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                ativo ? "bg-eq-blue-600 shadow" : "text-white/85 hover:bg-white/10",
              )}
            >
              <Icone className="size-5" />
              {rotulo}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

export function MenuMobile() {
  const pathname = usePathname();
  return (
    <nav className="flex gap-2 overflow-x-auto lg:hidden">
      {MENU.filter((m) => m.href !== "#").map(({ rotulo, icone: Icone, href }) => (
        <Link
          key={rotulo}
          href={href}
          className={cn(
            "flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium",
            pathname === href ? "bg-eq-navy-900 text-white" : "border bg-card text-eq-navy-900",
          )}
        >
          <Icone className="size-4" />
          {rotulo}
        </Link>
      ))}
    </nav>
  );
}
