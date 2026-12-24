import { expect, test } from 'vitest';
import { moneyFor } from './currency';

test('a price is in the money of the region, on the side it’s written there', () => {
  expect(moneyFor('en-US')).toEqual({ symbol: '$', before: true });
  expect(moneyFor('en-GB')).toEqual({ symbol: '£', before: true });
  expect(moneyFor('en-CA')).toEqual({ symbol: '$', before: true });
  expect(moneyFor('de-DE')).toEqual({ symbol: '€', before: false });
  expect(moneyFor('ja-JP')).toMatchObject({ before: true });
  expect(moneyFor('sv-SE')).toEqual({ symbol: 'kr', before: false });
  // A language alone means where it's mostly spoken.
  expect(moneyFor('en')).toEqual({ symbol: '$', before: true });
  expect(moneyFor('en-001')).toBeNull();
  expect(moneyFor('not a locale')).toBeNull();
});
