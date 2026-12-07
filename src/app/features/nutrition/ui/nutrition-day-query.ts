// Omitimos `day` para hoy porque es el día por defecto de Comidas y del formulario.
export function nutritionDayQuery(day: string, today: string): string | null {
  return day === today ? null : day;
}
