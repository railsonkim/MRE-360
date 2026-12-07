import {
  AlertTriangle,
  ArrowRight,
  ArrowRightLeft,
  BarChart3,
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  Clock3,
  FileText,
  Home,
  Info,
  LayoutList,
  Lock,
  Network,
  PlusCircle,
  Settings,
  Target,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { BarrasOrigem, DonutStatus, FunilNiveis } from "@/components/painel/charts";
import { FilaDemandas } from "@/components/painel/fila-demandas";
import { Filtros } from "@/components/painel/filtros";
import { DEMANDAS, FUNCIONALIDADES, KPIS, METAS, MUNICIPIOS_ABERTOS, NIVEIS } from "@/lib/data";
import { cn } from "@/lib/utils";

const MENU: { rotulo: string; icone: LucideIcon; ativo?: boolean }[] = [
  { rotulo: "Painel Gerencial", icone: Home, ativo: true },
  { rotulo: "Nova Demanda", icone: PlusCircle },
  { rotulo: "Minhas Demandas", icone: LayoutList },
  { rotulo: "Demandas da Equipe", icone: Users },
  { rotulo: "Escalonamentos", icone: ArrowRightLeft },
  { rotulo: "Indicadores", icone: BarChart3 },
  { rotulo: "Relatórios", icone: FileText },
  { rotulo: "Cadastros e Parâmetros", icone: Settings },
];

const ICONES_FUNC: LucideIcon[] = [LayoutList, Network, ArrowRightLeft, Bell, FileText, BarChart3, FileText, Lock];

function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <section className={cn("rounded-xl border bg-card p-4 shadow-sm", className)}>{children}</section>;
}

function Kpi({
  rotulo,
  valor,
  icone: Icone,
  tom,
}: {
  rotulo: string;
  valor: string;
  icone: LucideIcon;
  tom: "azul" | "verde" | "amarelo" | "vermelho";
}) {
  const tons = {
    azul: "from-eq-blue-100 to-white text-eq-navy-800",
    verde: "from-eq-green-100 to-white text-success",
    amarelo: "from-amber-50 to-white text-warning",
    vermelho: "from-red-50 to-white text-destructive",
  }[tom];
  return (
    <div className={cn("flex items-center gap-3 rounded-xl border bg-gradient-to-br p-4 shadow-sm", tons)}>
      <Icone className="size-10 shrink-0" strokeWidth={2.2} />
      <div>
        <p className="text-sm font-medium text-foreground/80">{rotulo}</p>
        <p className={cn("text-3xl font-bold tabular-nums", tom === "azul" && "text-eq-navy-900")}>{valor}</p>
      </div>
    </div>
  );
}

export default function PainelGerencial() {
  const pendencias = DEMANDAS.filter((d) => d.status !== "Resolvida")
    .sort((a, b) => b.consumo - a.consumo)
    .slice(0, 4);

  return (
    <div className="min-h-screen bg-background">
      {/* Cabeçalho institucional */}
      <header className="bg-gradient-to-r from-eq-navy-950 via-eq-navy-900 to-eq-navy-800 text-white">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-6 gap-y-2 px-6 py-4">
          <div className="flex items-baseline gap-1">
            <span className="text-3xl font-extrabold tracking-tight">MRE 360</span>
            <span className="h-2 w-10 -translate-y-1 rounded-full bg-eq-green-500" />
          </div>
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

      <div className="mx-auto flex max-w-[1600px] gap-5 px-4 py-5 lg:px-6">
        {/* Menu lateral */}
        <aside className="hidden w-56 shrink-0 lg:block">
          <nav className="sticky top-5 rounded-xl bg-eq-navy-900 p-2 text-white shadow-md">
            {MENU.map(({ rotulo, icone: Icone, ativo }) => (
              <a
                key={rotulo}
                href="#"
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  ativo ? "bg-eq-blue-600 shadow" : "text-white/85 hover:bg-white/10",
                )}
              >
                <Icone className="size-5" />
                {rotulo}
              </a>
            ))}
          </nav>
        </aside>

        {/* Conteúdo principal */}
        <main className="min-w-0 flex-1 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-bold text-eq-navy-900">Painel Gerencial</h2>
            <Filtros />
            <div className="flex items-center gap-3">
              <button className="relative rounded-full p-1.5 hover:bg-muted" aria-label="Alertas">
                <Bell className="size-5 text-eq-navy-900" />
                <span className="absolute -right-0.5 -top-0.5 grid size-4 place-items-center rounded-full bg-destructive text-[10px] font-bold text-white">
                  3
                </span>
              </button>
              <CircleHelp className="size-5 text-eq-navy-900" />
              <div className="flex items-center gap-2 rounded-lg border bg-card px-3 py-1.5 shadow-sm">
                <span className="grid size-8 place-items-center rounded-full bg-eq-navy-900 text-xs font-bold text-white">
                  FN
                </span>
                <span className="leading-tight">
                  <span className="block text-sm font-semibold">Frederico Nolasco</span>
                  <span className="block text-xs text-muted-foreground">Gerente</span>
                </span>
              </div>
            </div>
          </div>

          {/* Alertas (shadcn/ui Alert) */}
          <div className="grid gap-3 md:grid-cols-2">
            <Alert variant="destructive" className="border-red-200 bg-red-50">
              <AlertTriangle />
              <AlertTitle>{KPIS.vencidas} demandas vencidas exigem ação imediata</AlertTitle>
              <AlertDescription>
                Violação de prazo registrada. Defina a intervenção e registre a evidência para retorno ao cliente.
              </AlertDescription>
            </Alert>
            <Alert className="border-amber-200 bg-amber-50 text-amber-900">
              <Clock3 />
              <AlertTitle>{KPIS.proximasDoPrazo} demandas próximas do prazo</AlertTitle>
              <AlertDescription className="text-amber-900/80">
                MRE-1248 atinge 65% do prazo: próximo gatilho é o N4 – Gerente.
              </AlertDescription>
            </Alert>
          </div>

          {/* KPIs */}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <Kpi rotulo="Demandas Recebidas" valor={String(KPIS.recebidas)} icone={FileText} tom="azul" />
            <Kpi rotulo="Resolvidas" valor={String(KPIS.resolvidas)} icone={CheckCircle2} tom="verde" />
            <Kpi rotulo="Em Tratamento" valor={String(KPIS.emTratamento)} icone={Clock3} tom="amarelo" />
            <Kpi rotulo="Vencidas" valor={String(KPIS.vencidas)} icone={AlertTriangle} tom="vermelho" />
            <Kpi
              rotulo="Resolutividade até N3"
              valor={`${KPIS.resolutividadeAteN3.toFixed(1).replace(".", ",")}%`}
              icone={Target}
              tom="verde"
            />
          </div>

          {/* Gráficos */}
          <div className="grid gap-4 xl:grid-cols-3">
            <Card>
              <h3 className="mb-3 font-semibold text-eq-navy-900">Funil de Resolutividade por Nível</h3>
              <FunilNiveis />
            </Card>
            <Card>
              <h3 className="mb-3 font-semibold text-eq-navy-900">Status das Demandas</h3>
              <DonutStatus />
            </Card>
            <Card>
              <h3 className="mb-3 font-semibold text-eq-navy-900">Demandas por Origem</h3>
              <BarrasOrigem />
            </Card>
          </div>

          <FilaDemandas />

          {/* Fluxo do processo */}
          <Card>
            <h3 className="mb-4 flex items-center gap-2 font-semibold text-eq-navy-900">
              <Users className="size-5 text-eq-blue-600" /> Fluxo do Processo (modelo de trabalho)
            </h3>
            <ol className="grid grid-cols-2 items-stretch gap-2 sm:grid-cols-4 xl:grid-cols-8">
              <li className="flex min-w-0 flex-col items-center justify-center rounded-lg border-2 border-eq-blue-100 bg-white p-3 text-center">
                <Users className="mb-1 size-6 text-eq-blue-600" />
                <span className="font-bold text-eq-navy-900">Demanda</span>
                <span className="text-[11px] text-muted-foreground">(Cliente / Stakeholder)</span>
              </li>
              {NIVEIS.map((n) => (
                <li key={n.id} className="flex min-w-0 items-center gap-1">
                  <ArrowRight className="hidden size-4 shrink-0 text-eq-navy-800 xl:block" />
                  <div
                    className="flex h-full min-w-0 flex-1 flex-col items-center justify-center rounded-lg px-1.5 py-3 text-center"
                    style={{ backgroundColor: `${n.cor}22`, borderBottom: `3px solid ${n.cor}` }}
                  >
                    <span className="text-xl font-extrabold" style={{ color: n.cor }}>
                      {n.id}
                    </span>
                    <span className="text-xs font-semibold leading-tight hyphens-auto [overflow-wrap:anywhere]" lang="pt-BR">{n.titulo}</span>
                    <span className="text-[11px] text-muted-foreground">{n.papel}</span>
                    <span className="mt-1 rounded bg-white/70 px-1.5 text-[10px] font-medium text-eq-navy-800">
                      gatilho {n.gatilho}% do prazo
                    </span>
                  </div>
                </li>
              ))}
              <li className="flex min-w-0 items-center gap-1">
                <ArrowRight className="hidden size-4 shrink-0 text-eq-navy-800 xl:block" />
                <div className="flex h-full flex-1 flex-col items-center justify-center rounded-lg bg-eq-green-100 p-3 text-center">
                  <CheckCircle2 className="mb-1 size-6 text-success" />
                  <span className="font-bold">Encerramento</span>
                  <span className="text-[11px] text-muted-foreground">Evidência e retorno ao cliente</span>
                </div>
              </li>
            </ol>
            <p className="mt-3 text-xs text-muted-foreground">
              Resolvida em qualquer nível, a demanda deixa de subir e segue para validação, evidência e encerramento. O
              responsável original acompanha até a conclusão.
            </p>
          </Card>
        </main>

        {/* Coluna direita */}
        <aside className="hidden w-80 shrink-0 space-y-5 2xl:block">
          <Card>
            <h3 className="mb-3 flex items-center gap-2 font-semibold text-eq-navy-900">
              <Bell className="size-5 text-eq-blue-600" /> Minhas Pendências
            </h3>
            <ul className="space-y-2 text-sm">
              {pendencias.map((d) => (
                <li key={d.protocolo} className="flex items-center justify-between gap-2 rounded-lg bg-muted px-3 py-2">
                  <span className="flex items-center gap-2">
                    <span
                      className={cn(
                        "size-2.5 rounded-full",
                        d.consumo >= 80 ? "bg-destructive" : d.consumo >= 50 ? "bg-warning" : "bg-success",
                      )}
                    />
                    <span className="font-semibold">{d.protocolo}</span>
                  </span>
                  <span className="text-xs text-muted-foreground">Prazo: {d.prazo.slice(0, 5)}</span>
                  <span className="text-xs font-bold tabular-nums">{d.consumo}%</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <h3 className="mb-3 font-semibold text-eq-navy-900">Demandas em aberto por município</h3>
            <ul className="space-y-1.5 text-sm">
              {MUNICIPIOS_ABERTOS.map((m) => (
                <li key={m.nome} className="flex justify-between border-b border-dashed pb-1.5 last:border-0">
                  <span>{m.nome}</span>
                  <span className="font-semibold tabular-nums">{m.total}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <h3 className="mb-3 flex items-center gap-2 font-semibold text-eq-navy-900">
              <Settings className="size-5 text-eq-blue-600" /> Principais Funcionalidades
            </h3>
            <ul className="divide-y">
              {FUNCIONALIDADES.map((f, i) => {
                const Icone = ICONES_FUNC[i];
                return (
                  <li key={f.titulo} className="flex gap-3 py-2.5">
                    <Icone className="mt-0.5 size-6 shrink-0 text-eq-navy-800" />
                    <span>
                      <span className="block text-sm font-semibold">{f.titulo}</span>
                      <span className="block text-xs text-muted-foreground">{f.texto}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </Card>
        </aside>
      </div>

      {/* Resultados esperados */}
      <footer className="mx-auto max-w-[1600px] space-y-4 px-4 pb-6 lg:px-6">
        <div className="flex flex-col overflow-hidden rounded-xl border bg-card shadow-sm lg:flex-row">
          <div className="flex items-center gap-3 bg-eq-navy-900 px-6 py-4 text-white">
            <Target className="size-9 text-eq-green-500" />
            <span className="text-xl font-bold leading-tight">
              Resultados
              <br />
              esperados
            </span>
          </div>
          <ul className="grid flex-1 grid-cols-2 gap-y-3 px-4 py-4 sm:grid-cols-3 lg:grid-cols-5">
            {METAS.map((m) => (
              <li key={m.rotulo} className="flex items-center gap-2 px-2">
                <CheckCircle2 className="size-6 shrink-0 text-success" />
                <span>
                  <span className="block text-xl font-bold text-eq-navy-900">{m.valor}</span>
                  <span className="block text-xs text-muted-foreground">{m.rotulo}</span>
                </span>
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-3 bg-eq-blue-100 px-6 py-4">
            <CalendarDays className="size-8 text-eq-navy-900" />
            <span className="font-bold leading-tight text-eq-navy-900">
              Implantação
              <br />
              até 31/12/2026
            </span>
          </div>
        </div>
        <Alert className="border-eq-blue-100 bg-white">
          <Info />
          <AlertTitle>Protótipo conceitual</AlertTitle>
          <AlertDescription>
            Dados ilustrativos, não conectados à operação. 93,1% representa a resolutividade acumulada até o Executivo
            (N3); 100% de cumprimento de prazos é meta.
          </AlertDescription>
        </Alert>
      </footer>
    </div>
  );
}
