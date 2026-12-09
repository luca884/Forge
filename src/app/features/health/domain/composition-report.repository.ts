import type { CompositionReport } from './composition-report.entity';

export abstract class CompositionReportRepository {
  /** Guarda el informe del día; si ese día ya tenía uno, lo reemplaza entero. */
  abstract save(report: CompositionReport): Promise<void>;
  /**
   * Guarda el informe en su día y borra el del día `previousId`, todo o nada: si algo falla,
   * queda como estaba. Si el día nuevo ya tiene otro informe, rechaza con `CompositionReportDateTakenError`
   * y no escribe nada. Con `previousId` igual al día del informe solo lo guarda: nunca lo borra.
   */
  abstract move(report: CompositionReport, previousId: string): Promise<void>;
  /** El informe del día local `id` (AAAA-MM-DD), o null si ese día no tiene. */
  abstract get(id: string): Promise<CompositionReport | null>;
  abstract delete(id: string): Promise<void>;
  /** Todos los informes, del más viejo al más nuevo. */
  abstract list(): Promise<CompositionReport[]>;
}
