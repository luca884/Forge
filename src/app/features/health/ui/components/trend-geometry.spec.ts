import { barGeometry, lineGeometry, valueDomain } from './trend-geometry';

describe('barGeometry', () => {
  it('scales bars to the largest value, anchored to the bottom, one slot per day', () => {
    const bars = barGeometry([50, 100, 25], 300, 80, 0);
    expect(bars).toEqual([
      { x: 0, y: 40, width: 100, height: 40 },
      { x: 100, y: 0, width: 100, height: 80 },
      { x: 200, y: 60, width: 100, height: 20 },
    ]);
  });

  it('leaves a gap between bars and keeps a day without data empty', () => {
    const bars = barGeometry([10, null, 10], 300, 80, 4);
    expect(bars[1]).toBeNull();
    expect(bars[0]).toEqual({ x: 2, y: 0, width: 96, height: 80 });
    expect(bars[2]).toEqual({ x: 202, y: 0, width: 96, height: 80 });
  });

  it('draws zero values and an all-zero series as empty bars, never as NaN', () => {
    expect(barGeometry([0, 0], 100, 80, 0)).toEqual([
      { x: 0, y: 80, width: 50, height: 0 },
      { x: 50, y: 80, width: 50, height: 0 },
    ]);
  });

  it('returns nothing for an empty series', () => {
    expect(barGeometry([], 100, 80, 0)).toEqual([]);
  });
});

describe('lineGeometry', () => {
  it('spreads points evenly and maps the lowest value to the bottom and the highest to the top, inside the padding', () => {
    const { segments } = lineGeometry([60, 90, 75], 200, 100, 10);
    expect(segments).toEqual([
      [
        { x: 0, y: 90 },
        { x: 100, y: 10 },
        { x: 200, y: 50 },
      ],
    ]);
  });

  it('breaks the line at days without data', () => {
    const { segments, dots } = lineGeometry([60, null, 70, 80], 300, 100, 0);
    expect(segments).toHaveLength(2);
    expect(segments[0]).toHaveLength(1);
    expect(segments[1]).toHaveLength(2);
    expect(dots).toHaveLength(3);
  });

  it('joins the days with data across the gaps when asked, keeping each point in its day', () => {
    const { segments, dots } = lineGeometry([null, 60, null, null, 80, null], 500, 100, 0, true);
    expect(segments).toEqual([
      [
        { x: 100, y: 100 },
        { x: 400, y: 0 },
      ],
    ]);
    expect(dots).toEqual(segments[0]);
  });

  it('gives the same geometry with connectGaps omitted, undefined or false, and the same dots when true', () => {
    const series: (number | null)[][] = [
      [null, null, 60, 61, 62, null, 64],
      [60, null, null, 62, 63, null, 65],
      [60, 61, 62, null, null],
      [5],
      [3, 3, 3, 3],
      [null, null, null],
    ];
    for (const values of series) {
      const base = lineGeometry(values, 300, 80, 6);
      expect(lineGeometry(values, 300, 80, 6, undefined)).toEqual(base);
      expect(lineGeometry(values, 300, 80, 6, false)).toEqual(base);
      expect(lineGeometry(values, 300, 80, 6, true).dots).toEqual(base.dots);
    }
  });

  it('still breaks the line by default, as the health trend expects', () => {
    expect(lineGeometry([60, null, 70], 200, 100, 0).segments).toHaveLength(2);
    expect(lineGeometry([60, null, 70], 200, 100, 0, false).segments).toHaveLength(2);
  });

  it('centers a flat series and a single point', () => {
    expect(lineGeometry([70, 70], 100, 100, 10).dots).toEqual([
      { x: 0, y: 50 },
      { x: 100, y: 50 },
    ]);
    expect(lineGeometry([70], 100, 100, 10).dots).toEqual([{ x: 50, y: 50 }]);
  });

  it('keeps a lone dot inside the chart without moving a multi-point series', () => {
    expect(lineGeometry([null, null, 72], 300, 80, 6, true).dots).toEqual([{ x: 294, y: 40 }]);
    expect(lineGeometry([72, null, null], 300, 80, 6, true).dots).toEqual([{ x: 6, y: 40 }]);
    expect(lineGeometry([71, null, 72], 300, 80, 6, true).dots).toEqual([{ x: 0, y: 74 }, { x: 300, y: 6 }]);
  });

  it('returns nothing when no day has data', () => {
    expect(lineGeometry([null, null], 100, 100, 10)).toEqual({ segments: [], dots: [] });
  });
});

describe('valueDomain', () => {
  it('runs bars from zero to the largest value', () => {
    expect(valueDomain([50, null, 100, 25], 'bars')).toEqual({ min: 0, max: 100 });
  });

  it('runs lines from the lowest to the highest value, like lineGeometry draws them', () => {
    expect(valueDomain([72, null, 60, 90], 'line')).toEqual({ min: 60, max: 90 });
  });

  it('has no domain when no day has data', () => {
    expect(valueDomain([null, null], 'bars')).toBeNull();
    expect(valueDomain([null, null], 'line')).toBeNull();
    expect(valueDomain([], 'line')).toBeNull();
  });

  it('gives a single value as a flat line domain and as a bar from zero', () => {
    expect(valueDomain([70], 'line')).toEqual({ min: 70, max: 70 });
    expect(valueDomain([null, 70, null], 'bars')).toEqual({ min: 0, max: 70 });
  });

  it('keeps an all-zero bar series at zero', () => {
    expect(valueDomain([0, 0], 'bars')).toEqual({ min: 0, max: 0 });
  });
});
