-- =========================================================
-- MATCHROOM: CREACIÓN DE TABLAS
-- Ejecuta en Supabase > SQL Editor, en este orden:
--   1. 00_crear_tablas.sql   (este archivo)
--   2. 01_auth_and_rls.sql   (registro automático y permisos)
--   3. 02_seed_demo.sql      (opcional, con 2 o más usuarios registrados)
--
-- Reconstruido a partir del código de la app (src/types.ts y
-- src/services/roomies.ts) y de los scripts 01 y 02.
-- No borra nada: si una tabla ya existe, la deja como está.
-- =========================================================

BEGIN;

-- ---------- Tipos ----------
DO $$ BEGIN
    CREATE TYPE public.estado_cuenta AS ENUM ('activo', 'inactivo', 'suspendido');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE public.genero_usuario AS ENUM ('masculino', 'femenino', 'otro', 'prefiero_no_decir');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE public.nivel_tolerancia AS ENUM ('bajo', 'medio', 'alto');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE public.estado_match AS ENUM ('pendiente', 'aceptado', 'rechazado');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ---------- Tablas ----------
-- id_usuario es el mismo id de Supabase Auth. Si borras la cuenta en
-- Authentication, se borran también sus datos.
CREATE TABLE IF NOT EXISTS public.usuario (
    id_usuario      uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
    nombre          text NOT NULL,
    correo          text NOT NULL UNIQUE,
    contrasena_hash text,  -- sin uso: la contraseña la guarda Supabase Auth
    edad            integer CHECK (edad BETWEEN 18 AND 99),
    genero          public.genero_usuario,
    foto_url        text,
    fecha_registro  timestamptz NOT NULL DEFAULT now(),
    estado          public.estado_cuenta NOT NULL DEFAULT 'activo'
);

CREATE TABLE IF NOT EXISTS public.perfil_estilo_vida (
    id_perfil           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    id_usuario          uuid NOT NULL UNIQUE REFERENCES public.usuario (id_usuario) ON DELETE CASCADE,
    hora_dormir         time,
    hora_despertar      time,
    nivel_limpieza      public.nivel_tolerancia NOT NULL DEFAULT 'medio',
    tolerancia_ruido    public.nivel_tolerancia NOT NULL DEFAULT 'medio',
    tolerancia_visitas  public.nivel_tolerancia NOT NULL DEFAULT 'medio',
    fuma                boolean NOT NULL DEFAULT false,
    consume_alcohol     boolean NOT NULL DEFAULT false,
    tiene_mascotas      boolean NOT NULL DEFAULT false,
    presupuesto_mensual numeric(10,2) NOT NULL CHECK (presupuesto_mensual >= 0),
    descripcion_libre   text,
    actualizado_en      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.zona_interes (
    id_zona     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    id_usuario  uuid NOT NULL REFERENCES public.usuario (id_usuario) ON DELETE CASCADE,
    nombre_zona text NOT NULL,
    latitud     numeric(9,6),
    longitud    numeric(9,6),
    creado_en   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.compatibilidad (
    id_compatibilidad   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    id_usuario_a        uuid NOT NULL REFERENCES public.usuario (id_usuario) ON DELETE CASCADE,
    id_usuario_b        uuid NOT NULL REFERENCES public.usuario (id_usuario) ON DELETE CASCADE,
    puntaje_global      numeric(5,2) NOT NULL,
    puntaje_horarios    numeric(5,2),
    puntaje_presupuesto numeric(5,2),
    puntaje_habitos     numeric(5,2),
    puntaje_sentimiento numeric(5,2),
    calculado_en        timestamptz NOT NULL DEFAULT now(),
    UNIQUE (id_usuario_a, id_usuario_b),
    CHECK (id_usuario_a < id_usuario_b)
);

CREATE TABLE IF NOT EXISTS public.match_contacto (
    id_match            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    id_solicitante      uuid NOT NULL REFERENCES public.usuario (id_usuario) ON DELETE CASCADE,
    id_solicitado       uuid NOT NULL REFERENCES public.usuario (id_usuario) ON DELETE CASCADE,
    estado              public.estado_match NOT NULL DEFAULT 'pendiente',
    convivencia_exitosa boolean,
    fecha_solicitud     timestamptz NOT NULL DEFAULT now(),
    fecha_respuesta     timestamptz,
    UNIQUE (id_solicitante, id_solicitado),
    CHECK (id_solicitante <> id_solicitado)
);

-- La app todavía no usa reseñas; el script 01 solo exige la tabla con
-- "id_autor". Las demás columnas son una propuesta.
CREATE TABLE IF NOT EXISTS public.resena (
    id_resena    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    id_autor     uuid NOT NULL REFERENCES public.usuario (id_usuario) ON DELETE CASCADE,
    id_destino   uuid NOT NULL REFERENCES public.usuario (id_usuario) ON DELETE CASCADE,
    calificacion smallint CHECK (calificacion BETWEEN 1 AND 5),
    comentario   text,
    creado_en    timestamptz NOT NULL DEFAULT now()
);

-- ---------- Seguridad por fila (RLS) ----------
ALTER TABLE public.usuario            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.perfil_estilo_vida ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zona_interes       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.compatibilidad     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_contacto     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resena             ENABLE ROW LEVEL SECURITY;

-- Políticas que el script 01 da por hechas
DROP POLICY IF EXISTS "usuario_crear_propio" ON public.usuario;
CREATE POLICY "usuario_crear_propio"
ON public.usuario FOR INSERT TO authenticated
WITH CHECK (id_usuario = auth.uid());

DROP POLICY IF EXISTS "perfil_editar_propio" ON public.perfil_estilo_vida;
CREATE POLICY "perfil_editar_propio"
ON public.perfil_estilo_vida FOR UPDATE TO authenticated
USING (id_usuario = auth.uid())
WITH CHECK (id_usuario = auth.uid());

DROP POLICY IF EXISTS "usuario_ver_su_compatibilidad" ON public.compatibilidad;
CREATE POLICY "usuario_ver_su_compatibilidad"
ON public.compatibilidad FOR SELECT TO authenticated
USING (id_usuario_a = auth.uid() OR id_usuario_b = auth.uid());

-- ---------- Acceso desde la app (Data API) ----------
-- Los proyectos nuevos de Supabase ya no lo dan en automático.
-- Solo para usuarios con sesión iniciada; RLS limita qué filas.
GRANT USAGE ON SCHEMA public TO authenticated, service_role;

GRANT SELECT, INSERT, UPDATE         ON public.usuario            TO authenticated;
GRANT SELECT, INSERT, UPDATE         ON public.perfil_estilo_vida TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.zona_interes       TO authenticated;
GRANT SELECT                         ON public.compatibilidad     TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.match_contacto     TO authenticated;
GRANT SELECT, INSERT                 ON public.resena             TO authenticated;

GRANT ALL ON public.usuario, public.perfil_estilo_vida, public.zona_interes,
             public.compatibilidad, public.match_contacto, public.resena
TO service_role;

COMMIT;

-- Avisa a la API que hay tablas nuevas
NOTIFY pgrst, 'reload schema';
