"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { AlertOctagon, AlertTriangle, CheckCircle2, Database, MapPin, MinusCircle, X } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CabecalhoPagina } from "@/components/shell";
import {
  calcularRisco,
  COR_NIVEL,
  DEMANDAS_ABERTAS_EXEMPLO,
  FONTES,
  MUNICIPIO_POR_CHAVE,
  MUNICIPIOS,
  REGIONAL_NOME,
  type Fonte,
  type Nivel,
} from "@/lib/radar";
import { useDemandas } from "@/lib/store-demandas";
import { ExtrairBase } from "@/components/extrair-base";
import { base, type Coluna } from "@/lib/exportar";
import type { SinaisSnowflake } from "@/lib/tipos-snowflake";
import { cn } from "@/lib/utils";

const MapaLeaflet = dynamic(() => import("./mapa-leaflet"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-caption text-muted-foreground">Carregando mapa…</div>,
});

const NIVEL_UI: Record<Nivel, { Icone: typeof AlertOctagon; variant: "destructive" | "warning" | "success" | "neutral"; desc: string }> = {
  Crítico: { Icone: AlertOctagon, variant: "destructive", desc: "índice ≥ 70 e 3+ sinais" },
  Atenção: { Icone: AlertTriangle, variant: "warning", desc: "índice ≥ 40 e 3+ sinais, ou MP" },
  "Baixo Risco": { Icone: CheckCircle2, variant: "success", desc: "sinais abaixo dos limites" },
  "Sem Evidências": { Icone: MinusCircle, variant: "neutral", desc: "nenhum sinal no período" },
};
const NIVEIS_ORDEM = Object.keys(NIVEL_UI) as Nivel[];
const titulo = (t: string) => t.charAt(0) + t.slice(1).toLowerCase();

export function PaginaMapaCalor({ snowflake }: { snowflake: SinaisSnowflake }) {
  const cadastradas = useDemandas();
  const [fontes, setFontes] = useState<Set<Fonte>>(() => new Set(Object.keys(FONTES) as Fonte[]));
  const [nivelFiltro, setNivelFiltro] = useState<Nivel | "">("");
  const [sel, setSel] = useState("");

  const alternar = (f: Fonte) =>
    setFontes((s) => {
      const n = new Set(s);
      if (n.has(f)) n.delete(f);
      else n.add(f);
      return n;
    });

  const todos = useMemo(
    () =>
      calcularRisco(
        [...DEMANDAS_ABERTAS_EXEMPLO, ...cadastradas.map((d) => ({ municipio: d.municipio, origem: d.origem, criticidade: d.criticidade }))],
        fontes,
        snowflake,
      ),
    [cadastradas, fontes, snowflake],
  );
  const riscos = todos.filter((r) => !nivelFiltro || r.nivel === nivelFiltro);
  const contagem = (n: Nivel) => (n === "Sem Evidências" ? MUNICIPIOS.length - todos.length : todos.filter((r) => r.nivel === n).length);
  const municipioSel = sel ? MUNICIPIO_POR_CHAVE.get(sel) : undefined;
  const riscoSel = todos.find((r) => r.municipio.chave === sel);
  const temSnowflake = Object.keys(snowflake.municipios).length > 0;
  const fontesAtivas = (Object.keys(FONTES) as Fonte[]).filter((f) => fontes.has(f));

  return (
    <>
      <CabecalhoPagina
        titulo="Mapa de calor"
        descricao={`Concentração de sinais por município da Regional ${REGIONAL_NOME}: demandas, reclamações fechadas, Anexo IV e notícias.`}
        acoes={
          <>
            <Badge variant="info" className="h-9 rounded-md px-3 text-body">Regional {REGIONAL_NOME} · {MUNICIPIOS.length} municípios</Badge>
            <Select aria-label="Município" value={sel} onChange={(e) => setSel(e.target.value)} className="w-56">
              <option value="">Localizar município</option>
              {MUNICIPIOS.map((m) => (
                <option key={m.chave} value={m.chave}>
                  {m.nome}
                </option>
              ))}
            </Select>
            <ExtrairBase
              bases={() => [
                base("Risco por município", "mapa-de-calor", riscos, [
                  { titulo: "Município", valor: (r) => r.municipio.nome },
                  { titulo: "IBGE", valor: (r) => r.municipio.ibge },
                  { titulo: "População", valor: (r) => r.municipio.pop },
                  ...fontesAtivas.map((f): Coluna<(typeof riscos)[number]> => ({ titulo: FONTES[f].rotulo, valor: (r) => r.porFonte[f] ?? 0 })),
                  { titulo: "Sinais", valor: (r) => r.sinais },
                  { titulo: "Pontos", valor: (r) => Math.round(r.pontos * 100) / 100 },
                  { titulo: "Índice (0-100)", valor: (r) => r.indice },
                  { titulo: "Nível", valor: (r) => r.nivel },
                  { titulo: "Demanda do MP", valor: (r) => r.temMP },
                ]),
              ]}
            />
          </>
        }
      />

      {!temSnowflake && (
        <Alert variant="info">
          <Database />
          <AlertTitle>Reclamações fechadas e Anexo IV ainda não exportados do Snowflake</AlertTitle>
          <AlertDescription>
            Rode scripts/exportar_snowflake.py para incluir essas fontes. Hoje o mapa usa as demandas do MRE 360 e as notícias do Radar.
          </AlertDescription>
        </Alert>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Municípios por nível">
        {NIVEIS_ORDEM.map((n) => {
          const { Icone, desc } = NIVEL_UI[n];
          const ativo = nivelFiltro === n;
          return (
            <button
              key={n}
              type="button"
              aria-pressed={ativo}
              onClick={() => setNivelFiltro(ativo ? "" : n)}
              className={cn(
                "rounded-lg border bg-card p-4 text-left shadow-card transition-colors hover:border-azul-600/40",
                ativo && "border-azul-700 ring-2 ring-azul-700/15",
              )}
            >
              <span className="flex items-center justify-between">
                <span className="text-caption font-medium text-muted-foreground">{n}</span>
                <Icone className="size-4" style={{ color: COR_NIVEL[n] }} />
              </span>
              <span className="mt-2 block text-metric font-semibold tabular">{contagem(n)}</span>
              <span className="mt-0.5 block text-caption text-muted-foreground">{desc}</span>
            </button>
          );
        })}
      </section>

      {/* Mapa e Top 15 lado a lado em partes iguais. O mapa ocupava 2/3 da largura e 560px
          de altura; a pedido do usuário ficou com cerca de metade da área e o Top 15 cresceu. */}
      <section className="grid items-start gap-4 xl:grid-cols-12">
        <Card className="xl:col-span-6">
          <CardHeader className="flex-wrap border-b pb-4">
            <div>
              <CardTitle>Regional {REGIONAL_NOME} · índice de risco por município</CardTitle>
              <CardDescription>Modelo do Radar Equatorial: 50% volume + 50% intensidade por 10 mil habitantes</CardDescription>
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Fontes">
              {(Object.keys(FONTES) as Fonte[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={fontes.has(f)}
                  title={FONTES[f].detalhe}
                  onClick={() => alternar(f)}
                  className={cn(
                    "inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-caption transition-colors",
                    fontes.has(f) ? "border-azul-700 bg-azul-50 font-medium text-azul-900" : "border-input text-muted-foreground hover:bg-muted",
                  )}
                >
                  {f !== "mre" && f !== "web" && <Database className="size-3" />}
                  {FONTES[f].rotulo}
                </button>
              ))}
            </div>
          </CardHeader>
          <div className="relative z-0 h-[420px]">
            <MapaLeaflet riscos={riscos} selecionado={municipioSel} onSelecionar={(m) => setSel(m.chave)} />
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-5 py-3 text-caption text-muted-foreground">
            {NIVEIS_ORDEM.map((n) => (
              <span key={n} className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full ring-2 ring-white" style={{ backgroundColor: COR_NIVEL[n] }} /> {n}
              </span>
            ))}
            <span className="ml-auto">Tamanho do ponto = quantidade de sinais · clique para detalhar</span>
          </div>
        </Card>

        {/* Coluna lateral só fica fixa se couber na janela; em tela baixa (notebook, zoom 150%)
            ela rola junto com a página, senão o fim dela ficava escondido. */}
        <div className="space-y-4 xl:top-20 xl:col-span-6 xl:[@media(min-height:820px)]:sticky">
          {municipioSel && (
            <Card>
              <CardHeader className="border-b pb-4">
                <div>
                  <CardTitle className="flex items-center gap-1.5">
                    <MapPin className="size-4 text-azul-700" /> {municipioSel.nome}
                  </CardTitle>
                  <CardDescription>
                    Regional {titulo(municipioSel.regional)} · {municipioSel.pop.toLocaleString("pt-BR")} habitantes
                  </CardDescription>
                </div>
                <Button variant="ghost" size="icon-sm" aria-label="Fechar detalhe" onClick={() => setSel("")}>
                  <X />
                </Button>
              </CardHeader>
              <CardContent className="space-y-3 pt-4">
                {(() => {
                  const n: Nivel = riscoSel?.nivel ?? "Sem Evidências";
                  const { Icone, variant } = NIVEL_UI[n];
                  return (
                    <div className="flex items-center justify-between">
                      <Badge variant={variant}>
                        <Icone /> {n}
                      </Badge>
                      <span className="text-body">
                        Índice <span className="font-semibold tabular">{riscoSel?.indice ?? 0}</span>
                        <span className="text-muted-foreground"> / 100</span>
                      </span>
                    </div>
                  );
                })()}
                <dl className="divide-y rounded-md border">
                  {fontesAtivas.map((f) => (
                    <div key={f} className="flex justify-between px-3 py-2 text-body">
                      <dt className="text-muted-foreground">{FONTES[f].rotulo}</dt>
                      <dd className="font-medium tabular">{riscoSel?.porFonte[f] ?? 0}</dd>
                    </div>
                  ))}
                </dl>
                {riscoSel?.temMP && <p className="text-caption text-warning">Há demanda do Ministério Público: o município fica no mínimo em Atenção.</p>}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="border-b pb-4">
              <div>
                <CardTitle>Top 15 ofensores</CardTitle>
                <CardDescription>Maiores índices com as fontes e filtros atuais</CardDescription>
              </div>
            </CardHeader>
            <ol className="divide-y">
              {riscos.slice(0, 15).map((r, i) => {
                const { Icone } = NIVEL_UI[r.nivel];
                return (
                  <li key={r.municipio.chave}>
                    <button
                      type="button"
                      onClick={() => setSel(r.municipio.chave)}
                      className={cn("flex h-12 w-full items-center gap-3 px-5 text-left text-title hover:bg-muted/60", sel === r.municipio.chave && "bg-azul-50")}
                    >
                      <span className="w-6 text-body text-subtle-foreground tabular">{i + 1}</span>
                      <Icone className="size-4" style={{ color: COR_NIVEL[r.nivel] }} aria-label={r.nivel} />
                      <span className="flex-1 truncate">{r.municipio.nome}</span>
                      <span className="text-body text-muted-foreground tabular">{r.sinais} sinais</span>
                      <span className="w-10 text-right text-title font-semibold tabular">{r.indice}</span>
                    </button>
                  </li>
                );
              })}
              {riscos.length === 0 && <li className="px-5 py-8 text-center text-caption text-muted-foreground">Nenhum município com sinais neste filtro.</li>}
            </ol>
          </Card>
        </div>
      </section>

      <Card>
        <CardHeader className="border-b pb-4">
          <div>
            <CardTitle>Detalhe por município</CardTitle>
            <CardDescription>{riscos.length} municípios com sinais · contagem por fonte</CardDescription>
          </div>
        </CardHeader>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Município</TableHead>
              {fontesAtivas.map((f) => (
                <TableHead key={f} className="text-right">
                  {FONTES[f].rotulo}
                </TableHead>
              ))}
              <TableHead className="text-right">Pontos</TableHead>
              <TableHead className="text-right">Índice</TableHead>
              <TableHead>Nível</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {riscos.map((r) => {
              const { Icone, variant } = NIVEL_UI[r.nivel];
              return (
                <TableRow key={r.municipio.chave} className="cursor-pointer" onClick={() => setSel(r.municipio.chave)}>
                  <TableCell className="font-medium">{r.municipio.nome}</TableCell>
                  {fontesAtivas.map((f) => (
                    <TableCell key={f} className="text-right tabular">
                      {r.porFonte[f] || <span className="text-subtle-foreground">–</span>}
                    </TableCell>
                  ))}
                  <TableCell className="text-right tabular">{r.pontos.toLocaleString("pt-BR")}</TableCell>
                  <TableCell className="text-right font-medium tabular">{r.indice}</TableCell>
                  <TableCell>
                    <Badge variant={variant}>
                      <Icone /> {r.nivel}
                    </Badge>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>
    </>
  );
}
