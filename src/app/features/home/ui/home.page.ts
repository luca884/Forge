import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FgEmptyStateComponent, FgIconComponent, type IconName } from '@core/shared/ui';
import { formatDistance, formatDuration } from '@features/activities/ui/format/activity-format';
import { addDays } from '@features/health/domain/health-trend';
import { localDayId } from '@features/health/domain/local-day';
import { MEAL_LABELS } from '@features/nutrition/ui/format/meal-format';
import type { DiaryDay } from '../domain/diary';
import { ListDiaryUseCase } from '../domain/use-cases/list-diary.use-case';

// Earliest year dayBounds can construct without Date's 1900 offset for years 0–99.
const DIARY_START = '0100-01-01';
const dateFormat = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'long', year: 'numeric' });
const timeFormat = new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

type Entry = DiaryDay['entries'][number];

function describeEntry(entry: Entry) {
  switch (entry.kind) {
    case 'session':
      return {
        category: 'Entrenamiento', title: 'Sesión de entrenamiento', detail: '',
        route: entry.session.status === 'completed' ? ['/training', 'history', entry.session.id] : ['/training'],
        start: entry.startedAt,
      };
    case 'activity':
      return {
        category: 'Recorrido', title: entry.activity.name,
        detail: [formatDistance(entry.activity.stats.distanceMeters),
          entry.activity.stats.elapsedSeconds === null ? null : formatDuration(entry.activity.stats.elapsedSeconds)]
          .filter(Boolean).join(' · '),
        route: ['/activities', entry.activity.id], start: entry.startedAt,
      };
    case 'meal':
      return {
        category: 'Comida', title: MEAL_LABELS[entry.meal], detail: entry.entry.foodName,
        route: ['/nutrition', 'meals', entry.entry.id, 'edit'], start: null,
      };
    case 'body':
      return {
        category: 'Cuerpo/Salud', title: 'Registro corporal', detail: '',
        route: ['/health', 'body', entry.entry.id, 'edit'], start: null,
      };
  }
}

function toRow(entry: Entry) {
  const { start, ...row } = describeEntry(entry);
  return {
    ...row,
    key: row.route.join('/') + ':' + (entry.kind === 'session' ? entry.session.id : ''),
    time: start === null ? null : { label: timeFormat.format(start), iso: new Date(start).toISOString() },
  };
}

interface DayView {
  day: string;
  label: string;
  rows: ReturnType<typeof toRow>[];
}

@Component({
  selector: 'fg-home-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, FgEmptyStateComponent, FgIconComponent],
  templateUrl: './home.page.html',
})
export class HomePage implements OnInit {
  private readonly listDiary = inject(ListDiaryUseCase);

  protected readonly showHistory = inject(ActivatedRoute).snapshot.data['showHistory'] === true;

  protected readonly areas: readonly { title: string; description: string; url: string; icon: IconName }[] = [
    { title: 'Entrenar', description: 'Rutinas, ejercicios y progreso', url: '/training', icon: 'dumbbell' },
    { title: 'Comidas', description: 'Comidas del día', url: '/nutrition', icon: 'list' },
    { title: 'Cuerpo/Salud', description: 'Mediciones y salud', url: '/health', icon: 'weight' },
    { title: 'Recorridos', description: 'Caminatas y archivos GPX', url: '/activities', icon: 'route' },
  ];
  protected readonly diary = signal<DayView[] | 'error' | null>(null);

  ngOnInit(): void {
    void this.loadDiary();
  }

  private async loadDiary(): Promise<void> {
    const today = localDayId(new Date());
    const yesterday = addDays(today, -1);
    try {
      const days = await this.listDiary.execute(DIARY_START, today);
      this.diary.set(days.map(({ day, entries }) => ({
        day,
        label: day === today ? 'Hoy' : day === yesterday ? 'Ayer' : dateFormat.format(new Date(day + 'T12:00:00')),
        rows: entries.map(toRow),
      })));
    } catch {
      this.diary.set('error');
    }
  }
}
