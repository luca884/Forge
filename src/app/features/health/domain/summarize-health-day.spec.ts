import { GLORYFIT_SOURCE_ID, PHONE_SENSOR_SOURCE_PREFIX, SAMSUNG_HEALTH_SOURCE_ID, summarizeHealthDay, type DaySamples } from './summarize-health-day';
import type { HealthSample } from './health-source';

const at = (hour: number) => new Date(2026, 10, 27, hour).getTime();
const sample = (hour: number, value: number, sourceId: string | null = GLORYFIT_SOURCE_ID): HealthSample => ({ startMs: at(hour), value, sourceId });
const samsung = (value: number): HealthSample => sample(0, value, SAMSUNG_HEALTH_SOURCE_ID);
const sensor = (hour: number, value: number): HealthSample => sample(hour, value, `${PHONE_SENSOR_SOURCE_PREFIX}j3c375d78`);
const none: DaySamples = { steps: [], distance: [], calories: [], heartRate: [], oxygenSaturation: [] };
const summarize = (samples: Partial<DaySamples>) => summarizeHealthDay('2026-11-27', { ...none, ...samples }, 99);

describe('summarizeHealthDay', () => {
  it('returns null when the day has no usable sample', () => {
    expect(summarize({})).toBeNull();
  });

  it('sums steps, distance and calories from GloryFit', () => {
    const day = summarize({
      steps: [sample(8, 1000), sample(9, 2500)],
      distance: [sample(8, 700.5), sample(9, 1800)],
      calories: [sample(8, 40), sample(9, 60.5)],
    });
    expect(day).toEqual({ id: '2026-11-27', steps: 3500, distanceMeters: 2500.5, caloriesKcal: 100.5, heartRate: null, oxygenSaturation: null, syncedAt: 99 });
  });

  it('rounds a fractional step total to the nearest whole step and keeps distance and calories as they are', () => {
    const day = summarize({
      steps: [sample(8, 10.5), sample(9, 2000.25)],
      distance: [sample(8, 700.5)],
      calories: [sample(8, 40.25)],
    });
    expect(day).toEqual({ id: '2026-11-27', steps: 2011, distanceMeters: 700.5, caloriesKcal: 40.25, heartRate: null, oxygenSaturation: null, syncedAt: 99 });
  });

  it('ignores steps, distance and calories from unknown sources, so totals are not counted three times', () => {
    const day = summarize({
      steps: [sample(8, 1000), sample(8, 400, null), sample(9, 9000, 'com.example.other')],
      distance: [sample(8, 10, 'android')],
      calories: [sample(8, 5, SAMSUNG_HEALTH_SOURCE_ID), sample(8, 7, 'com.example.other')],
    });
    expect(day?.steps).toBe(1000);
    expect(day?.distanceMeters).toBeNull();
    expect(day?.caloriesKcal).toBeNull();
  });

  describe('steps from the phone and the watch (odd/tasks/comidas-pasos.md S4)', () => {
    it('takes the phone total when it counted more than the watch, and never adds them', () => {
      // Real data of 2026-11-27: Samsung Health 2459, GloryFit 58.
      expect(summarize({ steps: [samsung(2459), sample(10, 13), sample(11, 15), sample(15, 30)] })?.steps).toBe(2459);
    });

    it('takes the watch total when it counted more than the phone (a day without the phone)', () => {
      expect(summarize({ steps: [samsung(100), sample(10, 1500), sample(11, 2500)] })?.steps).toBe(4000);
    });

    it('uses the watch alone or the phone alone when the other has no data', () => {
      expect(summarize({ steps: [samsung(2392)] })?.steps).toBe(2392);
      expect(summarize({ steps: [sample(9, 438)] })?.steps).toBe(438);
    });

    it('falls back to the phone sensor samples when Samsung Health wrote none, but never adds them to Samsung Health', () => {
      expect(summarize({ steps: [sensor(10, 28), sensor(11, 79)] })?.steps).toBe(107);
      expect(summarize({ steps: [samsung(225), sensor(10, 28), sensor(11, 79), sensor(16, 118)] })?.steps).toBe(225);
    });

    it('rounds the chosen total and keeps a zero total as data', () => {
      expect(summarize({ steps: [samsung(100.4)] })?.steps).toBe(100);
      expect(summarize({ steps: [samsung(0), sample(9, 0)] })?.steps).toBe(0);
    });
  });

  describe('distance from the phone sensor and the watch', () => {
    it('takes, for each hour, the source that covered more distance, and adds the hours', () => {
      // Hour 10: phone 18.3 vs watch 10; hour 15: only the watch (20); hour 16: only the phone (74.1).
      const day = summarize({ distance: [sensor(10, 10.3), sensor(10, 8), sample(10, 10), sample(15, 20), sensor(16, 74.1)] });
      expect(day?.distanceMeters).toBeCloseTo(18.3 + 20 + 74.1, 5);
    });

    it('uses one source alone when the other has no data, and ignores Samsung Health', () => {
      expect(summarize({ distance: [sensor(9, 100), sensor(10, 50)] })?.distanceMeters).toBe(150);
      expect(summarize({ distance: [sample(9, 40)] })?.distanceMeters).toBe(40);
      expect(summarize({ distance: [samsung(5000)] })).toBeNull();
      expect(summarize({ steps: [sample(8, 1)], distance: [samsung(5000)] })?.distanceMeters).toBeNull();
    });
  });

  it('keeps a zero total from GloryFit as data, not as missing', () => {
    expect(summarize({ steps: [sample(8, 0)] })?.steps).toBe(0);
  });

  it('summarizes heart rate and oxygen saturation from any source', () => {
    const day = summarize({
      heartRate: [sample(8, 60, 'a'), sample(9, 90, 'b'), sample(10, 72, null)],
      oxygenSaturation: [sample(8, 96), sample(9, 98)],
    });
    expect(day?.heartRate).toEqual({ avg: 74, min: 60, max: 90, samples: 3 });
    expect(day?.oxygenSaturation).toEqual({ avg: 97, min: 96, max: 98, samples: 2 });
  });

  it('assigns a sample to the day it starts in and drops those that start in another day', () => {
    const outside = { startMs: new Date(2026, 10, 28, 0, 0).getTime(), value: 777, sourceId: GLORYFIT_SOURCE_ID };
    const before = { startMs: new Date(2026, 10, 26, 23, 59).getTime(), value: 555, sourceId: GLORYFIT_SOURCE_ID };
    expect(summarize({ steps: [sample(8, 100), outside, before] })?.steps).toBe(100);
  });

  it('ignores samples with a negative or non-finite value', () => {
    const day = summarize({ steps: [sample(8, 100), sample(9, -5), sample(10, Number.NaN)], heartRate: [sample(8, Number.NaN)] });
    expect(day?.steps).toBe(100);
    expect(day?.heartRate).toBeNull();
  });
});
