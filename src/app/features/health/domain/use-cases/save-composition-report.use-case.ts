import { Injectable, inject } from '@angular/core';
import { createCompositionReport, type CompositionReport } from '../composition-report.entity';
import { CompositionReportRepository } from '../composition-report.repository';

/** Lo que carga el usuario; la fecha de actualización la pone el caso de uso. */
export type CompositionReportInput = Omit<CompositionReport, 'updatedAt'>;

@Injectable()
export class SaveCompositionReportUseCase {
  private readonly repo = inject(CompositionReportRepository);

  /**
   * Valida y guarda el informe del día, reemplazando el que ya hubiera. Al editar, `previousId` es
   * el día original: si cambió, el informe se mueve en un solo paso y el día viejo queda vacío.
   */
  async execute(input: CompositionReportInput, previousId?: string): Promise<CompositionReport> {
    const report = createCompositionReport({ ...input, updatedAt: Date.now() });
    if (previousId !== undefined && previousId !== report.id) {
      await this.repo.move(report, previousId);
    } else {
      await this.repo.save(report);
    }
    return report;
  }
}
