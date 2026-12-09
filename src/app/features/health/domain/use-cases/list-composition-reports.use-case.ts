import { Injectable, inject } from '@angular/core';
import type { CompositionReport } from '../composition-report.entity';
import { CompositionReportRepository } from '../composition-report.repository';

@Injectable()
export class ListCompositionReportsUseCase {
  private readonly repo = inject(CompositionReportRepository);

  /** Todos los informes, del más viejo al más nuevo. */
  execute(): Promise<CompositionReport[]> {
    return this.repo.list();
  }
}
