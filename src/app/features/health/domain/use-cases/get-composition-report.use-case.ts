import { Injectable, inject } from '@angular/core';
import type { CompositionReport } from '../composition-report.entity';
import { CompositionReportRepository } from '../composition-report.repository';

@Injectable()
export class GetCompositionReportUseCase {
  private readonly repo = inject(CompositionReportRepository);

  /** El informe del día local `id` (AAAA-MM-DD), o null si ese día no tiene. */
  execute(id: string): Promise<CompositionReport | null> {
    return this.repo.get(id);
  }
}
