"use client";

import { useState } from "react";
import { Banknote, CalendarRange, Database, Gauge, TrendingDown } from "lucide-react";
import compJson from "@/data/anexo-iv-compensacao.json";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { CabecalhoPagina } from "@/components/shell";
import type { DadosBacklog, DadosFechados } from "@/lib/tipos-snowflake";
import { ExtrairBase } from "@/components/extrair-base";
import { base } from "@/lib/exportar";
import { MUNICIPIO_POR_CHAVE, REGIONAL_NOME } from "@/lib/radar";
import { AnaliseFechados, servicosFechados } from "./dashboard-anexo";
import { fmtBRL, fmtPct, Indicador, ListaBarras, rotuloMes, soma, TituloSecao } from "./kit";

type Linha = { competencia: string; servico: string; caracteristica: string; area: string; valor: number };
const DADOS = compJson as { geradoEm: string | null; exemplo: boolean; linhas: Linha[]; metas: { competencia: string; meta: number }[] };

export function PaginaCompensacao({ fechados, backlog }: { fechados: DadosFechados; backlog?: DadosBacklog }) {
  const [servico, setServico] = useState("");
  const linhas = DADOS.linhas.filter((l) => !servico || l.servico === servico);
  const porMes = soma(linhas, (l) => l.competencia, (l) => l.valor).sort((a, b) => a.chave.localeCompare(b.chave));
  const meta = new Map(DADOS.metas.map((m) => [m.competencia, m.meta]));
  const total = porMes.reduce((a, m) => a + m.valor, 0);
  const metaTotal = servico ? 0 : porMes.reduce((a, m) => a + (meta.get(m.chave) ?? 0), 0);
  const ultimo = porMes.at(-1);
  const anterior = porMes.at(-2);
  const max = Math.max(1, ...porMes.map((m) => Math.max(m.valor, servico ? 0 : (meta.get(m.chave) ?? 0))));
  const mesesAcima = servico ? 0 : porMes.filter((m) => m.valor > (meta.get(m.chave) ?? Infinity)).length;

  return (
    <>
      <CabecalhoPagina
        titulo="Anexo IV · Compensação"
        descricao={`Regional ${REGIONAL_NOME} · valores compensados ao cliente por descumprimento de prazo e cumprimento dos prazos dos serviços fechados`}
        acoes={
          <>
            <Badge variant="info" className="h-9 rounded-md px-3 text-body">Regional {REGIONAL_NOME}</Badge>
            <Select aria-label="Serviço" value={servico} onChange={(e) => setServico(e.target.value)} className="w-60">
              <option value="">Todos os serviços</option>
              {servicosFechados(fechados).map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
            <ExtrairBase
              bases={() => [
                base("Valor compensado", "anexo-iv-compensacao", linhas, [
                  { titulo: "Competência", valor: (l) => rotuloMes(l.competencia) },
                  { titulo: "Serviço", valor: (l) => l.servico },
                  { titulo: "Característica", valor: (l) => l.caracteristica },
                  { titulo: "Área", valor: (l) => l.area },
                  { titulo: "Valor compensado (R$)", valor: (l) => l.valor },
                ]),
                base("Compensado × meta por mês", "anexo-iv-compensacao-meta", porMes, [
                  { titulo: "Competência", valor: (m) => rotuloMes(m.chave) },
                  { titulo: "Valor compensado (R$)", valor: (m) => m.valor },
                  { titulo: "Meta do mês (R$)", valor: (m) => (servico ? null : meta.get(m.chave)) },
                ]),
                base(
                  "Serviços fechados e prazo",
                  "anexo-iv-fechados",
                  fechados.linhas.filter((l) => MUNICIPIO_POR_CHAVE.has(l.municipio) && (!servico || l.servico === servico)),
                  [
                    { titulo: "Mês", valor: (l) => rotuloMes(l.mes) },
                    { titulo: "Município", valor: (l) => MUNICIPIO_POR_CHAVE.get(l.municipio)?.nome ?? l.municipio },
                    { titulo: "Serviço", valor: (l) => l.servico },
                    { titulo: "Fechados", valor: (l) => l.total },
                    { titulo: "Fora do prazo", valor: (l) => l.foraPrazo },
                  ],
                ),
              ]}
            />
          </>
        }
      />

      {DADOS.exemplo && (
        <Alert variant="warning">
          <Database />
          <AlertTitle>Dados de exemplo</AlertTitle>
          <AlertDescription>
            Os valores reais entram quando o script scripts/exportar_snowflake.py for executado. Os campos seguem o BI ANEXO IV COMPENSAÇÃO:
            competência, característica, área, serviço, valor compensado e meta do mês.
          </AlertDescription>
        </Alert>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Indicador rotulo="Valor compensado no ano" valor={fmtBRL(total, true)} detalhe={`${porMes.length} competências`} Icone={Banknote} />
        <Indicador
          rotulo="Meta acumulada (teto)"
          valor={servico ? "—" : fmtBRL(metaTotal, true)}
          detalhe={servico ? "meta só no total da regional" : `${fmtPct((total / metaTotal) * 100)} do teto utilizado`}
          Icone={Gauge}
          tom={!servico && total > metaTotal ? "critico" : "sucesso"}
        />
        <Indicador
          rotulo={`Último mês (${ultimo ? rotuloMes(ultimo.chave) : "—"})`}
          valor={ultimo ? fmtBRL(ultimo.valor, true) : "—"}
          detalhe={ultimo && anterior ? `${ultimo.valor >= anterior.valor ? "+" : ""}${fmtPct(((ultimo.valor - anterior.valor) / anterior.valor) * 100)} sobre o mês anterior` : ""}
          Icone={TrendingDown}
          tom={ultimo && anterior && ultimo.valor > anterior.valor ? "atencao" : "neutro"}
        />
        <Indicador
          rotulo="Meses acima da meta"
          valor={servico ? "—" : String(mesesAcima)}
          detalhe={servico ? "selecione todos os serviços" : `de ${porMes.length} competências`}
          Icone={CalendarRange}
          tom={mesesAcima > 0 ? "atencao" : "sucesso"}
        />
      </section>

      <section className="grid gap-4 xl:grid-cols-12">
        <Card className="xl:col-span-8">
          <CardHeader>
            <div>
              <CardTitle>Valor compensado por competência</CardTitle>
              <CardDescription>{servico ? servico : "Barras: valor compensado · traço: meta do mês (teto)"}</CardDescription>
            </div>
            <div className="flex flex-wrap gap-3 text-caption text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-azul-700" /> Compensado</span>
              {!servico && <span className="flex items-center gap-1.5"><span className="h-0.5 w-3 bg-foreground" /> Meta</span>}
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto"><div className="min-w-[520px]">
            <div className="flex h-56 items-end gap-2 border-b pb-px">
              {porMes.map((m) => {
                const mt = meta.get(m.chave) ?? 0;
                const acima = !servico && m.valor > mt;
                return (
                  <div
                    key={m.chave}
                    className="group relative flex h-full flex-1 flex-col items-center justify-end"
                    title={`${rotuloMes(m.chave)}: ${fmtBRL(m.valor)}${servico ? "" : ` · meta ${fmtBRL(mt)}`}`}
                  >
                    <div
                      className={`w-full max-w-10 rounded-t-[4px] ${acima ? "bg-destructive" : "bg-azul-700"} group-hover:opacity-90`}
                      style={{ height: `${(m.valor / max) * 92}%` }}
                    />
                    {!servico && <div className="absolute h-0.5 w-[70%] max-w-12 bg-foreground" style={{ bottom: `${(mt / max) * 92}%` }} />}
                  </div>
                );
              })}
            </div>
            <div className="mt-2 flex gap-2">
              {porMes.map((m) => (
                <span key={m.chave} className="flex-1 text-center text-[11px] text-muted-foreground">
                  {rotuloMes(m.chave)}
                </span>
              ))}
            </div>
            </div></div>
            {!servico && <p className="mt-3 text-caption text-muted-foreground">Barras em vermelho: competência acima da meta.</p>}
          </CardContent>
        </Card>

        {/* Os dois cartões dividem a altura do gráfico ao lado, sem vão embaixo da coluna. */}
        <div className="flex flex-col gap-4 xl:col-span-4">
          <Card className="xl:flex-1">
            <CardHeader>
              <div>
                <CardTitle>Por característica</CardTitle>
                <CardDescription>Urbano × rural</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col justify-center">
              <ListaBarras itens={soma(linhas, (l) => l.caracteristica, (l) => l.valor)} formato={(v) => fmtBRL(v, true)} colunaRotulo="5rem" />
            </CardContent>
          </Card>
          <Card className="xl:flex-1">
            <CardHeader>
              <div>
                <CardTitle>Por área</CardTitle>
                <CardDescription>Área responsável pelo serviço</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col justify-center">
              <ListaBarras itens={soma(linhas, (l) => l.area, (l) => l.valor)} formato={(v) => fmtBRL(v, true)} colunaRotulo="5.5rem" />
            </CardContent>
          </Card>
        </div>
      </section>

      {!servico && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Valor compensado por serviço</CardTitle>
              <CardDescription>Acumulado no ano · participação no total</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <ListaBarras
              itens={soma(linhas, (l) => l.servico, (l) => l.valor).map((s) => ({ ...s, detalhe: fmtPct((s.valor / total) * 100) }))}
              formato={(v) => fmtBRL(v, true)}
              colunaRotulo="14rem"
            />
          </CardContent>
        </Card>
      )}

      <TituloSecao titulo="Serviços fechados e prazo" descricao="Origem da compensação: serviços concluídos fora do prazo regulatório" />
      <AnaliseFechados servico={servico} dados={fechados} backlog={backlog} />
    </>
  );
}
