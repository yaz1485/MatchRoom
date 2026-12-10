import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { colors } from '../theme/colors';
import {
  Genero,
  NivelTolerancia,
  User,
  UsuarioConDetalle,
} from '../types';
import {
  getMyProfile,
  getZonas,
  PerfilInput,
  savePerfil,
  saveZonas,
} from '../services/roomies';

type Props = {
  user: User;
  onClose: () => void;
  onSaved: () => void;
};

const NIVELES: NivelTolerancia[] = ['bajo', 'medio', 'alto'];
const GENEROS: { value: Genero; label: string }[] = [
  { value: 'masculino', label: 'Masculino' },
  { value: 'femenino', label: 'Femenino' },
  { value: 'otro', label: 'Otro' },
  { value: 'prefiero_no_decir', label: 'Prefiero no decir' },
];

const unwrap = (perfil: UsuarioConDetalle['perfil_estilo_vida']) =>
  Array.isArray(perfil) ? perfil[0] ?? null : perfil;

// Convierte "7:30", "23.00", "11 pm" o "11:00 p.m." a "HH:MM".
// Devuelve null si está vacía y undefined si no se entiende.
const normalizarHora = (texto: string): string | null | undefined => {
  const limpio = texto
    .toLowerCase()
    .replace(/(\d)\.(\d)/, '$1:$2')
    .replace(/[\s.]/g, '')
    .replace(/(hrs|hr|hs|h)$/, '');
  if (!limpio) return null;

  const partes = limpio.match(/^(\d{1,2})(?::(\d{2}))?(am|pm)?$/);
  if (!partes) return undefined;
  const [, horaTexto, minutos, periodo] = partes;
  // "11" solo es ambiguo: puede ser de la mañana o de la noche
  if (!minutos && !periodo) return undefined;

  let hora = Number(horaTexto);
  if (periodo) {
    if (hora < 1 || hora > 12) return undefined;
    hora = (hora % 12) + (periodo === 'pm' ? 12 : 0);
  }
  if (hora > 23 || Number(minutos ?? 0) > 59) return undefined;
  return `${String(hora).padStart(2, '0')}:${minutos ?? '00'}`;
};

// Los errores de la base de datos no son instancias de Error
const mensajeDeError = (e: unknown, porDefecto: string): string => {
  if (!e || typeof e !== 'object') return porDefecto;
  const { message, code } = e as { message?: string; code?: string };
  if (!message) return porDefecto;
  if (/network|fetch/i.test(message)) {
    return 'Sin conexión. Revisa tu internet e intenta de nuevo.';
  }
  return code ? `${message} (código ${code})` : message;
};

const NivelSelector = ({
  value,
  onChange,
}: {
  value: NivelTolerancia;
  onChange: (v: NivelTolerancia) => void;
}) => (
  <View style={styles.segment}>
    {NIVELES.map(n => (
      <TouchableOpacity
        key={n}
        style={[styles.segmentBtn, value === n && styles.segmentBtnActive]}
        onPress={() => onChange(n)}>
        <Text
          style={[styles.segmentText, value === n && styles.segmentTextActive]}>
          {n}
        </Text>
      </TouchableOpacity>
    ))}
  </View>
);

const SwitchRow = ({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) => (
  <View style={styles.switchRow}>
    <Text style={styles.label}>{label}</Text>
    <Switch
      value={value}
      onValueChange={onChange}
      trackColor={{ true: colors.primary, false: colors.border }}
      thumbColor="#FFF"
    />
  </View>
);

const EditProfileScreen = ({ user, onClose, onSaved }: Props) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [edad, setEdad] = useState('');
  const [genero, setGenero] = useState<Genero | null>(null);
  const [horaDormir, setHoraDormir] = useState('');
  const [horaDespertar, setHoraDespertar] = useState('');
  const [limpieza, setLimpieza] = useState<NivelTolerancia>('medio');
  const [ruido, setRuido] = useState<NivelTolerancia>('medio');
  const [visitas, setVisitas] = useState<NivelTolerancia>('medio');
  const [fuma, setFuma] = useState(false);
  const [alcohol, setAlcohol] = useState(false);
  const [mascotas, setMascotas] = useState(false);
  const [presupuesto, setPresupuesto] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [zonas, setZonas] = useState<string[]>([]);
  const [nuevaZona, setNuevaZona] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [perfil, zonasDb] = await Promise.all([
          getMyProfile(user.id),
          getZonas(user.id),
        ]);
        const p = unwrap(perfil.perfil_estilo_vida);
        if (perfil.edad != null) setEdad(String(perfil.edad));
        if (perfil.genero) setGenero(perfil.genero);
        if (p) {
          setHoraDormir(p.hora_dormir?.slice(0, 5) ?? '');
          setHoraDespertar(p.hora_despertar?.slice(0, 5) ?? '');
          setLimpieza(p.nivel_limpieza);
          setRuido(p.tolerancia_ruido);
          setVisitas(p.tolerancia_visitas);
          setFuma(p.fuma);
          setAlcohol(p.consume_alcohol);
          setMascotas(p.tiene_mascotas);
          setPresupuesto(String(p.presupuesto_mensual));
          setDescripcion(p.descripcion_libre ?? '');
        }
        setZonas(zonasDb.map(z => z.nombre_zona));
      } catch (e) {
        Alert.alert(
          'Error',
          mensajeDeError(e, 'No se pudo cargar tu perfil'),
        );
      } finally {
        setLoading(false);
      }
    })();
  }, [user.id]);

  const agregarZona = () => {
    const valor = nuevaZona.trim();
    if (!valor || zonas.includes(valor)) return;
    setZonas(prev => [...prev, valor]);
    setNuevaZona('');
  };

  const guardar = async () => {
    const edadNum = edad.trim() ? parseInt(edad, 10) : null;
    const presupuestoNum = presupuesto.trim()
      ? parseFloat(presupuesto.replace(/[^0-9.]/g, ''))
      : NaN;

    if (edadNum != null && (Number.isNaN(edadNum) || edadNum < 18 || edadNum > 99)) {
      Alert.alert('Edad inválida', 'La edad debe estar entre 18 y 99.');
      return;
    }
    if (Number.isNaN(presupuestoNum) || presupuestoNum < 0) {
      Alert.alert('Presupuesto inválido', 'Ingresa un presupuesto mensual válido.');
      return;
    }

    const dormir = normalizarHora(horaDormir);
    const despertar = normalizarHora(horaDespertar);
    if (dormir === undefined || despertar === undefined) {
      Alert.alert(
        'Hora inválida',
        `Revisa la hora de ${
          dormir === undefined ? 'dormir' : 'despertar'
        }. Escríbela como 23:00 o 11:00 pm.`,
      );
      return;
    }

    const input: PerfilInput = {
      edad: edadNum,
      genero,
      hora_dormir: dormir,
      hora_despertar: despertar,
      nivel_limpieza: limpieza,
      tolerancia_ruido: ruido,
      tolerancia_visitas: visitas,
      fuma,
      consume_alcohol: alcohol,
      tiene_mascotas: mascotas,
      presupuesto_mensual: presupuestoNum,
      descripcion_libre: descripcion.trim() || null,
    };

    setSaving(true);
    try {
      await savePerfil(user.id, input);
      await saveZonas(user.id, zonas);
      Alert.alert('Listo', 'Tu perfil se guardó correctamente.');
      onSaved();
    } catch (e) {
      Alert.alert(
        'Error al guardar',
        mensajeDeError(e, 'Intenta de nuevo'),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.back} onPress={onClose}>
          <Text style={styles.backText}>Volver</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Mi perfil</Text>
        <View style={styles.back} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <Text style={styles.section}>Datos personales</Text>

          <Text style={styles.label}>Edad</Text>
          <TextInput
            style={styles.input}
            placeholder="18 - 99"
            placeholderTextColor={colors.muted}
            keyboardType="number-pad"
            value={edad}
            onChangeText={setEdad}
          />

          <Text style={styles.label}>Género</Text>
          <View style={styles.wrap}>
            {GENEROS.map(g => (
              <TouchableOpacity
                key={g.value}
                style={[
                  styles.chip,
                  genero === g.value && styles.chipActive,
                ]}
                onPress={() => setGenero(g.value)}>
                <Text
                  style={[
                    styles.chipText,
                    genero === g.value && styles.chipTextActive,
                  ]}>
                  {g.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.section}>Horarios</Text>
          <Text style={styles.label}>Hora de dormir (HH:MM)</Text>
          <TextInput
            style={styles.input}
            placeholder="23:00"
            placeholderTextColor={colors.muted}
            value={horaDormir}
            onChangeText={setHoraDormir}
          />
          <Text style={styles.label}>Hora de despertar (HH:MM)</Text>
          <TextInput
            style={styles.input}
            placeholder="07:00"
            placeholderTextColor={colors.muted}
            value={horaDespertar}
            onChangeText={setHoraDespertar}
          />

          <Text style={styles.section}>Hábitos y tolerancias</Text>
          <Text style={styles.label}>Nivel de limpieza</Text>
          <NivelSelector value={limpieza} onChange={setLimpieza} />
          <Text style={styles.label}>Tolerancia al ruido</Text>
          <NivelSelector value={ruido} onChange={setRuido} />
          <Text style={styles.label}>Tolerancia a visitas</Text>
          <NivelSelector value={visitas} onChange={setVisitas} />

          <SwitchRow label="Fuma" value={fuma} onChange={setFuma} />
          <SwitchRow
            label="Consume alcohol"
            value={alcohol}
            onChange={setAlcohol}
          />
          <SwitchRow
            label="Tiene mascotas"
            value={mascotas}
            onChange={setMascotas}
          />

          <Text style={styles.section}>Presupuesto y zona</Text>
          <Text style={styles.label}>Presupuesto mensual (MXN)</Text>
          <TextInput
            style={styles.input}
            placeholder="5000"
            placeholderTextColor={colors.muted}
            keyboardType="numeric"
            value={presupuesto}
            onChangeText={setPresupuesto}
          />

          <Text style={styles.label}>Zonas de interés</Text>
          <View style={styles.zonaRow}>
            <TextInput
              style={[styles.input, styles.zonaInput]}
              placeholder="Ej. Coyoacán"
              placeholderTextColor={colors.muted}
              value={nuevaZona}
              onChangeText={setNuevaZona}
              onSubmitEditing={agregarZona}
              returnKeyType="done"
            />
            <TouchableOpacity style={styles.addBtn} onPress={agregarZona}>
              <Text style={styles.addBtnText}>Agregar</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.wrap}>
            {zonas.map(z => (
              <TouchableOpacity
                key={z}
                style={styles.chipActive}
                onPress={() => setZonas(prev => prev.filter(x => x !== z))}>
                <Text style={styles.chipTextActive}>{z} ✕</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.section}>Sobre mí</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Cuéntales cómo eres como roomie..."
            placeholderTextColor={colors.muted}
            multiline
            value={descripcion}
            onChangeText={setDescripcion}
          />

          <TouchableOpacity
            style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
            onPress={guardar}
            disabled={saving}>
            {saving ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={styles.saveBtnText}>Guardar perfil</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.card,
  },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: colors.text },
  back: { minWidth: 64 },
  backText: { color: colors.primary, fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 20, paddingBottom: 40 },
  section: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.text,
    marginTop: 24,
    marginBottom: 4,
  },
  label: {
    fontSize: 13,
    color: colors.text,
    fontWeight: '600',
    marginBottom: 6,
    marginTop: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.text,
    backgroundColor: colors.card,
  },
  textArea: { minHeight: 90, textAlignVertical: 'top' },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.background,
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  segmentBtnActive: { backgroundColor: colors.primary },
  segmentText: {
    color: colors.muted,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  segmentTextActive: { color: '#FFF' },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 14,
    marginRight: 8,
    marginBottom: 8,
  },
  chipActive: {
    backgroundColor: colors.primarySoft,
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 14,
    marginRight: 8,
    marginBottom: 8,
  },
  chipText: { color: colors.text, fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: colors.primaryDark, fontSize: 13, fontWeight: '600' },
  zonaRow: { flexDirection: 'row', alignItems: 'center' },
  zonaInput: { flex: 1, marginRight: 8 },
  addBtn: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  addBtnText: { color: '#FFF', fontWeight: 'bold' },
  saveBtn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 32,
  },
  saveBtnDisabled: { opacity: 0.7 },
  saveBtnText: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },
});

export default EditProfileScreen;
