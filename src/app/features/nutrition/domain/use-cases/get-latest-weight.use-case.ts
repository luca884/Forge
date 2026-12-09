import { Injectable, inject } from '@angular/core';
import { LatestWeightSource } from '../daily-targets-weight.source';

@Injectable()
export class GetLatestWeightUseCase {
  private readonly source = inject(LatestWeightSource);

  /** El último peso registrado en kg, o `null` si todavía no hay ninguno. */
  execute(): Promise<number | null> {
    return this.source.latestWeightKg();
  }
}
