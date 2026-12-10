"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { AlertCircle, Info, Loader2, LogIn } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { entrar, type EstadoLogin } from "./actions";

export function FormLogin({ configurado }: { configurado: boolean }) {
  const next = useSearchParams().get("next") ?? "/";
  const [estado, acao, enviando] = useActionState<EstadoLogin, FormData>(entrar, {});

  if (!configurado) {
    return (
      <Alert variant="warning">
        <Info />
        <AlertTitle>Login ainda não configurado</AlertTitle>
        <AlertDescription>
          <p>
            Este ambiente não tem as variáveis <code>NEXT_PUBLIC_SUPABASE_URL</code> e{" "}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>. O painel está aberto em modo demonstração.
          </p>
          <Link href="/" className="mt-2 inline-block font-medium text-primary underline underline-offset-2">
            Ir para o painel
          </Link>
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <form action={acao} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      {estado.erro && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Não foi possível entrar</AlertTitle>
          <AlertDescription>{estado.erro}</AlertDescription>
        </Alert>
      )}
      <label className="block space-y-1.5">
        <span className="text-body font-medium text-foreground">E-mail</span>
        <Input key={estado.email} defaultValue={estado.email} name="email" type="email" autoComplete="email" required placeholder="nome@equatorialenergia.com.br" />
      </label>
      <label className="block space-y-1.5">
        <span className="text-body font-medium text-foreground">Senha</span>
        <Input name="senha" type="password" autoComplete="current-password" required />
      </label>
      <Button type="submit" className="w-full" disabled={enviando}>
        {enviando ? <Loader2 className="animate-spin" /> : <LogIn />}
        Entrar
      </Button>
      <p className="text-caption text-muted-foreground">Esqueceu a senha? Fale com o administrador do MRE 360.</p>
    </form>
  );
}
