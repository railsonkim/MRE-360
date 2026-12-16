"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  ArrowRightLeft,
  BarChart3,
  Bell,
  ClipboardCheck,
  Layers,
  ChevronRight,
  CircleHelp,
  ExternalLink,
  FileText,
  Flame,
  Kanban,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  PlusCircle,
  Search,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";
import { SairCompacto, UsuarioSessao } from "@/components/auth/usuario-sessao";
import { useContadorEscalonamentos } from "@/lib/escalonamentos";
import { cn } from "@/lib/utils";

type Item = { rotulo: string; icone: LucideIcon; href: string; contador?: number; externo?: boolean };

// Notas e prazos = relatório "Acompanhamento de notas" do Power BI (abre em nova aba).
const URL_ACOMPANHAMENTO_NOTAS =
  "https://bi.equatorialenergia.com.br/reports/powerbi/RELACIONAMENTO%20COM%20CLIENTES%20-%20DISTRIBUIDORAS/PAR%C3%81/REGIONAL%20SUL/ACOMPANHAMENTO%20DE%20NOTAS%20-%20GC%20-%20REGIONAL%20SUL";

// Link interno usa o roteador do Next; externo abre em nova aba com segurança.
function LinkItem({ item, ...props }: { item: Item } & Omit<React.ComponentProps<"a">, "href">) {
  if (item.externo) return <a href={item.href} target="_blank" rel="noopener noreferrer" {...props} />;
  return <Link href={item.href} {...props} />;
}

const GRUPOS: { titulo: string; itens: Item[] }[] = [
  {
    titulo: "Operação",
    itens: [
      { rotulo: "Painel gerencial", icone: LayoutDashboard, href: "/" },
      { rotulo: "Nova demanda", icone: PlusCircle, href: "/nova-demanda" },
      { rotulo: "Kanban de demandas", icone: Kanban, href: "/kanban" },
      { rotulo: "Demandas da equipe", icone: Users, href: "#equipe" },
      { rotulo: "Notas e prazos", icone: ExternalLink, href: URL_ACOMPANHAMENTO_NOTAS, externo: true },
      { rotulo: "Escalonamentos", icone: ArrowRightLeft, href: "/escalonamentos" },
    ],
  },
  {
    titulo: "Gestão",
    itens: [
      { rotulo: "Mapa de calor", icone: Flame, href: "/mapa-de-calor" },
      { rotulo: "Anexo IV · Compensação", icone: ClipboardCheck, href: "/anexo-iv/compensacao" },
      { rotulo: "Anexo IV · Backlog", icone: Layers, href: "/anexo-iv/backlog" },
      { rotulo: "Indicadores", icone: BarChart3, href: "#indicadores" },
      { rotulo: "Relatórios", icone: FileText, href: "#relatorios" },
      { rotulo: "Cadastros e parâmetros", icone: Settings, href: "#cadastros" },
    ],
  },
];

const TODOS = GRUPOS.flatMap((g) => g.itens);

// Estado do menu recolhido, salvo no navegador.
const CHAVE_MENU = "mre360:menu-recolhido";
const ouvintesMenu = new Set<() => void>();
function useMenuRecolhido() {
  return useSyncExternalStore(
    (cb) => {
      ouvintesMenu.add(cb);
      return () => ouvintesMenu.delete(cb);
    },
    () => localStorage.getItem(CHAVE_MENU) === "1",
    () => false,
  );
}
function alternarMenu() {
  localStorage.setItem(CHAVE_MENU, localStorage.getItem(CHAVE_MENU) === "1" ? "0" : "1");
  ouvintesMenu.forEach((o) => o());
}

function MarcaMRE({ recolhido }: { recolhido: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5" title="MRE 360">
      <span className="grid size-8 shrink-0 place-items-center rounded-md bg-white/10 text-[13px] font-bold tracking-tight text-white ring-1 ring-white/15">
        360
      </span>
      {!recolhido && (
        <span className="leading-tight whitespace-nowrap">
          <span className="block text-[15px] font-semibold text-white">MRE 360</span>
          <span className="block text-[11px] text-white/60">Gestão de Relacionamento</span>
        </span>
      )}
    </Link>
  );
}

function MenuLateral() {
  const pathname = usePathname();
  const recolhido = useMenuRecolhido();
  // contador ao vivo: demandas na fila de escalonamentos (estado do Kanban neste navegador)
  const escalonamentos = useContadorEscalonamentos();
  // Dica do menu recolhido: posição medida na hora (a lista rola, então não dá para fixar pelo fluxo).
  const [dica, setDica] = useState<{ texto: string; top: number } | null>(null);
  const mostrarDica = (texto: string) => (e: React.SyntheticEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setDica({ texto, top: r.top + r.height / 2 });
  };
  return (
    <aside
      className={cn(
        "hidden shrink-0 bg-navy-950 transition-[width] duration-200 lg:block",
        recolhido ? "w-16" : "w-60",
      )}
    >
      <div className="sticky top-0 flex h-dvh flex-col overflow-hidden">
        <div className={cn("flex h-14 shrink-0 items-center border-b border-white/10", recolhido ? "justify-center" : "px-5")}>
          <MarcaMRE recolhido={recolhido} />
        </div>
        {/* Só a lista de itens rola: marca no topo e usuário no rodapé ficam sempre visíveis,
            mesmo em telas baixas ou com zoom do navegador. pr-1.5 + 6px da barra = pl-3. */}
        <nav
          aria-label="Menu principal"
          className={cn(
            "rolagem-discreta min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain py-4 pr-1.5 pl-3 [@media(max-height:640px)]:py-2",
            recolhido ? "space-y-3" : "space-y-5 [@media(max-height:640px)]:space-y-3",
          )}
          onScroll={() => setDica(null)}
        >
          {GRUPOS.map((g, gi) => (
            <div key={g.titulo}>
              {recolhido ? (
                gi > 0 && <div className="mx-2 mb-3 border-t border-white/10" />
              ) : (
                <p className="mb-1 px-2 text-[11px] font-medium tracking-wide whitespace-nowrap text-white/45 uppercase">{g.titulo}</p>
              )}
              <ul className="space-y-0.5">
                {g.itens.map((item) => {
                  const { rotulo, icone: Icone, href, externo } = item;
                  const contador = href === "/escalonamentos" ? escalonamentos || undefined : item.contador;
                  const ativo = pathname === href;
                  const textoDica = `${rotulo}${contador !== undefined ? ` · ${contador}` : ""}${externo ? " · Power BI, nova aba" : ""}`;
                  return (
                    <li
                      key={rotulo}
                      className="relative"
                      onMouseEnter={recolhido ? mostrarDica(textoDica) : undefined}
                      onMouseLeave={() => setDica(null)}
                      onFocus={recolhido ? mostrarDica(textoDica) : undefined}
                      onBlur={() => setDica(null)}
                    >
                      <LinkItem
                        item={item}
                        aria-current={ativo ? "page" : undefined}
                        aria-label={recolhido ? `${rotulo}${externo ? " (Power BI, abre em nova aba)" : ""}` : undefined}
                        title={externo && !recolhido ? `${rotulo} (Power BI, abre em nova aba)` : undefined}
                        className={cn(
                          "relative flex h-9 items-center gap-2.5 rounded-md text-body whitespace-nowrap text-white/75 transition-colors hover:bg-white/8 hover:text-white",
                          recolhido ? "justify-center" : "px-2",
                          ativo && "bg-white/10 font-medium text-white",
                        )}
                      >
                        {ativo && <span className="absolute top-2 bottom-2 -left-3 w-1 rounded-r bg-brand-green" />}
                        <Icone className="size-4 shrink-0" />
                        {!recolhido && <span className="flex-1 truncate">{rotulo}</span>}
                        {contador !== undefined &&
                          (recolhido ? (
                            <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-brand-green" />
                          ) : (
                            <span className="rounded-full bg-white/12 px-1.5 text-[11px] font-medium text-white/85 tabular">{contador}</span>
                          ))}
                      </LinkItem>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
        {recolhido && dica && (
          <span
            role="tooltip"
            style={{ top: dica.top }}
            className="pointer-events-none fixed left-[4.25rem] z-50 -translate-y-1/2 rounded-md bg-foreground px-2 py-1 text-caption whitespace-nowrap text-white shadow-md"
          >
            {dica.texto}
          </span>
        )}
        <div className={cn("shrink-0 border-t border-white/10", recolhido ? "flex justify-center py-3" : "p-3")}>
          <UsuarioSessao recolhido={recolhido} />
        </div>
      </div>
    </aside>
  );
}

function BarraSuperior({ trilha }: { trilha: string[] }) {
  const pathname = usePathname();
  const recolhido = useMenuRecolhido();
  useEffect(() => {
    const atalho = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement;
      if (e.key === "[" && !/INPUT|TEXTAREA|SELECT/.test(alvo.tagName)) alternarMenu();
    };
    window.addEventListener("keydown", atalho);
    return () => window.removeEventListener("keydown", atalho);
  }, []);
  return (
    <header className="sticky top-0 z-20 border-b bg-card/95 backdrop-blur">
      <div className="flex h-14 items-center gap-3 px-4 lg:px-6">
        <button
          onClick={alternarMenu}
          className="-ml-2 hidden size-9 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground lg:grid"
          aria-label={recolhido ? "Expandir menu" : "Recolher menu"}
          title={`${recolhido ? "Expandir" : "Recolher"} menu  [`}
        >
          {recolhido ? <PanelLeftOpen className="size-4.5" /> : <PanelLeftClose className="size-4.5" />}
        </button>
        <span className="hidden h-5 w-px bg-border lg:block" />
        <nav aria-label="Trilha" className="flex min-w-0 items-center gap-1.5 text-body">
          <span className="hidden text-muted-foreground sm:inline">MRE 360</span>
          {trilha.map((t, i) => {
            const ultimo = i === trilha.length - 1;
            // no celular mostra só a página atual
            return (
              <span key={t} className={cn("min-w-0 items-center gap-1.5", ultimo ? "flex" : "hidden sm:flex")}>
                <ChevronRight className="hidden size-3.5 shrink-0 text-subtle-foreground sm:block" />
                <span className={cn("truncate", ultimo ? "font-medium text-foreground" : "text-muted-foreground")}>{t}</span>
              </span>
            );
          })}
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
          <SairCompacto className="lg:hidden" />
        </div>
      </div>
      {/* Navegação compacta (telas pequenas) */}
      <nav className="flex gap-1 overflow-x-auto border-t px-4 py-2 lg:hidden">
        {TODOS.filter((i) => i.externo || i.href.startsWith("/")).map((item) => {
          const { rotulo, icone: Icone, href } = item;
          return (
            <LinkItem
              key={rotulo}
              item={item}
              className={cn(
                "flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-caption font-medium",
                pathname === href ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
              )}
            >
              <Icone className="size-3.5" />
              {rotulo}
            </LinkItem>
          );
        })}
      </nav>
    </header>
  );
}

export function AppShell({ trilha, children }: { trilha: string[]; children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      <MenuLateral />
      <div className="min-w-0 flex-1">
        <BarraSuperior trilha={trilha} />
        <main className="mx-auto max-w-[1440px] space-y-6 px-4 pt-6 pb-10 lg:px-6">{children}</main>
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
