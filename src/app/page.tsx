import Link from "next/link";
import {
  AlertOctagon,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  Inbox,
  Plus,
  Target,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Medidor } from "@/components/ui/medidor";
import { NumeroAnimado } from "@/components/ui/numero-animado";
import { Progress } from "@/components/ui/progress";
import {
  DemandasPorOrigem,
  RecebidasResolvidas,
  ResolucaoPorNivel,
  SituacaoDemandas,
} from "@/components/painel/charts";
import { ExtrairPainel } from "@/components/painel/extrair-painel";
import { FilaDemandas } from "@/components/painel/fila-demandas";
import { Filtros } from "@/components/painel/filtros";
import { AppShell, CabecalhoPagina } from "@/components/shell";
import { KPIS, METAS, MUNICIPIOS_ABERTOS, NIVEIS } from "@/lib/data";
import { cn } from "@/lib/utils";

const fmt = (n: number) =>
  n.toLocaleString("pt-BR", {
    maximumFractionDigits: 1,
    minimumFractionDigits: n % 1 ? 1 : 0,
  });

function Indicador({
  rotulo,
  valor,
  detalhe,
  icone: Icone,
  tom = "neutro",
  extra,
}: {
  rotulo: string;
  valor: React.ReactNode;
  detalhe: React.ReactNode;
  icone: typeof Inbox;
  tom?: "neutro" | "sucesso" | "atencao" | "critico" | "marca";
  extra?: React.ReactNode;
}) {
  const chip = {
    neutro: "bg-azul-50 text-azul-700",
    marca: "bg-amarelo-100 text-azul-900",
    sucesso: "bg-success-bg text-success",
    atencao: "bg-warning-bg text-warning",
    critico: "bg-destructive-bg text-destructive",
  }[tom];
  return (
    <Card className="relative overflow-hidden p-4">
      <div className="flex items-center justify-between">
        <span className="text-caption font-medium text-muted-foreground">
          {rotulo}
        </span>
        <span className={cn("grid size-7 place-items-center rounded-md", chip)}>
          <Icone className="size-4" />
        </span>
      </div>
      <div className="mt-2 flex items-end justify-between gap-2">
        <p className="text-metric font-semibold tracking-tight text-foreground tabular">
          {valor}
        </p>
        {extra}
      </div>
      <p className="mt-0.5 text-caption text-muted-foreground">{detalhe}</p>
    </Card>
  );
}

export default function PainelGerencial() {
  return (
    <AppShell trilha={["Painel gerencial"]}>
      <CabecalhoPagina
        titulo="Painel gerencial"
        descricao="Gerência de Relacionamento · Regional Sul · visão consolidada das demandas, prazos e resolutividade."
        acoes={
          <>
            <Filtros />
            <ExtrairPainel />
            <Link href="/nova-demanda" className={buttonVariants()}>
              <Plus /> Nova demanda
            </Link>
          </>
        }
      />

      <Alert variant="destructive">
        <AlertOctagon />
        <AlertTitle>{KPIS.vencidas} demandas com prazo vencido</AlertTitle>
        <AlertDescription>
          Definir intervenção e registrar evidência para retorno ao cliente.
          Outras {KPIS.proximasDoPrazo} demandas estão próximas do prazo.
        </AlertDescription>
      </Alert>

      <section
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5"
        aria-label="Indicadores"
      >
        <Indicador
          rotulo="Recebidas"
          valor={<NumeroAnimado valor={KPIS.recebidas} />}
          icone={Inbox}
          detalhe="no período selecionado"
        />
        <Indicador
          rotulo="Resolvidas"
          valor={<NumeroAnimado valor={KPIS.resolvidas} />}
          icone={CheckCircle2}
          tom="sucesso"
          detalhe="90,0% do total recebido"
        />
        <Indicador
          rotulo="Em tratamento"
          valor={<NumeroAnimado valor={KPIS.emTratamento} />}
          icone={Clock3}
          tom="atencao"
          detalhe={`${KPIS.proximasDoPrazo} próximas do prazo`}
        />
        <Indicador
          rotulo="Vencidas"
          valor={<NumeroAnimado valor={KPIS.vencidas} />}
          icone={AlertOctagon}
          tom="critico"
          detalhe="1,8% · exigem ação imediata"
        />
        <Indicador
          rotulo="Resolutividade até N3"
          valor={<NumeroAnimado valor={KPIS.resolutividadeAteN3} casas={1} sufixo="%" />}
          icone={Target}
          tom="marca"
          extra={<Medidor valor={KPIS.resolutividadeAteN3} meta={93} className="mb-1 w-16 shrink-0" rotulo={`Resolutividade até N3: ${fmt(KPIS.resolutividadeAteN3)}%, meta 93%`} />}
          detalhe={
            <span className="inline-flex items-center gap-1">
              Meta ≥ 93%{" "}
              <Badge variant="success" className="px-1.5 py-0">
                atingida
              </Badge>
            </span>
          }
        />
      </section>

      <section className="grid gap-4 xl:grid-cols-12">
        <Card className="xl:col-span-5">
          <CardHeader>
            <div>
              <CardTitle>Resolução por nível hierárquico</CardTitle>
              <CardDescription>
                Percentual resolvido em cada nível e acumulado (a cada 100
                demandas)
              </CardDescription>
            </div>
          </CardHeader>
          {/* A tabela estica até a altura dos cartões vizinhos (linhas mais espaçadas, sem vão no pé). */}
          <CardContent className="flex-1">
            <ResolucaoPorNivel />
          </CardContent>
        </Card>
        <Card className="xl:col-span-3">
          <CardHeader>
            <div>
              <CardTitle>Situação das demandas</CardTitle>
              <CardDescription>Dezembro de 2026</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <SituacaoDemandas />
          </CardContent>
        </Card>
        <Card className="xl:col-span-4">
          <CardHeader>
            <div>
              <CardTitle>Recebidas × resolvidas</CardTitle>
              <CardDescription>Volume semanal no período</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <RecebidasResolvidas />
          </CardContent>
        </Card>
      </section>

      <FilaDemandas />

      <section className="grid gap-4 xl:grid-cols-12">
        <Card className="xl:col-span-4">
          <CardHeader>
            <div>
              <CardTitle>Demandas por origem</CardTitle>
              <CardDescription>Total recebido no período</CardDescription>
            </div>
          </CardHeader>
          {/* Listas esticam até a altura da Régua ao lado, para não sobrar vão no pé do cartão. */}
          <CardContent className="flex flex-1 flex-col">
            <DemandasPorOrigem />
          </CardContent>
        </Card>
        <Card className="xl:col-span-3">
          <CardHeader>
            <div>
              <CardTitle>Em aberto por município</CardTitle>
              <CardDescription>Maiores concentrações</CardDescription>
            </div>
            <Link href="/mapa-de-calor" aria-label="Abrir mapa de calor" title="Abrir mapa de calor" className={cn(buttonVariants({ variant: "ghost", size: "icon-sm" }), "-mr-2 -mt-1")}>
              <ArrowUpRight />
            </Link>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col pb-3">
            <ul className="flex flex-1 flex-col divide-y">
              {MUNICIPIOS_ABERTOS.map((m) => (
                <li
                  key={m.nome}
                  className="flex max-h-14 flex-1 items-center justify-between py-2 text-body"
                >
                  <span className="text-foreground">{m.nome}</span>
                  <span className="font-medium tabular">{m.total}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card className="xl:col-span-5">
          <CardHeader>
            <div>
              <CardTitle>Régua de escalonamento</CardTitle>
              <CardDescription>
                Gatilho máximo por consumo do prazo (demandas ordinárias)
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <ol className="relative space-y-0">
              {NIVEIS.map((n, i) => (
                <li key={n.id} className="relative flex gap-3 pb-3 last:pb-0">
                  {i < NIVEIS.length - 1 && (
                    <span
                      className="absolute top-6 bottom-0 left-[13px] w-px bg-border"
                      aria-hidden
                    />
                  )}
                  <span className="z-10 grid size-7 shrink-0 place-items-center rounded-full border bg-card text-[11px] font-semibold text-azul-800">
                    {n.id}
                  </span>
                  <div className="flex flex-1 items-start justify-between gap-3 pt-0.5">
                    <div>
                      <p className="text-body font-medium text-foreground">
                        {n.titulo}
                      </p>
                      <p className="text-caption text-muted-foreground">
                        {n.papel}
                      </p>
                    </div>
                    <Badge variant="neutral" className="tabular">
                      {n.gatilho}%
                    </Badge>
                  </div>
                </li>
              ))}
            </ol>
          </CardContent>
          <CardFooter>
            Resolvida em qualquer nível, segue para validação, evidência e
            encerramento.
          </CardFooter>
        </Card>
      </section>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Metas do modelo MRE</CardTitle>
            <CardDescription>
              Realizado no período × meta proposta (sujeita a calibração)
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-x-10 lg:grid-cols-2 [&>li]:border-b">
            {METAS.map((m) => {
              const ok =
                m.sentido === "min"
                  ? m.realizado >= m.meta
                  : m.realizado <= m.meta;
              return (
                <li
                  key={m.indicador}
                  className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-1.5 py-2.5 text-body sm:grid-cols-[1fr_8rem_4rem_6rem] sm:gap-4"
                >
                  <span className="text-foreground">{m.indicador}</span>
                  <Progress
                    value={
                      m.sentido === "min"
                        ? m.realizado
                        : (m.realizado / 10) * 100
                    }
                    marker={m.sentido === "min" ? m.meta : 50}
                    tone={ok ? "success" : "warning"}
                    className="col-span-3 row-start-2 sm:col-span-1 sm:row-start-auto"
                  />
                  <span className="text-right font-medium tabular">
                    {fmt(m.realizado)}%
                  </span>
                  <Badge
                    variant={ok ? "success" : "warning"}
                    className="justify-self-end"
                  >
                    {ok ? <CheckCircle2 /> : <Clock3 />}
                    {m.sentido === "min" ? "≥" : "≤"} {m.meta}%
                  </Badge>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>

      <p className="pb-2 text-caption text-subtle-foreground">
        Protótipo conceitual · dados ilustrativos, não conectados à operação.
        93,1% é a resolutividade acumulada até o Executivo (N3).
      </p>
    </AppShell>
  );
}
