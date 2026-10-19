import { supabase } from '../lib/supabase';
import {
  FeedRow,
  Genero,
  MatchRow,
  NivelTolerancia,
  PerfilEstiloVida,
  Profile,
  UsuarioConDetalle,
  ZonaInteres,
} from '../types';

const compatColor = (value: number) => {
  if (value >= 80) return '#00B894';
  if (value >= 60) return '#F39C12';
  return '#E17055';
};

const formatBudget = (value: number) =>
  `$${Number(value).toLocaleString('es-MX')} / mes`;

const unwrapPerfil = (
  perfil: PerfilEstiloVida | PerfilEstiloVida[] | null | undefined,
): PerfilEstiloVida | null => {
  if (!perfil) return null;
  return Array.isArray(perfil) ? perfil[0] ?? null : perfil;
};

const buildTags = (perfil: PerfilEstiloVida | null): string[] => {
  if (!perfil) return [];
  const tags: string[] = [
    perfil.fuma ? 'Fumador' : 'No fumador',
    perfil.tiene_mascotas ? 'Con mascotas' : 'Sin mascotas',
  ];
  if (perfil.consume_alcohol) tags.push('Consume alcohol');
  if (perfil.nivel_limpieza === 'alto') tags.push('Muy ordenado');
  else if (perfil.nivel_limpieza === 'bajo') tags.push('Relajado con el orden');
  if (perfil.tolerancia_ruido === 'bajo') tags.push('Prefiere silencio');
  if (perfil.tolerancia_visitas === 'alto') tags.push('Sociable');
  return tags;
};

const FEED_FIELDS = `
  puntaje_global,
  puntaje_horarios,
  puntaje_presupuesto,
  puntaje_habitos,
  puntaje_sentimiento,
`;

const USUARIO_FIELDS = `
  id_usuario, nombre, correo, edad, genero, foto_url, fecha_registro, estado,
  perfil_estilo_vida ( * ),
  zona_interes ( * )
`;

const mapUsuarioToProfile = (
  usuario: UsuarioConDetalle,
  puntaje: number,
): Profile => {
  const perfil = unwrapPerfil(usuario.perfil_estilo_vida);
  const zona = usuario.zona_interes?.[0]?.nombre_zona ?? 'Sin zona';
  const compatibility = Math.round(Number(puntaje));

  return {
    id: usuario.id_usuario,
    name: usuario.nombre,
    age: usuario.edad,
    city: zona,
    compatibility,
    bio: perfil?.descripcion_libre ?? 'Sin descripción',
    tags: buildTags(perfil),
    rentType: 'Busca roomie',
    rentZone: zona,
    budget: perfil ? formatBudget(perfil.presupuesto_mensual) : 'Sin definir',
    color: compatColor(compatibility),
  };
};

export const getFeed = async (userId: string): Promise<Profile[]> => {
  try {
    const [comoA, comoB] = await Promise.all([
      supabase
        .from('compatibilidad')
        .select(`${FEED_FIELDS} usuario_b:usuario!compatibilidad_id_usuario_b_fkey ( ${USUARIO_FIELDS} )`)
        .eq('id_usuario_a', userId),
      supabase
        .from('compatibilidad')
        .select(`${FEED_FIELDS} usuario_a:usuario!compatibilidad_id_usuario_a_fkey ( ${USUARIO_FIELDS} )`)
        .eq('id_usuario_b', userId),
    ]);

    if (comoA.error || comoB.error) {
      console.warn('Sin resultados de compatibilidad:', comoA.error || comoB.error);
      return [];
    }

    const vistos = new Set<string>();
    const perfiles: Profile[] = [];

    const add = (usuario: UsuarioConDetalle | null, puntaje: number) => {
      if (!usuario || vistos.has(usuario.id_usuario)) return;
      vistos.add(usuario.id_usuario);
      perfiles.push(mapUsuarioToProfile(usuario, puntaje));
    };

    (comoA.data as unknown as Array<FeedRow & { usuario_b: UsuarioConDetalle | null }>).forEach(
      row => add(row.usuario_b, row.puntaje_global),
    );
    (comoB.data as unknown as Array<FeedRow & { usuario_a: UsuarioConDetalle | null }>).forEach(
      row => add(row.usuario_a, row.puntaje_global),
    );

    return perfiles.sort((a, b) => b.compatibility - a.compatibility);
  } catch (err) {
    console.error('Error al obtener el feed:', err);
    return [];
  }
};

export const getOutgoingLikes = async (userId: string): Promise<string[]> => {
  try {
    const { data, error } = await supabase
      .from('match_contacto')
      .select('id_solicitado')
      .eq('id_solicitante', userId);
    if (error) return [];
    return (data ?? []).map(row => row.id_solicitado as string);
  } catch (e) {
    return [];
  }
};

export const likeProfile = async (meId: string, otherId: string) => {
  const { error } = await supabase.from('match_contacto').upsert(
    {
      id_solicitante: meId,
      id_solicitado: otherId,
      estado: 'pendiente',
      fecha_solicitud: new Date().toISOString(),
    },
    { onConflict: 'id_solicitante,id_solicitado' },
  );
  if (error) throw error;
};

export const unlikeProfile = async (meId: string, otherId: string) => {
  const { error } = await supabase
    .from('match_contacto')
    .delete()
    .eq('id_solicitante', meId)
    .eq('id_solicitado', otherId);
  if (error) throw error;
};

const MATCH_SELECT = `
  *,
  solicitante:usuario!match_contacto_id_solicitante_fkey (
    id_usuario, nombre, correo, edad, genero, foto_url, fecha_registro, estado
  ),
  solicitado:usuario!match_contacto_id_solicitado_fkey (
    id_usuario, nombre, correo, edad, genero, foto_url, fecha_registro, estado
  )
`;

export const getIncomingRequests = async (
  userId: string,
): Promise<MatchRow[]> => {
  try {
    const { data, error } = await supabase
      .from('match_contacto')
      .select(MATCH_SELECT)
      .eq('id_solicitado', userId)
      .eq('estado', 'pendiente')
      .order('fecha_solicitud', { ascending: false });
    if (error) return [];
    return (data ?? []) as unknown as MatchRow[];
  } catch (e) {
    return [];
  }
};

export const getAcceptedMatches = async (
  userId: string,
): Promise<MatchRow[]> => {
  try {
    const { data, error } = await supabase
      .from('match_contacto')
      .select(MATCH_SELECT)
      .eq('estado', 'aceptado')
      .or(`id_solicitante.eq.${userId},id_solicitado.eq.${userId}`)
      .order('fecha_solicitud', { ascending: false });
    if (error) return [];
    return (data ?? []) as unknown as MatchRow[];
  } catch (e) {
    return [];
  }
};

export const respondRequest = async (
  idMatch: string,
  aceptar: boolean,
) => {
  const { error } = await supabase
    .from('match_contacto')
    .update({
      estado: aceptar ? 'aceptado' : 'rechazado',
      fecha_respuesta: new Date().toISOString(),
    })
    .eq('id_match', idMatch);
  if (error) throw error;
};

export const getMyProfile = async (userId: string) => {
  const { data, error } = await supabase
    .from('usuario')
    .select(USUARIO_FIELDS)
    .eq('id_usuario', userId)
    .single();
  if (error) throw error;
  return data as unknown as UsuarioConDetalle;
};

export type PerfilInput = {
  edad: number | null;
  genero: Genero | null;
  hora_dormir: string | null;
  hora_despertar: string | null;
  nivel_limpieza: NivelTolerancia;
  tolerancia_ruido: NivelTolerancia;
  tolerancia_visitas: NivelTolerancia;
  fuma: boolean;
  consume_alcohol: boolean;
  tiene_mascotas: boolean;
  presupuesto_mensual: number;
  descripcion_libre: string | null;
};

export const savePerfil = async (
  userId: string,
  input: PerfilInput,
): Promise<void> => {
  const { error: usuarioError } = await supabase
    .from('usuario')
    .update({ edad: input.edad, genero: input.genero })
    .eq('id_usuario', userId);
  if (usuarioError) throw usuarioError;

  const { error: perfilError } = await supabase
    .from('perfil_estilo_vida')
    .upsert(
      {
        id_usuario: userId,
        hora_dormir: input.hora_dormir,
        hora_despertar: input.hora_despertar,
        nivel_limpieza: input.nivel_limpieza,
        tolerancia_ruido: input.tolerancia_ruido,
        tolerancia_visitas: input.tolerancia_visitas,
        fuma: input.fuma,
        consume_alcohol: input.consume_alcohol,
        tiene_mascotas: input.tiene_mascotas,
        presupuesto_mensual: input.presupuesto_mensual,
        descripcion_libre: input.descripcion_libre,
      },
      { onConflict: 'id_usuario' },
    );
  if (perfilError) throw perfilError;
};

export const getZonas = async (userId: string): Promise<ZonaInteres[]> => {
  try {
    const { data, error } = await supabase
      .from('zona_interes')
      .select('*')
      .eq('id_usuario', userId);
    if (error) return [];
    return (data ?? []) as ZonaInteres[];
  } catch (e) {
    return [];
  }
};

export const saveZonas = async (
  userId: string,
  zonas: string[],
): Promise<void> => {
  const { error: deleteError } = await supabase
    .from('zona_interes')
    .delete()
    .eq('id_usuario', userId);
  if (deleteError) throw deleteError;

  const limpias = zonas.map(z => z.trim()).filter(Boolean);
  if (limpias.length === 0) return;

  const { error: insertError } = await supabase
    .from('zona_interes')
    .insert(limpias.map(nombre_zona => ({ id_usuario: userId, nombre_zona })));
  if (insertError) throw insertError;
};