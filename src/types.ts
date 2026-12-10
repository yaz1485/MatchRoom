export type User = {
  id: string;
  name: string;
  email: string;
};

export type EstadoCuenta = 'activo' | 'inactivo' | 'suspendido';
export type Genero =
  | 'masculino'
  | 'femenino'
  | 'otro'
  | 'prefiero_no_decir';
export type NivelTolerancia = 'bajo' | 'medio' | 'alto';
export type EstadoMatch = 'pendiente' | 'aceptado' | 'rechazado';

export type Usuario = {
  id_usuario: string;
  nombre: string;
  correo: string;
  edad: number | null;
  genero: Genero | null;
  foto_url: string | null;
  fecha_registro: string;
  estado: EstadoCuenta;
};

export type PerfilEstiloVida = {
  id_perfil: string;
  id_usuario: string;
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
  actualizado_en: string;
};

export type ZonaInteres = {
  id_zona: string;
  id_usuario: string;
  nombre_zona: string;
  latitud: number | null;
  longitud: number | null;
  creado_en: string;
};

export type Compatibilidad = {
  id_compatibilidad: string;
  id_usuario_a: string;
  id_usuario_b: string;
  puntaje_global: number;
  puntaje_horarios: number | null;
  puntaje_presupuesto: number | null;
  puntaje_habitos: number | null;
  puntaje_sentimiento: number | null;
  calculado_en: string;
};

export type MatchContacto = {
  id_match: string;
  id_solicitante: string;
  id_solicitado: string;
  estado: EstadoMatch;
  convivencia_exitosa: boolean | null;
  fecha_solicitud: string;
  fecha_respuesta: string | null;
};

export type UsuarioConDetalle = Usuario & {
  perfil_estilo_vida: PerfilEstiloVida | PerfilEstiloVida[] | null;
  zona_interes: ZonaInteres[] | null;
};

export type FeedRow = {
  puntaje_global: number;
  puntaje_horarios: number | null;
  puntaje_presupuesto: number | null;
  puntaje_habitos: number | null;
  puntaje_sentimiento: number | null;
  usuario_b: UsuarioConDetalle | null;
};

export type MatchRow = MatchContacto & {
  solicitante: Usuario | null;
  solicitado: Usuario | null;
};

export type Profile = {
  id: string;
  name: string;
  age: number | null;
  city: string;
  // null: falta llenar alguno de los dos perfiles
  compatibility: number | null;
  bio: string;
  tags: string[];
  rentType: string;
  rentZone: string;
  budget: string;
  color: string;
};
