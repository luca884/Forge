import { Injectable, inject } from '@angular/core';
import { ListBodyEntriesUseCase } from '@features/health/domain/use-cases/list-body-entries.use-case';
import { LatestWeightSource } from '../domain/daily-targets-weight.source';

/** El peso sale del registro corporal de Salud: no se duplica en nutrición. */
@Injectable()
export class HealthLatestWeightSource extends LatestWeightSource {
  private readonly listBodyEntries = inject(ListBodyEntriesUseCase);

  async latestWeightKg(): Promise<number | null> {
    // Un día con solo medidas no cuenta: se busca el último día que sí tiene peso.
    const entries = await this.listBodyEntries.execute('0000-01-01', '9999-12-31');
    return entries.reduce<number | null>((latest, entry) => entry.weightKg ?? latest, null);
  }
}
