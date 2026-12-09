import type { CompositionPercentages } from '../../domain/composition/composition';
import type { CompositionMass } from '../../domain/composition-report.entity';
import { formatDayShort } from './body-format';

/** Las cinco masas en el orden del informe: su campo en kg, su campo en % y el rótulo. */
export const MASS_ROWS: readonly { kg: CompositionMass; pct: keyof Omit<CompositionPercentages, 'totalKg'>; label: string }[] = [
  { kg: 'adiposeKg', pct: 'adipose', label: 'Masa adiposa' },
  { kg: 'muscleKg', pct: 'muscle', label: 'Masa muscular' },
  { kg: 'boneKg', pct: 'bone', label: 'Masa ósea' },
  { kg: 'residualKg', pct: 'residual', label: 'Masa residual' },
  { kg: 'skinKg', pct: 'skin', label: 'Masa de la piel' },
];

const kg = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const millimeters = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 });

export const formatMassKg = (value: number): string => `${kg.format(value)} kg`;

export const formatMassPercent = (value: number): string => `${percent.format(value)} %`;

/** La diferencia con el informe anterior, con signo: "−1,25 kg", "+0,50 kg", "0,00 kg". */
export function formatMassChange(delta: number): string {
  return delta === 0 ? formatMassKg(0) : `${delta > 0 ? '+' : '−'}${formatMassKg(Math.abs(delta))}`;
}

export const formatSkinfolds = (value: number): string => `${millimeters.format(value)} mm`;

/** Un día AAAA-MM-DD como "23 dic 2025". */
export const formatReportDate = (dayId: string): string => `${formatDayShort(dayId)} ${dayId.slice(0, 4)}`;
