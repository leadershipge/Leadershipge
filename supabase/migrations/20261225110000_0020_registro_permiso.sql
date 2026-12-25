-- La función registro (service_role) lee la invitación antes de crear la cuenta.
grant execute on function public.invitacion_ver(text) to service_role;
