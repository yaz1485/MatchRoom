-- =========================================================
-- INTEGRACIÓN CON SUPABASE AUTH + POLÍTICAS RLS
-- Ejecuta este script en: Supabase Dashboard > SQL Editor
-- =========================================================
--
-- MOTIVO:
--   Tu tabla "usuario" tiene su propio id (uuid_generate_v4()) y una
--   columna "contrasena_hash". Para usar Supabase Auth (auth.signUp /
--   signInWithPassword) debemos hacer que usuario.id_usuario sea IGUAL
--   al id de auth.users (auth.uid()). Así las políticas RLS funcionan.
--
--   La contraseña la administra Supabase Auth, por lo que
--   "contrasena_hash" deja de usarse.
-- =========================================================

-- 1) "contrasena_hash" ya no la maneja la app (la maneja Supabase Auth)
ALTER TABLE usuario ALTER COLUMN contrasena_hash DROP NOT NULL;

-- 2) Al registrarse en Supabase Auth, crear automáticamente la fila en usuario
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO public.usuario (id_usuario, nombre, correo, contrasena_hash)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'nombre', split_part(NEW.email, '@', 1)),
        NEW.email,
        ''
    )
    ON CONFLICT (id_usuario) DO NOTHING;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3) Backfill: crea filas de usuario para cuentas que ya existan en Auth
INSERT INTO public.usuario (id_usuario, nombre, correo, contrasena_hash)
SELECT
    u.id,
    COALESCE(u.raw_user_meta_data->>'nombre', split_part(u.email, '@', 1)),
    u.email,
    ''
FROM auth.users u
ON CONFLICT (id_usuario) DO NOTHING;

-- =========================================================
-- POLÍTICAS RLS
-- Con RLS activado y sin políticas, el cliente no puede LEER nada,
-- por eso el feed aparecía vacío. Estas políticas lo habilitan.
-- =========================================================

-- ---------- usuario ----------
DROP POLICY IF EXISTS "usuario_ver_activos" ON usuario;
CREATE POLICY "usuario_ver_activos"
ON usuario FOR SELECT
TO authenticated
USING (estado = 'activo');

DROP POLICY IF EXISTS "usuario_editar_propio" ON usuario;
CREATE POLICY "usuario_editar_propio"
ON usuario FOR UPDATE
TO authenticated
USING (id_usuario = auth.uid());

-- ---------- perfil_estilo_vida ----------
-- (ya tenías SELECT/UPDATE del propio perfil; agregamos lectura de todos
--  para poder calcular/mostrar compatibilidad entre roomies)
DROP POLICY IF EXISTS "perfil_ver_todos" ON perfil_estilo_vida;
CREATE POLICY "perfil_ver_todos"
ON perfil_estilo_vida FOR SELECT
TO authenticated
USING (true);

DROP POLICY IF EXISTS "perfil_crear_propio" ON perfil_estilo_vida;
CREATE POLICY "perfil_crear_propio"
ON perfil_estilo_vida FOR INSERT
TO authenticated
WITH CHECK (id_usuario = auth.uid());

-- ---------- zona_interes ----------
DROP POLICY IF EXISTS "zona_ver_todas" ON zona_interes;
CREATE POLICY "zona_ver_todas"
ON zona_interes FOR SELECT
TO authenticated
USING (true);

DROP POLICY IF EXISTS "zona_gestionar_propia" ON zona_interes;
CREATE POLICY "zona_gestionar_propia"
ON zona_interes FOR ALL
TO authenticated
USING (id_usuario = auth.uid())
WITH CHECK (id_usuario = auth.uid());

-- ---------- compatibilidad ----------
-- (tu política "usuario_ver_su_compatibilidad" ya cubre el SELECT)
-- La escritura la suele hacer un job/proceso del modelo, no el cliente.

-- ---------- match_contacto ----------
DROP POLICY IF EXISTS "match_ver_participante" ON match_contacto;
CREATE POLICY "match_ver_participante"
ON match_contacto FOR SELECT
TO authenticated
USING (id_solicitante = auth.uid() OR id_solicitado = auth.uid());

DROP POLICY IF EXISTS "match_crear_solicitud" ON match_contacto;
CREATE POLICY "match_crear_solicitud"
ON match_contacto FOR INSERT
TO authenticated
WITH CHECK (id_solicitante = auth.uid());

DROP POLICY IF EXISTS "match_responder" ON match_contacto;
CREATE POLICY "match_responder"
ON match_contacto FOR UPDATE
TO authenticated
USING (id_solicitante = auth.uid() OR id_solicitado = auth.uid())
WITH CHECK (id_solicitante = auth.uid() OR id_solicitado = auth.uid());

DROP POLICY IF EXISTS "match_cancelar_propia" ON match_contacto;
CREATE POLICY "match_cancelar_propia"
ON match_contacto FOR DELETE
TO authenticated
USING (id_solicitante = auth.uid());

-- ---------- resena (opcional, lectura para todos los autenticados) ----------
DROP POLICY IF EXISTS "resena_ver_todas" ON resena;
CREATE POLICY "resena_ver_todas"
ON resena FOR SELECT
TO authenticated
USING (true);

DROP POLICY IF EXISTS "resena_crear_propia" ON resena;
CREATE POLICY "resena_crear_propia"
ON resena FOR INSERT
TO authenticated
WITH CHECK (id_autor = auth.uid());
