import type { NutritionTargets } from '../../domain/targets/nutrition-targets.model';
import type { Nutrients } from '../../domain/meal-entry.entity';
import { formatQuantity } from './nutrition-day-format';

export interface TargetRow {
  readonly label: string;
  /** Consumido de meta, con la unidad. */
  readonly progress: string;
  /** Lo que falta, «Meta cumplida» o el exceso (nunca un número negativo). */
  readonly balance: string;
  readonly exceeded: boolean;
  /** El consumido solo, sin la unidad. */
  readonly used: string;
  /** La meta: «de 150 g». */
  readonly goal: string;
  readonly unit: string;
  /** Lo que falta o el exceso, sin signo ni unidad; vacío si la meta está cumplida. */
  readonly amount: string;
  /** Avance de 0 a 100 para la barra y el anillo (se queda en 100 al pasarse). */
  readonly percent: number;
}

const METRICS = [
  { label: 'Calorías', unit: 'kcal', consumed: (n: Nutrients) => n.kcal, target: (t: NutritionTargets) => t.kcal },
  { label: 'Proteína', unit: 'g', consumed: (n: Nutrients) => n.protein, target: (t: NutritionTargets) => t.proteinG },
  { label: 'Carbos', unit: 'g', consumed: (n: Nutrients) => n.carbs, target: (t: NutritionTargets) => t.carbsG },
  { label: 'Grasa', unit: 'g', consumed: (n: Nutrients) => n.fat, target: (t: NutritionTargets) => t.fatG },
] as const;

/** Un decimal alcanza: los consumidos ya vienen redondeados a uno y esto saca el ruido del punto flotante. */
const round1 = (value: number): number => Math.round(value * 10) / 10;

export function formatTargetRows(consumed: Nutrients, targets: NutritionTargets): TargetRow[] {
  return METRICS.map(({ label, unit, consumed: pickConsumed, target: pickTarget }) => {
    const done = pickConsumed(consumed);
    const goal = pickTarget(targets);
    const left = round1(goal - done);
    return {
      label,
      progress: `${formatQuantity(done)} de ${formatQuantity(goal)} ${unit}`,
      used: formatQuantity(done),
      goal: `de ${formatQuantity(goal)} ${unit}`,
      unit,
      amount: left === 0 ? '' : formatQuantity(Math.abs(left)),
      percent: goal > 0 ? Math.min(100, Math.max(0, (done / goal) * 100)) : 0,
      balance: left > 0 ? `Faltan ${formatQuantity(left)} ${unit}`
        : left < 0 ? `+${formatQuantity(-left)} ${unit} de más` : 'Meta cumplida',
      exceeded: left < 0,
    };
  });
}
