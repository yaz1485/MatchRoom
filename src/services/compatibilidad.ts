import { NivelTolerancia, PerfilEstiloVida } from '../types';

// Qué tanto pesa cada parte en el porcentaje final
const PESOS = { habitos: 50, presupuesto: 25, horarios: 25 };

const NIVEL: Record<NivelTolerancia, number> = { bajo: 0, medio: 1, alto: 2 };

const promedio = (valores: number[]) =>
  valores.reduce((suma, v) => suma + v, 0) / valores.length;

// Mismo nivel = 100, un nivel de diferencia = 50, opuestos = 0
const compararNivel = (a: NivelTolerancia, b: NivelTolerancia) =>
  100 - Math.abs(NIVEL[a] - NIVEL[b]) * 50;

const compararHabito = (a: boolean, b: boolean) =>
  Boolean(a) === Boolean(b) ? 100 : 0;

// Misma hora = 100; 6 horas o más de diferencia = 0.
// Considera la medianoche: entre 23:00 y 01:00 hay 2 horas.
const compararHora = (a: string | null, b: string | null): number | null => {
  if (!a || !b) return null;
  const minutos = (hora: string) => {
    const [h, m] = hora.split(':').map(Number);
    return h * 60 + m;
  };
  const diferencia = Math.abs(minutos(a) - minutos(b));
  const real = Math.min(diferencia, 24 * 60 - diferencia);
  return Math.max(0, 100 - (real / 360) * 100);
};

const compararPresupuesto = (a: number, b: number) => {
  const mayor = Math.max(a, b);
  return mayor <= 0 ? 100 : (Math.min(a, b) / mayor) * 100;
};

// Porcentaje de 0 a 100, o null si alguno no ha llenado su perfil.
export const calcularCompatibilidad = (
  a: PerfilEstiloVida | null,
  b: PerfilEstiloVida | null,
): number | null => {
  if (!a || !b) return null;

  const habitos = promedio([
    compararNivel(a.nivel_limpieza, b.nivel_limpieza),
    compararNivel(a.tolerancia_ruido, b.tolerancia_ruido),
    compararNivel(a.tolerancia_visitas, b.tolerancia_visitas),
    compararHabito(a.fuma, b.fuma),
    compararHabito(a.consume_alcohol, b.consume_alcohol),
    compararHabito(a.tiene_mascotas, b.tiene_mascotas),
  ]);
  const presupuesto = compararPresupuesto(
    Number(a.presupuesto_mensual),
    Number(b.presupuesto_mensual),
  );
  const horas = [
    compararHora(a.hora_dormir, b.hora_dormir),
    compararHora(a.hora_despertar, b.hora_despertar),
  ].filter((v): v is number => v !== null);

  let total = habitos * PESOS.habitos + presupuesto * PESOS.presupuesto;
  let peso = PESOS.habitos + PESOS.presupuesto;
  // Si no pusieron horarios, se calcula solo con lo demás
  if (horas.length > 0) {
    total += promedio(horas) * PESOS.horarios;
    peso += PESOS.horarios;
  }
  return Math.round(total / peso);
};
