-- =========================================================
-- SEED DE PRUEBA (opcional)
-- Genera perfiles de estilo de vida, zonas y puntajes de
-- compatibilidad aleatorios para los usuarios que ya existan
-- en la tabla "usuario". Sirve para probar la app mientras
-- conectas tu modelo real de compatibilidad.
--
-- Requisito: debe haber al menos 2 usuarios registrados.
-- =========================================================

-- Perfil de estilo de vida para todo usuario sin perfil
INSERT INTO perfil_estilo_vida (
    id_usuario, nivel_limpieza, tolerancia_ruido, tolerancia_visitas,
    fuma, consume_alcohol, tiene_mascotas, presupuesto_mensual, descripcion_libre
)
SELECT
    u.id_usuario,
    (ARRAY['bajo','medio','alto'])[1 + floor(random()*3)::int]::nivel_tolerancia,
    (ARRAY['bajo','medio','alto'])[1 + floor(random()*3)::int]::nivel_tolerancia,
    (ARRAY['bajo','medio','alto'])[1 + floor(random()*3)::int]::nivel_tolerancia,
    random() < 0.3,
    random() < 0.5,
    random() < 0.4,
    (4000 + floor(random()*4000))::numeric(10,2),
    'Perfil de prueba generado automáticamente.'
FROM usuario u
ON CONFLICT (id_usuario) DO NOTHING;

-- Zona de interés para todo usuario sin zona
INSERT INTO zona_interes (id_usuario, nombre_zona)
SELECT u.id_usuario,
       (ARRAY['Coyoacán','Roma Norte','Narvarte','Copilco','Del Valle'])[1 + floor(random()*5)::int]
FROM usuario u
WHERE NOT EXISTS (SELECT 1 FROM zona_interes z WHERE z.id_usuario = u.id_usuario);

-- Puntajes de compatibilidad para cada par (solo a < b, sin duplicados)
INSERT INTO compatibilidad (
    id_usuario_a, id_usuario_b, puntaje_global, puntaje_horarios,
    puntaje_presupuesto, puntaje_habitos, puntaje_sentimiento
)
SELECT
    a.id_usuario,
    b.id_usuario,
    round((40 + random()*60)::numeric, 2),
    round((40 + random()*60)::numeric, 2),
    round((40 + random()*60)::numeric, 2),
    round((40 + random()*60)::numeric, 2),
    round((40 + random()*60)::numeric, 2)
FROM usuario a
JOIN usuario b ON a.id_usuario < b.id_usuario
ON CONFLICT (id_usuario_a, id_usuario_b) DO NOTHING;
