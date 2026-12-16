-- MRE 360 · Endurecimento das funções de perfis (aviso do Security Advisor do Supabase)
-- A função do gatilho não deve ser chamável pela API; nivel_atual() só para usuários logados.
-- Já aplicada no projeto Supabase "mre-360" em 16/12/2026.

revoke execute on function public.criar_perfil_novo_usuario() from public, anon, authenticated;
revoke execute on function public.nivel_atual() from public, anon;
grant execute on function public.nivel_atual() to authenticated;
