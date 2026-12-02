import { Injectable, inject } from '@angular/core';
import { ListActivitiesUseCase } from '@features/activities/domain/use-cases/list-activities.use-case';
import { dayBounds } from '@features/health/domain/local-day';
import { ListBodyEntriesUseCase } from '@features/health/domain/use-cases/list-body-entries.use-case';
import { ListMealEntriesUseCase } from '@features/nutrition/domain/use-cases/list-meal-entries.use-case';
import { SessionRepository } from '@features/training/domain/session.repository';
import { type DiaryDay, groupDiary } from '../diary';

@Injectable()
export class ListDiaryUseCase {
  private readonly sessionRepo = inject(SessionRepository);
  private readonly listMeals = inject(ListMealEntriesUseCase);
  private readonly listBody = inject(ListBodyEntriesUseCase);
  private readonly listActivities = inject(ListActivitiesUseCase);

  /** Registros del diario entre `fromDay` y `toDay` (días locales AAAA-MM-DD, incluidos). */
  async execute(fromDay: string, toDay: string): Promise<readonly DiaryDay[]> {
    const [sessions, meals, bodies, activities] = await Promise.all([
      this.sessionRepo.getAllSessions(new Date(dayBounds(fromDay).fromMs)),
      this.listMeals.execute(fromDay, toDay),
      this.listBody.execute(fromDay, toDay),
      this.listActivities.execute(),
    ]);
    return groupDiary({ sessions, meals, bodies, activities }, fromDay, toDay);
  }
}
