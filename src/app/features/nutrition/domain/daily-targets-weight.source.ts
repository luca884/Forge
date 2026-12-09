/** De dónde sale el peso para las metas: el último registrado. Lo implementa la capa de datos. */
export abstract class LatestWeightSource {
  /** Peso en kg del día más reciente que tiene peso cargado, o `null` si nunca se registró uno. */
  abstract latestWeightKg(): Promise<number | null>;
}
