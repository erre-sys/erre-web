import { portionsOf } from './production-form';

describe('portions of a production', () => {
  it('counts the whole portions and what is left', () => {
    expect(portionsOf(4000, 300, 'g')).toEqual({ pax: 13, leftover: '100 g' });
    expect(portionsOf(4000, 200, 'g')).toEqual({ pax: 20, leftover: '0 g' });
  });

  it('does not lose a portion to floating point', () => {
    // 4 kg in portions of 0.3 kg: 13 portions and 0.1 kg, not 0.0999…
    expect(portionsOf(4, 0.3, 'kg')).toEqual({ pax: 13, leftover: '0.1 kg' });
    expect(portionsOf(0.9, 0.3, 'kg')).toEqual({ pax: 3, leftover: '0 kg' });
  });
});
