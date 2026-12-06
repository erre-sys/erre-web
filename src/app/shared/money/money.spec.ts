import { cents, money } from './money';

describe('money', () => {
  it('adds money in cents', () => {
    expect(cents('5.45')).toBe(545);
    expect(cents('5.4')).toBe(540);
    expect(cents('5')).toBe(500);
    expect(money(cents('0.10') + cents('0.20'))).toBe('0.30');
    expect(money(7)).toBe('0.07');
  });
});
