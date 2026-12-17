"use client";

import { useMemo, useState } from "react";
import { AlarmClock, Banknote, Construction, Database, Hourglass, Inbox } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CabecalhoPagina } from "@/components/shell";
import { MUNICIPIO_POR_CHAVE, REGIONAL_NOME } from "@/lib/radar";
import type { DadosBacklog, LinhaBacklog } from "@/lib/tipos-snowflake";
import { ExtrairBase } from "@/components/extrair-base";
import { base as criarBase } from "@/lib/exportar";
import { linhaClicavel } from "@/components/popup-detalhes";
import { fmt, fmtBRL, fmtPct, Indicador, ListaBarras, soma } from "./kit";
import { PopupNota } from "./popup-nota";

type Linha = {
  nota: string;
  municipio: string;
  servico: string;
  statusCcs: string;
  obra: boolean;
  grupo: string;
  gerencia: string;
  manutencao: boolean;
  medida: string | null;
  foraPrazo: boolean;
  diasAtraso: number;
  valorMulta: number;
};

const FAIXAS = [
  { rotulo: "No prazo", teste: (d: number) => d <= 0, cor: "bg-success" },
  { rotulo: "1 a 5 dias", teste: (d: number) => d >= 1 && d <= 5, cor: "bg-atraso-1" },
  { rotulo: "6 a 15 dias", teste: (d: number) => d >= 6 && d <= 15, cor: "bg-atraso-2" },
  { rotulo: "16 a 30 dias", teste: (d: number) => d >= 16 && d <= 30, cor: "bg-atraso-3" },
  { rotulo: "Mais de 30 dias", teste: (d: number) => d > 30, cor: "bg-atraso-4" },
];

const SEM_MEDIDA = "Sem medida informada";
const nomeMunicipio = (chave: string) => MUNICIPIO_POR_CHAVE.get(chave)?.nome ?? chave;
const contar = (linhas: Linha[], chave: (l: Linha) => string) => soma(linhas, chave, () => 1);

export function PaginaBacklog({ dados }: { dados: DadosBacklog }) {
  const BRUTO = dados as unknown as { geradoEm: string | null; exemplo: boolean; linhas: Linha[] };
  const { LINHAS, SERVICOS, STATUS } = useMemo(() => {
    // Somente Regional Sul
    const LINHAS = BRUTO.linhas.filter((l) => MUNICIPIO_POR_CHAVE.has(l.municipio));
    const ordenar = (v: string[]) => [...new Set(v)].sort((a, b) => a.localeCompare(b, "pt-BR"));
    return { LINHAS, SERVICOS: ordenar(LINHAS.map((l) => l.servico)), STATUS: ordenar(LINHAS.map((l) => l.statusCcs)) };
  }, [BRUTO]);
  const [servico, setServico] = useState("");
  const [municipio, setMunicipio] = useState("");
  const [statusSel, setStatusSel] = useState<string[]>([]);
  const [notaAberta, setNotaAberta] = useState<LinhaBacklog | null>(null);
  // base: filtros de serviço/município; o bloco de status usa a base para continuar mostrando todos os status
  const base = LINHAS.filter((l) => (!servico || l.servico === servico) && (!municipio || l.municipio === municipio));
  const linhas = base.filter((l) => !statusSel.length || statusSel.includes(l.statusCcs));
  const alternarStatus = (st: string) => setStatusSel((a) => (a.includes(st) ? a.filter((x) => x !== st) : [...a, st]));

  const fora = linhas.filter((l) => l.foraPrazo);
  const multa = fora.reduce((a, l) => a + l.valorMulta, 0);
  const comObra = linhas.filter((l) => l.obra);
  const manutencao = linhas.filter((l) => l.manutencao);
  const atrasoMedio = fora.length ? fora.reduce((a, l) => a + l.diasAtraso, 0) / fora.length : 0;
  const top15 = [...fora].sort((a, b) => b.valorMulta - a.valorMulta).slice(0, 15);

  // Backlog com obras por serviço (com obra × sem obra)
  const obrasPorServico = SERVICOS.map((s) => {
    const doServico = linhas.filter((l) => l.servico === s);
    return { servico: s, com: doServico.filter((l) => l.obra).length, sem: doServico.filter((l) => !l.obra).length };
  })
    .filter((s) => s.com + s.sem > 0)
    .sort((a, b) => b.com - a.com || b.sem - a.sem);
  const maxObra = Math.max(1, ...obrasPorServico.map((s) => s.com + s.sem));

  // Status CCS com quantidade e fora do prazo
  const status = contar(base, (l) => l.statusCcs)
    .sort((a, b) => a.chave.localeCompare(b.chave, "pt-BR"))
    .map((s) => ({ ...s, fora: base.filter((l) => l.statusCcs === s.chave && l.foraPrazo).length }));
  const maxStatus = Math.max(1, ...status.map((s) => s.valor));

  const medidas = contar(linhas, (l) => l.medida ?? SEM_MEDIDA);

  const faixas = FAIXAS.map((f) => ({ ...f, qtd: linhas.filter((l) => f.teste(l.foraPrazo ? Math.max(l.diasAtraso, 1) : 0)).length }));

  return (
    <>
      <CabecalhoPagina
        titulo="Anexo IV · Backlog"
        descricao={`Regional ${REGIONAL_NOME} · serviços pendentes, situação no CCS, obras, pendências de manutenção e multas em risco`}
        acoes={
          <>
            <Badge variant="info" className="h-9 rounded-md px-3 text-body">Regional {REGIONAL_NOME}</Badge>
            <Select aria-label="Município" value={municipio} onChange={(e) => setMunicipio(e.target.value)} className="w-52">
              <option value="">Todos os municípios</option>
              {[...new Set(LINHAS.map((l) => l.municipio))]
                .sort((a, b) => nomeMunicipio(a).localeCompare(nomeMunicipio(b), "pt-BR"))
                .map((m) => (
                  <option key={m} value={m}>{nomeMunicipio(m)}</option>
                ))}
            </Select>
            <Select aria-label="Serviço" value={servico} onChange={(e) => setServico(e.target.value)} className="w-56">
              <option value="">Todos os serviços</option>
              {SERVICOS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
            <ExtrairBase
              bases={() => [
                criarBase("Backlog do Anexo IV", "anexo-iv-backlog", linhas as unknown as LinhaBacklog[], [
                  { titulo: "Nota", valor: (l) => l.nota },
                  { titulo: "Município", valor: (l) => nomeMunicipio(l.municipio) },
                  { titulo: "Serviço", valor: (l) => l.servico },
                  { titulo: "Grupo", valor: (l) => l.grupo },
                  { titulo: "Status CCS", valor: (l) => l.statusCcs },
                  { titulo: "Gerência", valor: (l) => l.gerencia },
                  { titulo: "Obra", valor: (l) => l.obra },
                  { titulo: "Manutenção", valor: (l) => l.manutencao },
                  { titulo: "Medida pendente", valor: (l) => l.medida },
                  { titulo: "Carteira", valor: (l) => l.carteira },
                  { titulo: "Giro", valor: (l) => l.giro },
                  { titulo: "Abertura", valor: (l) => l.abertura },
                  { titulo: "Prazo", valor: (l) => l.prazo },
                  { titulo: "Fora do prazo", valor: (l) => l.foraPrazo },
                  { titulo: "Dias de atraso", valor: (l) => l.diasAtraso },
                  { titulo: "Valor da multa (R$)", valor: (l) => l.valorMulta },
                ]),
              ]}
            />
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtro de status CCS">
        <span className="text-caption font-medium text-muted-foreground">Status CCS</span>
        {STATUS.map((st) => {
          const ativo = statusSel.includes(st);
          return (
            <button
              key={st}
              type="button"
              aria-pressed={ativo}
              onClick={() => alternarStatus(st)}
              className={`h-8 rounded-full border px-3 text-caption font-medium transition-colors ${
                ativo ? "border-primary bg-primary text-primary-foreground" : "bg-card text-foreground hover:bg-muted"
              }`}
            >
              {st}
              <span className="ml-1.5 tabular opacity-70">{fmt(LINHAS.filter((l) => l.statusCcs === st).length)}</span>
            </button>
          );
        })}
        {statusSel.length > 0 && (
          <button type="button" onClick={() => setStatusSel([])} className="text-caption font-medium text-info hover:underline">
            Limpar ({statusSel.length})
          </button>
        )}
      </div>

      {BRUTO.exemplo && (
        <Alert variant="warning">
          <Database />
          <AlertTitle>Dados de exemplo</AlertTitle>
          <AlertDescription>
            Colunas já mapeadas para SB_ATENDIMENTO.EQTL_PA.ANEXOIV_PENDENTES_BASE. Os valores reais entram quando o script scripts/exportar_snowflake.py
            for executado no seu computador (login SSO).
          </AlertDescription>
        </Alert>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Indicador rotulo="Backlog total" valor={fmt(linhas.length)} detalhe="serviços pendentes" Icone={Inbox} />
        <Indicador
          rotulo="Fora do prazo"
          valor={fmt(fora.length)}
          detalhe={`${fmtPct(linhas.length ? (fora.length / linhas.length) * 100 : 0)} do backlog`}
          Icone={AlarmClock}
          tom={fora.length ? "critico" : "sucesso"}
        />
        <Indicador rotulo="Multa potencial" valor={fmtBRL(multa, true)} detalhe="serviços fora do prazo" Icone={Banknote} tom={multa ? "critico" : "sucesso"} />
        <Indicador
          rotulo="Com obra"
          valor={fmt(comObra.length)}
          detalhe={`${fmt(comObra.filter((l) => l.foraPrazo).length)} fora do prazo`}
          Icone={Construction}
          tom="atencao"
        />
        <Indicador rotulo="Atraso médio" valor={`${atrasoMedio.toFixed(1).replace(".", ",")} dias`} detalhe="entre os fora do prazo" Icone={Hourglass} tom="atencao" />
      </section>

      <section className="grid gap-4 xl:grid-cols-12">
        <Card className="xl:col-span-7">
          <CardHeader>
            <div>
              <CardTitle>Backlog com obras</CardTitle>
              <CardDescription>Serviços pendentes por serviço · com obra × sem obra</CardDescription>
            </div>
            <div className="flex flex-wrap gap-3 text-caption text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-azul-700" /> Com obra</span>
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-azul-300" /> Sem obra</span>
            </div>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {obrasPorServico.map((s) => (
                <li
                  key={s.servico}
                  className="group grid grid-cols-[minmax(0,8rem)_1fr_auto] sm:grid-cols-[16rem_1fr_auto] items-center gap-3 text-body"
                  title={`${s.servico}: ${s.com} com obra · ${s.sem} sem obra`}
                >
                  <span className="truncate text-muted-foreground group-hover:text-foreground">{s.servico}</span>
                  <span className="flex h-4 gap-0.5">
                    {s.com > 0 && <span className="h-full rounded-l-[2px] bg-azul-700" style={{ width: `${(s.com / maxObra) * 100}%` }} />}
                    {s.sem > 0 && <span className="h-full rounded-r-[4px] bg-azul-300" style={{ width: `${(s.sem / maxObra) * 100}%` }} />}
                  </span>
                  <span className="text-right font-medium tabular">
                    {fmt(s.com)}
                    <span className="ml-1 text-caption font-normal text-muted-foreground">/ {fmt(s.com + s.sem)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card className="xl:col-span-5">
          <CardHeader>
            <div>
              <CardTitle>Backlog por status CCS</CardTitle>
              <CardDescription>Todos os status existentes · quantidade e quantos já estão fora do prazo</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {status.map((s) => (
                <li key={s.chave} className={statusSel.length && !statusSel.includes(s.chave) ? "opacity-40" : ""} title={`${s.chave}: ${s.valor} pendentes, ${s.fora} fora do prazo`}>
                  <div className="flex items-baseline justify-between text-body">
                    <span>{s.chave}</span>
                    <span className="tabular">
                      <span className="font-medium">{fmt(s.valor)}</span>
                      <span className="ml-2 text-caption text-destructive">{fmt(s.fora)} fora</span>
                    </span>
                  </div>
                  <div className="mt-1 flex h-2 gap-0.5 overflow-hidden rounded-full bg-muted">
                    <span className="h-full bg-destructive" style={{ width: `${(s.fora / maxStatus) * 100}%` }} />
                    <span className="h-full bg-azul-700" style={{ width: `${((s.valor - s.fora) / maxStatus) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap gap-3 text-caption text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-destructive" /> Fora do prazo</span>
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-azul-700" /> No prazo</span>
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4 xl:grid-cols-12">
        <Card className="xl:col-span-5">
          <CardHeader>
            <div>
              <CardTitle>Status do prazo</CardTitle>
              <CardDescription>Situação regulatória de cada nota pendente</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <ListaBarras
              itens={[
                { chave: "Fora do prazo (FP)", valor: fora.length },
                { chave: "No prazo (NP)", valor: linhas.length - fora.length },
              ]}
              colunaRotulo="10rem"
              tom="bg-azul-700"
            />
          </CardContent>
        </Card>
        <Card className="xl:col-span-7">
          <CardHeader>
            <div>
              <CardTitle>Medida pendente (todos os status)</CardTitle>
              <CardDescription>
                {fmt(medidas.length)} medidas diferentes · quantidade e quantas estão fora do prazo
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <ListaBarras
              itens={medidas.map((m) => ({ ...m, detalhe: `${fmt(fora.filter((l) => (l.medida ?? SEM_MEDIDA) === m.chave).length)} fora` }))}
              colunaRotulo="16rem"
            />
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4 xl:grid-cols-12">
        <Card className="xl:col-span-5">
          <CardHeader>
            <div>
              <CardTitle>Pendência de manutenção</CardTitle>
              <CardDescription>
                {fmt(manutencao.length)} serviços na gerência de Manutenção · multa potencial{" "}
                {fmtBRL(manutencao.filter((l) => l.foraPrazo).reduce((a, l) => a + l.valorMulta, 0), true)}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <ListaBarras
              itens={contar(manutencao, (l) => l.medida ?? SEM_MEDIDA).map((p) => ({
                ...p,
                detalhe: `${fmt(manutencao.filter((l) => (l.medida ?? SEM_MEDIDA) === p.chave && l.foraPrazo).length)} fora`,
              }))}
              colunaRotulo="10rem"
              tom="bg-warning"
            />
          </CardContent>
        </Card>

        <Card className="xl:col-span-7">
          <CardHeader>
            <div>
              <CardTitle>Aging do backlog</CardTitle>
              <CardDescription>Dias além do prazo regulatório</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex h-3 gap-0.5 overflow-hidden rounded-full">
              {faixas.filter((f) => f.qtd).map((f) => (
                <span key={f.rotulo} className={f.cor} style={{ width: `${(f.qtd / Math.max(1, linhas.length)) * 100}%` }} title={`${f.rotulo}: ${f.qtd}`} />
              ))}
            </div>
            <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
              {faixas.map((f) => (
                <li key={f.rotulo} className="rounded-md border p-3">
                  <span className="flex items-center gap-1.5 text-caption text-muted-foreground">
                    <span className={`size-2.5 rounded-sm ${f.cor}`} /> {f.rotulo}
                  </span>
                  <p className="mt-1 text-title font-semibold tabular">{fmt(f.qtd)}</p>
                  <p className="text-caption text-muted-foreground tabular">{fmtPct(linhas.length ? (f.qtd / linhas.length) * 100 : 0)}</p>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>15 maiores multas fora do prazo</CardTitle>
            <CardDescription>Priorize estas notas: maior valor de compensação em risco · clique numa linha para ver todos os detalhes</CardDescription>
          </div>
          <Badge variant="destructive">{fmtBRL(top15.reduce((a, l) => a + l.valorMulta, 0), true)} nas 15 notas</Badge>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">#</TableHead>
                <TableHead>Nota</TableHead>
                <TableHead>Município</TableHead>
                <TableHead>Serviço</TableHead>
                <TableHead>Status CCS</TableHead>
                <TableHead>Obra / medida pendente</TableHead>
                <TableHead className="text-right">Dias de atraso</TableHead>
                <TableHead className="text-right">Multa</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {top15.map((l, i) => (
                <TableRow key={l.nota} {...linhaClicavel(() => setNotaAberta(l as unknown as LinhaBacklog), `Ver detalhes da nota ${l.nota}`)}>
                  <TableCell className="text-muted-foreground tabular">{i + 1}</TableCell>
                  <TableCell className="font-medium tabular">{l.nota}</TableCell>
                  <TableCell>{nomeMunicipio(l.municipio)}</TableCell>
                  <TableCell className="max-w-64 truncate" title={l.servico}>{l.servico}</TableCell>
                  <TableCell className="whitespace-normal">{l.statusCcs}</TableCell>
                  <TableCell className="max-w-52 space-x-1 truncate">
                    {l.obra && <Badge variant="info">Obra</Badge>}
                    {l.manutencao && <Badge variant="warning">Manutenção</Badge>}
                    {l.medida && <span className="text-caption text-muted-foreground" title={l.medida}>{l.medida}</span>}
                    {!l.obra && !l.manutencao && !l.medida && <span className="text-muted-foreground">—</span>}
                  </TableCell>
                  <TableCell className="text-right tabular">{fmt(l.diasAtraso)}</TableCell>
                  <TableCell className="text-right font-medium tabular">{fmtBRL(l.valorMulta)}</TableCell>
                </TableRow>
              ))}
              {!top15.length && (
                <TableRow>
                  <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">Nenhum serviço fora do prazo.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <PopupNota nota={notaAberta} dataBase={dados.dataBase} onFechar={() => setNotaAberta(null)} />

      <section className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Fora do prazo por município</CardTitle>
              <CardDescription>Quantidade e multa potencial · 10 maiores</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <ListaBarras
              itens={soma(fora, (l) => l.municipio, (l) => l.valorMulta)
                .slice(0, 10)
                .map((m) => ({ chave: nomeMunicipio(m.chave), valor: m.valor, detalhe: `${fora.filter((l) => l.municipio === m.chave).length} notas` }))}
              formato={(v) => fmtBRL(v, true)}
              colunaRotulo="11rem"
              tom="bg-destructive"
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Backlog por serviço</CardTitle>
              <CardDescription>Pendentes · participação fora do prazo</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <ListaBarras
              itens={contar(linhas, (l) => l.servico).map((s) => {
                const f = fora.filter((l) => l.servico === s.chave).length;
                return { ...s, detalhe: `${fmtPct((f / s.valor) * 100)} fora` };
              })}
              colunaRotulo="16rem"
            />
          </CardContent>
        </Card>
      </section>
    </>
  );
}
