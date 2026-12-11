import { multiplyPrice } from '../../src/domain/money';

describe('multiplyPrice', () => {
  it.each([
    [33.33, 3, 99.99],
    [0.1, 3, 0.3],
    [499.5, 2, 999],
    [0, 5, 0],
  ])('%d x %d is exactly %d, with no floating point drift', (unitPrice, quantity, expected) => {
    expect(multiplyPrice(unitPrice, quantity)).toBe(expected);
  });
});
