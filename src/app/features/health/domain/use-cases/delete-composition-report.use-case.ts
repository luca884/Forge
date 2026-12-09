import { Injectable, inject } from '@angular/core';
import { CompositionReportRepository } from '../composition-report.repository';

@Injectable()
export class DeleteCompositionReportUseCase {
  private readonly repo = inject(CompositionReportRepository);

  execute(id: string): Promise<void> {
    return this.repo.delete(id);
  }
}
