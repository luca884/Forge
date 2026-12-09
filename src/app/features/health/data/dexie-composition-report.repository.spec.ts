import { TestBed } from '@angular/core/testing';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import { CompositionReportDateTakenError, type CompositionReport } from '../domain/composition-report.entity';
import { CompositionReportRepository } from '../domain/composition-report.repository';
import { SaveCompositionReportUseCase } from '../domain/use-cases/save-composition-report.use-case';
import { DexieCompositionReportRepository } from './dexie-composition-report.repository';

const report = (id: string, change: Partial<CompositionReport> = {}): CompositionReport => ({
  id,
  adiposeKg: 19,
  muscleKg: 40.5,
  boneKg: 8,
  residualKg: 7.9,
  skinKg: 3.9,
  sumSixSkinfoldsMm: 88,
  updatedAt: 5,
  ...change,
});

describe('DexieCompositionReportRepository', () => {
  let db: ForgeDatabaseService;
  let repo: CompositionReportRepository;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [ForgeDatabaseService, SaveCompositionReportUseCase, { provide: CompositionReportRepository, useClass: DexieCompositionReportRepository }],
    });
    db = TestBed.inject(ForgeDatabaseService);
    repo = TestBed.inject(CompositionReportRepository);
    await db.open();
  });

  afterEach(async () => {
    db.close();
    await db.delete();
  });

  it('stores reports keyed by date and lists them oldest first', async () => {
    for (const id of ['2025-04-15', '2024-10-20', '2025-01-15']) await repo.save(report(id));
    const found = await repo.list();
    expect(found.map((r) => r.id)).toEqual(['2024-10-20', '2025-01-15', '2025-04-15']);
    expect(found[0]).toEqual(report('2024-10-20'));
  });

  it('lists nothing when there are no reports', async () => {
    expect(await repo.list()).toEqual([]);
  });

  it('replaces the whole report of a date that already has one', async () => {
    await repo.save(report('2025-04-15'));
    await repo.save(report('2025-04-15', { adiposeKg: 10, sumSixSkinfoldsMm: null, updatedAt: 9 }));
    expect(await db.table('compositionReports').toArray()).toEqual([report('2025-04-15', { adiposeKg: 10, sumSixSkinfoldsMm: null, updatedAt: 9 })]);
  });

  it('gets one date, or null when that date has no report', async () => {
    await repo.save(report('2025-04-15'));
    expect(await repo.get('2025-04-15')).toEqual(report('2025-04-15'));
    expect(await repo.get('2025-04-14')).toBeNull();
  });

  it('moves a report to another date: the new date is stored and the old one is gone', async () => {
    await repo.save(report('2025-04-14'));
    await repo.save(report('2025-04-15'));
    await repo.move(report('2025-04-10', { adiposeKg: 10 }), '2025-04-15');
    expect(await db.table('compositionReports').toArray()).toEqual([report('2025-04-10', { adiposeKg: 10 }), report('2025-04-14')]);
  });

  it('moving onto a date that already has a report is rejected and writes nothing', async () => {
    await repo.save(report('2025-01-15'));
    await repo.save(report('2025-04-15'));
    const move = repo.move(report('2025-01-15', { muscleKg: 33 }), '2025-04-15');
    await expect(move).rejects.toThrow(CompositionReportDateTakenError);
    await expect(move).rejects.toThrow('Ya hay un informe del 15/01/2025. Editá ese o borralo primero.');
    expect(await db.table('compositionReports').toArray()).toEqual([report('2025-01-15'), report('2025-04-15')]);
  });

  it('moving a report to its own date just saves it and never deletes it', async () => {
    await repo.save(report('2025-04-15'));
    await repo.move(report('2025-04-15', { muscleKg: 33, updatedAt: 9 }), '2025-04-15');
    expect(await db.table('compositionReports').toArray()).toEqual([report('2025-04-15', { muscleKg: 33, updatedAt: 9 })]);
  });

  it('the save use case rejects an edit moved onto a taken date and leaves both reports as they were', async () => {
    await repo.save(report('2025-01-15'));
    await repo.save(report('2025-04-15'));
    const { updatedAt, ...input } = report('2025-01-15', { adiposeKg: 20 });
    void updatedAt;
    await expect(TestBed.inject(SaveCompositionReportUseCase).execute(input, '2025-04-15')).rejects.toThrow(
      'Ya hay un informe del 15/01/2025. Editá ese o borralo primero.',
    );
    expect(await db.table('compositionReports').toArray()).toEqual([report('2025-01-15'), report('2025-04-15')]);
  });

  it('the save use case moves an edit onto a free date', async () => {
    await repo.save(report('2025-04-15'));
    const { updatedAt, ...input } = report('2025-04-14', { adiposeKg: 20 });
    void updatedAt;
    await TestBed.inject(SaveCompositionReportUseCase).execute(input, '2025-04-15');
    expect((await db.table('compositionReports').toArray()).map((r) => r.id)).toEqual(['2025-04-14']);
  });

  it('a move that cannot delete the old date saves nothing', async () => {
    await repo.save(report('2025-04-15'));
    jest.spyOn(db.compositionReports, 'delete').mockRejectedValue(new Error('disco lleno'));
    await expect(repo.move(report('2025-04-10'), '2025-04-15')).rejects.toThrow('disco lleno');
    jest.restoreAllMocks();
    expect(await db.table('compositionReports').toArray()).toEqual([report('2025-04-15')]);
  });

  it('deletes one date and leaves the others', async () => {
    await repo.save(report('2025-04-14'));
    await repo.save(report('2025-04-15'));
    await repo.delete('2025-04-15');
    expect((await db.table('compositionReports').toArray()).map((r) => r.id)).toEqual(['2025-04-14']);
  });
});
