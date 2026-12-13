-- Creada desde el panel; solo la usa el event trigger, no debe exponerse vía /rest/v1/rpc.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
