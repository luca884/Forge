import { suggestedMeal } from './suggested-meal';

const at = (hour: number, minute: number) => new Date(2026, 2, 31, hour, minute);

describe('suggestedMeal', () => {
  it.each([
    [0, 0, 'breakfast'],
    [5, 30, 'breakfast'],
    [10, 59, 'breakfast'],
    [11, 0, 'lunch'],
    [14, 59, 'lunch'],
    [15, 0, 'teaTime'],
    [18, 59, 'teaTime'],
    [19, 0, 'dinner'],
    [23, 59, 'dinner'],
  ] as const)('at %i:%i suggests %s', (hour, minute, expected) => {
    expect(suggestedMeal(at(hour, minute))).toBe(expected);
  });
});
