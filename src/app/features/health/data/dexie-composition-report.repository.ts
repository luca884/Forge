import { Injectable, inject } from '@angular/core';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import { CompositionReportDateTakenError, type CompositionReport } from '../domain/composition-report.entity';
import { CompositionReportRepository } from '../domain/composition-report.repository';

@Injectable()
export class DexieCompositionReportRepository extends CompositionReportRepository {
  private readonly db = inject(ForgeDatabaseService);

  // La fila tiene la misma forma que la entidad: solo texto y números.
  async save(report: CompositionReport): Promise<void> {
    await this.db.compositionReports.put(report);
  }

  async move(report: CompositionReport, previousId: string): Promise<void> {
    const table = this.db.compositionReports;
    if (previousId === report.id) return this.save(report);
    // Promesas de Dexie encadenadas, no awaits seguidos: un await nativo puede perder la zona de la
    // transacción (zone.js) y cerrarla antes de tiempo (ver dexie-backup-store.ts). El error del día
    // ocupado aborta la transacción: no queda nada escrito.
    await this.db.transaction('rw', table, () =>
      table.get(report.id).then((taken) => {
        if (taken) throw new CompositionReportDateTakenError(report.id);
        return table.put(report).then(() => table.delete(previousId));
      }),
    );
  }

  async get(id: string): Promise<CompositionReport | null> {
    return (await this.db.compositionReports.get(id)) ?? null;
  }

  async delete(id: string): Promise<void> {
    await this.db.compositionReports.delete(id);
  }

  list(): Promise<CompositionReport[]> {
    return this.db.compositionReports.orderBy('id').toArray();
  }
}
