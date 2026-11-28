import type { HealthDay, HealthRange } from './health-day.entity';
import type { HealthMetric, HealthSample } from './health-source';
import { dayBounds } from './local-day';

/**
 * Pasos, distancia y calorías llegan de tres orígenes en Health Connect; sumarlos triplica los totales.
 * Medido en un Samsung A14 con un Imilab W12 (odd/tasks/comidas-pasos.md L19):
 * - Samsung Health escribe los pasos como UNA muestra de 24 h por día (sin detalle por hora) y no
 *   escribe distancia ni calorías.
 * - El sensor del teléfono escribe pasos (a veces) y distancia en muestras de menos de un minuto.
 * - GloryFit (el reloj) escribe pasos, distancia y calorías en muestras de unos minutos.
 * Pasos: el mayor de los dos totales del día (celular o reloj), nunca la suma. Distancia: por cada
 * hora la fuente que cubrió más, y se suman las horas. Calorías: solo el reloj.
 */
export const GLORYFIT_SOURCE_ID = 'com.yc.gloryfit';
export const SAMSUNG_HEALTH_SOURCE_ID = 'com.sec.android.app.shealth';
/** El id del sensor del teléfono lleva un sufijo propio de cada equipo. */
export const PHONE_SENSOR_SOURCE_PREFIX = 'com.android.healthconnect.phone.';

export type DaySamples = Readonly<Record<HealthMetric, readonly HealthSample[]>>;

/** Resumen de un día local, o null si no hay ninguna muestra utilizable. */
export function summarizeHealthDay(dayId: string, samples: DaySamples, syncedAt: number): HealthDay | null {
  const { fromMs, toMs } = dayBounds(dayId);
  // Una muestra pertenece al día en que empieza; Health Connect puede devolver la misma en dos días.
  const usable = (list: readonly HealthSample[]) =>
    list.filter((s) => s.startMs >= fromMs && s.startMs < toMs && Number.isFinite(s.value) && s.value >= 0);
  const fromWatch = (list: readonly HealthSample[]) => usable(list).filter((s) => s.sourceId === GLORYFIT_SOURCE_ID);
  const isSensor = (s: HealthSample) => s.sourceId?.startsWith(PHONE_SENSOR_SOURCE_PREFIX) === true;

  // Celular: Samsung Health trae el total del día; si no hay, las muestras del sensor del teléfono.
  const samsungSteps = total(usable(samples.steps).filter((s) => s.sourceId === SAMSUNG_HEALTH_SOURCE_ID));
  const phoneSteps = samsungSteps ?? total(usable(samples.steps).filter(isSensor));
  const watchSteps = total(fromWatch(samples.steps));
  const bestSteps = phoneSteps === null || watchSteps === null ? (phoneSteps ?? watchSteps) : Math.max(phoneSteps, watchSteps);

  // Health Connect guarda los pasos como enteros; si el plugin entrega decimales se redondea en vez de perder el día.
  const day: HealthDay = {
    id: dayId,
    steps: bestSteps === null ? null : Math.round(bestSteps),
    distanceMeters: maxPerHour(usable(samples.distance).filter(isSensor), fromWatch(samples.distance)),
    caloriesKcal: total(fromWatch(samples.calories)),
    heartRate: range(usable(samples.heartRate)),
    oxygenSaturation: range(usable(samples.oxygenSaturation)),
    syncedAt,
  };
  const empty = day.steps === null && day.distanceMeters === null && day.caloriesKcal === null && day.heartRate === null && day.oxygenSaturation === null;
  return empty ? null : day;
}

function total(list: readonly HealthSample[]): number | null {
  return list.length ? list.reduce((sum, s) => sum + s.value, 0) : null;
}

/** Por cada hora local, lo que cubrió la fuente que más cubrió; se suman las horas. Null si ninguna tiene datos. */
function maxPerHour(first: readonly HealthSample[], second: readonly HealthSample[]): number | null {
  if (!first.length && !second.length) return null;
  const perHour = (list: readonly HealthSample[]) => {
    const hours = new Map<number, number>();
    for (const s of list) {
      const hour = new Date(s.startMs).getHours();
      hours.set(hour, (hours.get(hour) ?? 0) + s.value);
    }
    return hours;
  };
  const a = perHour(first);
  const b = perHour(second);
  let sum = 0;
  for (const hour of new Set([...a.keys(), ...b.keys()])) sum += Math.max(a.get(hour) ?? 0, b.get(hour) ?? 0);
  return sum;
}

function range(list: readonly HealthSample[]): HealthRange | null {
  if (!list.length) return null;
  const values = list.map((s) => s.value);
  return {
    avg: values.reduce((a, b) => a + b, 0) / values.length,
    min: Math.min(...values),
    max: Math.max(...values),
    samples: values.length,
  };
}
