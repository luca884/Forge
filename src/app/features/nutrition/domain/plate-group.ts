/**
 * El grupo de un plato en una comida registrada: todos los registros que se cargaron juntos desde
 * un plato comparten `groupId`, y `name` es el nombre del plato copiado al cargarlos (editar o
 * borrar el plato no cambia los días ya registrados).
 */
export interface PlateGroup {
  readonly groupId: string;
  readonly name: string;
}

export const MAX_PLATE_NAME_LENGTH = 80;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Compartida por el registro de comidas y el respaldo. Revisa los valores sin cambiarlos. */
export function plateGroupValidationError(group: unknown): string | null {
  if (!isRecord(group)) return 'el grupo del plato no es válido';
  const { groupId, name } = group;
  if (typeof groupId !== 'string' || groupId.trim() === '') return 'falta el id del grupo del plato';
  if (typeof name !== 'string' || name.trim() === '') return 'falta el nombre del plato';
  if (name.trim().length > MAX_PLATE_NAME_LENGTH) return `el nombre del plato admite hasta ${MAX_PLATE_NAME_LENGTH} caracteres`;
  return null;
}

/** Campo por campo: una propiedad de más nunca llega a la base ni al respaldo. Valida antes de llamarla. */
export function pickPlateGroup(group: PlateGroup): PlateGroup {
  return { groupId: group.groupId, name: group.name };
}
