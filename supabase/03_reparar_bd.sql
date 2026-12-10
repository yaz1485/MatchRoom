-- =========================================================
-- MATCHROOM: COMPLETAR UNA BASE QUE YA TIENE TABLAS
-- Pega TODO en Supabase > SQL Editor y dale Run.
--
-- Este archivo basta por sí solo: ya incluye el registro automático y
-- los permisos del script 01. No borra tablas, columnas ni filas, y se
-- puede ejecutar varias veces. Si algo falla, no se aplica nada.
-- Al final muestra una tabla con el resultado.
-- =========================================================

BEGIN;

-- ---------- 1) Columnas que usa la app y podrían faltar ----------
DO $$ BEGIN
    CREATE TYPE public.nivel_tolerancia AS ENUM ('bajo', 'medio', 'alto');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE public.usuario
    ADD COLUMN IF NOT EXISTS contrasena_hash text,
    ADD COLUMN IF NOT EXISTS edad            integer,
    ADD COLUMN IF NOT EXISTS genero          text,
    ADD COLUMN IF NOT EXISTS foto_url        text,
    ADD COLUMN IF NOT EXISTS fecha_registro  timestamptz DEFAULT now(),
    ADD COLUMN IF NOT EXISTS estado          text DEFAULT 'activo';

ALTER TABLE public.perfil_estilo_vida
    ADD COLUMN IF NOT EXISTS hora_dormir         time,
    ADD COLUMN IF NOT EXISTS hora_despertar      time,
    ADD COLUMN IF NOT EXISTS nivel_limpieza      public.nivel_tolerancia DEFAULT 'medio',
    ADD COLUMN IF NOT EXISTS tolerancia_ruido    public.nivel_tolerancia DEFAULT 'medio',
    ADD COLUMN IF NOT EXISTS tolerancia_visitas  public.nivel_tolerancia DEFAULT 'medio',
    ADD COLUMN IF NOT EXISTS fuma                boolean DEFAULT false,
    ADD COLUMN IF NOT EXISTS consume_alcohol     boolean DEFAULT false,
    ADD COLUMN IF NOT EXISTS tiene_mascotas      boolean DEFAULT false,
    ADD COLUMN IF NOT EXISTS presupuesto_mensual numeric(10,2) DEFAULT 0,
    ADD COLUMN IF NOT EXISTS descripcion_libre   text,
    ADD COLUMN IF NOT EXISTS actualizado_en      timestamptz DEFAULT now();

ALTER TABLE public.zona_interes
    ADD COLUMN IF NOT EXISTS nombre_zona text,
    ADD COLUMN IF NOT EXISTS latitud     numeric(9,6),
    ADD COLUMN IF NOT EXISTS longitud    numeric(9,6),
    ADD COLUMN IF NOT EXISTS creado_en   timestamptz DEFAULT now();

ALTER TABLE public.compatibilidad
    ADD COLUMN IF NOT EXISTS puntaje_global      numeric(5,2),
    ADD COLUMN IF NOT EXISTS puntaje_horarios    numeric(5,2),
    ADD COLUMN IF NOT EXISTS puntaje_presupuesto numeric(5,2),
    ADD COLUMN IF NOT EXISTS puntaje_habitos     numeric(5,2),
    ADD COLUMN IF NOT EXISTS puntaje_sentimiento numeric(5,2),
    ADD COLUMN IF NOT EXISTS calculado_en        timestamptz DEFAULT now();

ALTER TABLE public.match_contacto
    ADD COLUMN IF NOT EXISTS estado              text DEFAULT 'pendiente',
    ADD COLUMN IF NOT EXISTS convivencia_exitosa boolean,
    ADD COLUMN IF NOT EXISTS fecha_solicitud     timestamptz DEFAULT now(),
    ADD COLUMN IF NOT EXISTS fecha_respuesta     timestamptz;

ALTER TABLE public.usuario ALTER COLUMN estado SET DEFAULT 'activo';
UPDATE public.usuario SET estado = 'activo' WHERE estado IS NULL;

-- ---------- 2) Valores obligatorios que la app no manda ----------
DO $$
DECLARE
    c record;
BEGIN
    -- Los id propios de cada tabla se generan solos
    FOR c IN
        SELECT table_name, column_name
        FROM information_schema.columns
        WHERE table_schema = 'public' AND data_type = 'uuid' AND column_default IS NULL
          AND (table_name, column_name) IN (
              ('perfil_estilo_vida', 'id_perfil'), ('zona_interes', 'id_zona'),
              ('compatibilidad', 'id_compatibilidad'), ('match_contacto', 'id_match'))
    LOOP
        EXECUTE format('ALTER TABLE public.%I ALTER COLUMN %I SET DEFAULT gen_random_uuid()',
                       c.table_name, c.column_name);
    END LOOP;

    -- Lo que la app puede dejar vacío deja de ser obligatorio
    FOR c IN
        SELECT table_name, column_name
        FROM information_schema.columns
        WHERE table_schema = 'public' AND is_nullable = 'NO'
          AND (
              (table_name = 'usuario' AND (column_name IN ('edad', 'genero')
                  OR (column_default IS NULL AND column_name NOT IN ('id_usuario', 'nombre', 'correo'))))
              OR (table_name = 'perfil_estilo_vida' AND (
                  column_name IN ('hora_dormir', 'hora_despertar', 'descripcion_libre')
                  OR (column_default IS NULL AND column_name NOT IN (
                      'id_perfil', 'id_usuario', 'nivel_limpieza', 'tolerancia_ruido',
                      'tolerancia_visitas', 'fuma', 'consume_alcohol', 'tiene_mascotas',
                      'presupuesto_mensual'))))
              OR (table_name = 'zona_interes' AND column_default IS NULL
                  AND column_name NOT IN ('id_zona', 'id_usuario', 'nombre_zona'))
          )
    LOOP
        EXECUTE format('ALTER TABLE public.%I ALTER COLUMN %I DROP NOT NULL',
                       c.table_name, c.column_name);
    END LOOP;
END $$;

-- ---------- 3) Un perfil por usuario y una solicitud por pareja ----------
CREATE UNIQUE INDEX IF NOT EXISTS matchroom_perfil_usuario_uidx
    ON public.perfil_estilo_vida (id_usuario);
CREATE UNIQUE INDEX IF NOT EXISTS matchroom_match_pareja_uidx
    ON public.match_contacto (id_solicitante, id_solicitado);
CREATE UNIQUE INDEX IF NOT EXISTS matchroom_compat_pareja_uidx
    ON public.compatibilidad (id_usuario_a, id_usuario_b);

-- ---------- 4) Relaciones entre tablas, con los nombres que usa la app ----------
DO $$
DECLARE
    r record;
    actual text;
BEGIN
    FOR r IN
        SELECT * FROM (VALUES
            ('perfil_estilo_vida', 'id_usuario',     false),
            ('zona_interes',       'id_usuario',     false),
            ('compatibilidad',     'id_usuario_a',   true),
            ('compatibilidad',     'id_usuario_b',   true),
            ('match_contacto',     'id_solicitante', true),
            ('match_contacto',     'id_solicitado',  true)
        ) AS v(tabla, columna, nombre_exacto)
    LOOP
        SELECT k.conname INTO actual
        FROM pg_constraint k
        JOIN pg_attribute a ON a.attrelid = k.conrelid AND a.attnum = k.conkey[1]
        WHERE k.contype = 'f'
          AND k.conrelid = format('public.%I', r.tabla)::regclass
          AND k.confrelid = 'public.usuario'::regclass
          AND cardinality(k.conkey) = 1
          AND a.attname = r.columna
        ORDER BY (k.conname = r.tabla || '_' || r.columna || '_fkey') DESC
        LIMIT 1;

        IF actual IS NULL THEN
            EXECUTE format(
                'ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES public.usuario (id_usuario) ON DELETE CASCADE',
                r.tabla,
                r.tabla || '_' || r.columna ||
                    CASE WHEN r.nombre_exacto THEN '_fkey' ELSE '_usuario_fkey' END,
                r.columna);
        ELSIF r.nombre_exacto AND actual <> r.tabla || '_' || r.columna || '_fkey' THEN
            EXECUTE format('ALTER TABLE public.%I RENAME CONSTRAINT %I TO %I',
                           r.tabla, actual, r.tabla || '_' || r.columna || '_fkey');
        END IF;
    END LOOP;
END $$;

-- ---------- 5) Registro automático: Auth -> usuario ----------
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

-- Cuentas que ya existían en Authentication y no estaban en "usuario"
INSERT INTO public.usuario (id_usuario, nombre, correo, contrasena_hash)
SELECT u.id,
       COALESCE(u.raw_user_meta_data->>'nombre', split_part(u.email, '@', 1)),
       u.email,
       ''
FROM auth.users u
WHERE u.email IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM public.usuario x
      WHERE x.id_usuario = u.id OR lower(x.correo) = lower(u.email));

-- Al borrar una cuenta en Authentication, borrar también su fila en
-- "usuario" (si no, ese correo ya no se podría volver a registrar).
-- Solo se agrega si todas las filas actuales tienen cuenta.
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE contype = 'f' AND conrelid = 'public.usuario'::regclass
          AND confrelid = 'auth.users'::regclass)
    AND NOT EXISTS (
        SELECT 1 FROM public.usuario x
        WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = x.id_usuario))
    THEN
        ALTER TABLE public.usuario
            ADD CONSTRAINT usuario_id_usuario_auth_fkey
            FOREIGN KEY (id_usuario) REFERENCES auth.users (id) ON DELETE CASCADE;
    END IF;
END $$;

-- ---------- 6) Permisos: cada quien edita solo lo suyo ----------
ALTER TABLE public.usuario            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.perfil_estilo_vida ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zona_interes       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.compatibilidad     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_contacto     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resena             ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "usuario_ver_activos" ON public.usuario;
CREATE POLICY "usuario_ver_activos" ON public.usuario
FOR SELECT TO authenticated USING (estado = 'activo');

DROP POLICY IF EXISTS "usuario_crear_propio" ON public.usuario;
CREATE POLICY "usuario_crear_propio" ON public.usuario
FOR INSERT TO authenticated WITH CHECK (id_usuario = auth.uid());

DROP POLICY IF EXISTS "usuario_editar_propio" ON public.usuario;
CREATE POLICY "usuario_editar_propio" ON public.usuario
FOR UPDATE TO authenticated
USING (id_usuario = auth.uid()) WITH CHECK (id_usuario = auth.uid());

DROP POLICY IF EXISTS "perfil_ver_todos" ON public.perfil_estilo_vida;
CREATE POLICY "perfil_ver_todos" ON public.perfil_estilo_vida
FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "perfil_crear_propio" ON public.perfil_estilo_vida;
CREATE POLICY "perfil_crear_propio" ON public.perfil_estilo_vida
FOR INSERT TO authenticated WITH CHECK (id_usuario = auth.uid());

DROP POLICY IF EXISTS "perfil_editar_propio" ON public.perfil_estilo_vida;
CREATE POLICY "perfil_editar_propio" ON public.perfil_estilo_vida
FOR UPDATE TO authenticated
USING (id_usuario = auth.uid()) WITH CHECK (id_usuario = auth.uid());

DROP POLICY IF EXISTS "zona_ver_todas" ON public.zona_interes;
CREATE POLICY "zona_ver_todas" ON public.zona_interes
FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "zona_gestionar_propia" ON public.zona_interes;
CREATE POLICY "zona_gestionar_propia" ON public.zona_interes
FOR ALL TO authenticated
USING (id_usuario = auth.uid()) WITH CHECK (id_usuario = auth.uid());

DROP POLICY IF EXISTS "usuario_ver_su_compatibilidad" ON public.compatibilidad;
CREATE POLICY "usuario_ver_su_compatibilidad" ON public.compatibilidad
FOR SELECT TO authenticated
USING (id_usuario_a = auth.uid() OR id_usuario_b = auth.uid());

DROP POLICY IF EXISTS "match_ver_participante" ON public.match_contacto;
CREATE POLICY "match_ver_participante" ON public.match_contacto
FOR SELECT TO authenticated
USING (id_solicitante = auth.uid() OR id_solicitado = auth.uid());

DROP POLICY IF EXISTS "match_crear_solicitud" ON public.match_contacto;
CREATE POLICY "match_crear_solicitud" ON public.match_contacto
FOR INSERT TO authenticated WITH CHECK (id_solicitante = auth.uid());

DROP POLICY IF EXISTS "match_responder" ON public.match_contacto;
CREATE POLICY "match_responder" ON public.match_contacto
FOR UPDATE TO authenticated
USING (id_solicitante = auth.uid() OR id_solicitado = auth.uid())
WITH CHECK (id_solicitante = auth.uid() OR id_solicitado = auth.uid());

DROP POLICY IF EXISTS "match_cancelar_propia" ON public.match_contacto;
CREATE POLICY "match_cancelar_propia" ON public.match_contacto
FOR DELETE TO authenticated USING (id_solicitante = auth.uid());

-- ---------- 7) Acceso desde la app, solo con sesión iniciada ----------
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE         ON public.usuario            TO authenticated;
GRANT SELECT, INSERT, UPDATE         ON public.perfil_estilo_vida TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.zona_interes       TO authenticated;
GRANT SELECT                         ON public.compatibilidad     TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.match_contacto     TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';

-- ---------- RESULTADO (mándale captura a Claude si algo no cuadra) ----------
SELECT '1. Cuentas en Authentication' AS revision, count(*)::text AS resultado FROM auth.users
UNION ALL
SELECT '2. Filas en usuario', count(*)::text FROM public.usuario
UNION ALL
SELECT '3. Cuentas sin fila en usuario (debe ser 0)', count(*)::text
FROM auth.users u WHERE NOT EXISTS (SELECT 1 FROM public.usuario x WHERE x.id_usuario = u.id)
UNION ALL
SELECT '4. Filas en usuario sin cuenta (debe ser 0)', count(*)::text
FROM public.usuario x WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = x.id_usuario)
UNION ALL
SELECT '5. Columnas de ' || table_name,
       string_agg(column_name || ' ' || udt_name, ', ' ORDER BY ordinal_position)
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('usuario', 'perfil_estilo_vida', 'zona_interes')
GROUP BY table_name
ORDER BY 1;
