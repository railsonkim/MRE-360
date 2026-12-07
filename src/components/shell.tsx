"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowRightLeft,
  BarChart3,
  Bell,
  ClipboardCheck,
  ChevronRight,
  CircleHelp,
  FileText,
  Flame,
  LayoutDashboard,
  ListChecks,
  PlusCircle,
  Search,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

type Item = { rotulo: string; icone: LucideIcon; href: string; contador?: number };

const GRUPOS: { titulo: string; itens: Item[] }[] = [
  {
    titulo: "Operação",
    itens: [
      { rotulo: "Painel gerencial", icone: LayoutDashboard, href: "/" },
      { rotulo: "Nova demanda", icone: PlusCircle, href: "/nova-demanda" },
      { rotulo: "Minhas demandas", icone: ListChecks, href: "#minhas", contador: 4 },
      { rotulo: "Demandas da equipe", icone: Users, href: "#equipe" },
      { rotulo: "Escalonamentos", icone: ArrowRightLeft, href: "#escalonamentos", contador: 12 },
    ],
  },
  {
    titulo: "Gestão",
    itens: [
      { rotulo: "Mapa de calor", icone: Flame, href: "/mapa-de-calor" },
      { rotulo: "Anexo IV", icone: ClipboardCheck, href: "/anexo-iv" },
      { rotulo: "Indicadores", icone: BarChart3, href: "#indicadores" },
      { rotulo: "Relatórios", icone: FileText, href: "#relatorios" },
      { rotulo: "Cadastros e parâmetros", icone: Settings, href: "#cadastros" },
    ],
  },
];

const TODOS = GRUPOS.flatMap((g) => g.itens);

function MarcaMRE() {
  return (
    <Link href="/" className="flex items-center gap-2.5 px-2">
      <span className="grid size-8 place-items-center rounded-md bg-white/10 text-[13px] font-bold tracking-tight text-white ring-1 ring-white/15">
        360
      </span>
      <span className="leading-tight">
        <span className="block text-[15px] font-semibold text-white">MRE 360</span>
        <span className="block text-[11px] text-white/60">Gestão de Relacionamento</span>
      </span>
    </Link>
  );
}

function MenuLateral() {
  const pathname = usePathname();
  return (
    <aside className="hidden w-60 shrink-0 bg-navy-950 lg:block">
      <div className="sticky top-0 flex h-screen flex-col">
      <div className="flex h-14 shrink-0 items-center border-b border-white/10 px-3">
        <MarcaMRE />
      </div>
      <nav className="rolagem-discreta flex-1 space-y-5 overflow-y-auto py-4 pr-1.5 pl-3 [@media(max-height:640px)]:space-y-3 [@media(max-height:640px)]:py-2">
        {GRUPOS.map((g) => (
          <div key={g.titulo}>
            <p className="mb-1 px-2 text-[11px] font-medium tracking-wide text-white/45 uppercase">{g.titulo}</p>
            <ul className="space-y-0.5">
              {g.itens.map(({ rotulo, icone: Icone, href, contador }) => {
                const ativo = pathname === href;
                return (
                  <li key={rotulo}>
                    <Link
                      href={href}
                      aria-current={ativo ? "page" : undefined}
                      className={cn(
                        "relative flex h-9 items-center gap-2.5 rounded-md px-2 [@media(max-height:640px)]:h-8 text-body text-white/75 transition-colors hover:bg-white/8 hover:text-white",
                        ativo && "bg-white/10 font-medium text-white",
                      )}
                    >
                      {ativo && <span className="absolute top-2 bottom-2 -left-3 w-1 rounded-r bg-brand-green" />}
                      <Icone className="size-4 shrink-0" />
                      <span className="flex-1 truncate">{rotulo}</span>
                      {contador !== undefined && (
                        <span className="rounded-full bg-white/12 px-1.5 text-[11px] font-medium text-white/85 tabular">
                          {contador}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-2.5 rounded-md px-2 py-1.5">
          <span className="grid size-8 place-items-center rounded-full bg-white/12 text-caption font-semibold text-white">FN</span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-body font-medium text-white">Frederico Nolasco</span>
            <span className="block text-[11px] text-white/55">Gerente · Regional Sul</span>
          </span>
        </div>
      </div>
      </div>
    </aside>
  );
}

function BarraSuperior({ trilha }: { trilha: string[] }) {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-20 border-b bg-card/95 backdrop-blur">
      <div className="flex h-14 items-center gap-4 px-4 lg:px-6">
        <nav aria-label="Trilha" className="flex min-w-0 items-center gap-1.5 text-body">
          <span className="text-muted-foreground">MRE 360</span>
          {trilha.map((t, i) => (
            <span key={t} className="flex items-center gap-1.5">
              <ChevronRight className="size-3.5 text-subtle-foreground" />
              <span className={i === trilha.length - 1 ? "font-medium text-foreground" : "text-muted-foreground"}>{t}</span>
            </span>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <label className="mr-2 hidden h-9 w-72 items-center gap-2 rounded-md border border-input bg-muted/60 px-3 text-muted-foreground focus-within:border-ring focus-within:bg-card md:flex">
            <Search className="size-4" />
            <input placeholder="Buscar protocolo, município, responsável…" className="w-full bg-transparent text-body text-foreground outline-none placeholder:text-subtle-foreground" />
            <kbd className="rounded border bg-card px-1.5 text-[10px] text-muted-foreground">/</kbd>
          </label>
          <button className="relative grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Alertas (3)">
            <Bell className="size-4.5" />
            <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-destructive ring-2 ring-card" />
          </button>
          <button className="grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Ajuda">
            <CircleHelp className="size-4.5" />
          </button>
        </div>
      </div>
      {/* Navegação compacta (telas pequenas) */}
      <nav className="flex gap-1 overflow-x-auto border-t px-4 py-2 lg:hidden">
        {TODOS.filter((i) => i.href.startsWith("/")).map(({ rotulo, icone: Icone, href }) => (
          <Link
            key={rotulo}
            href={href}
            className={cn(
              "flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-caption font-medium",
              pathname === href ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
            )}
          >
            <Icone className="size-3.5" />
            {rotulo}
          </Link>
        ))}
      </nav>
    </header>
  );
}

export function AppShell({ trilha, children }: { trilha: string[]; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <MenuLateral />
      <div className="min-w-0 flex-1">
        <BarraSuperior trilha={trilha} />
        <main className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 lg:px-6">{children}</main>
      </div>
    </div>
  );
}

export function CabecalhoPagina({
  titulo,
  descricao,
  acoes,
}: {
  titulo: string;
  descricao?: string;
  acoes?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-heading font-semibold tracking-tight text-foreground">{titulo}</h1>
        {descricao && <p className="mt-1 text-body text-muted-foreground">{descricao}</p>}
      </div>
      {acoes && <div className="flex flex-wrap items-center gap-2">{acoes}</div>}
    </div>
  );
}
