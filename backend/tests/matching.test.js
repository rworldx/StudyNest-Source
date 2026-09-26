/**
 * calculateMatchPercentage — unit tests
 *
 * The score a student sees beside another student's name. It is arithmetic
 * over seven profile factors, computed here and never fetched from anywhere,
 * which is what makes it explainable: a student can be told they share three
 * subjects out of four and the same learning style.
 *
 * Weights, which are the real ones in partners.controller.js and NOT the ones
 * FEATURES.md used to claim:
 *
 *   subjects        30   proportional to the overlap
 *   learning style  20   exact match only
 *   institution     15   exact match, case and space insensitive
 *   location        15   country 10, plus 5 more for the same city
 *   interests       10   proportional to the overlap
 *   age              5   <=2y full, <=5y 3.5, <=10y 2
 *   language         5   exact match only
 *                  ---
 *                  100
 *
 * Academic level is deliberately absent. It filters who appears in the list;
 * it has never contributed to the score. Availability is collected during
 * onboarding and read by neither discovery nor suggestions.
 */

const { calculateMatchPercentage } = require('../controllers/partners.controller');

/** A profile that scores zero against the `full` fixture below. */
const empty = {};

const full = {
  subjects: ['Algorithms', 'Databases'],
  learningStyle: 'visual',
  university: 'Al Buraimi University College',
  location: { country: 'OM', city: 'Buraimi' },
  interests: ['chess', 'cooking'],
  dateOfBirth: new Date('2004-01-01'),
  language: 'en',
};

/** `full`, with only the named keys replaced. */
const like = (over) => ({ ...full, ...over });

describe('calculateMatchPercentage', () => {
  it('scores two identical profiles at 100', () => {
    expect(calculateMatchPercentage(full, { ...full })).toBe(100);
  });

  it('scores two profiles with nothing in common at 0', () => {
    expect(calculateMatchPercentage(empty, empty)).toBe(0);
  });

  it('weights subject overlap proportionally, not all or nothing', () => {
    const a = { subjects: ['A', 'B', 'C', 'D'] };
    const b = { subjects: ['A', 'B'] };
    // 2 shared of max(4,2) = 0.5 x 30 = 15 points of 100
    expect(calculateMatchPercentage(a, b)).toBe(15);
  });

  it('gives learning style 20 and nothing for a mismatch', () => {
    expect(calculateMatchPercentage({ learningStyle: 'visual' }, { learningStyle: 'visual' })).toBe(20);
    expect(calculateMatchPercentage({ learningStyle: 'visual' }, { learningStyle: 'auditory' })).toBe(0);
  });

  it('gives the institution 15, ignoring case and surrounding space', () => {
    expect(calculateMatchPercentage({ university: 'BUC' }, { university: '  buc ' })).toBe(15);
  });

  it('gives the country 10 and the same city 5 more', () => {
    const base = { location: { country: 'OM', city: 'Muscat' } };
    expect(calculateMatchPercentage(base, { location: { country: 'OM', city: 'Salalah' } })).toBe(10);
    expect(calculateMatchPercentage(base, { location: { country: 'OM', city: 'Muscat' } })).toBe(15);
  });

  it('weights interests proportionally, worth 10 at most', () => {
    const a = { interests: ['chess', 'cooking'] };
    expect(calculateMatchPercentage(a, { interests: ['chess', 'cooking'] })).toBe(10);
    expect(calculateMatchPercentage(a, { interests: ['chess'] })).toBe(5);
  });

  it('matches interests regardless of case', () => {
    expect(calculateMatchPercentage({ interests: ['Chess'] }, { interests: ['chess'] })).toBe(10);
  });

  it('steps age down through its bands', () => {
    const born = (y) => ({ dateOfBirth: new Date(`${y}-01-01`) });
    const base = new Date().getFullYear() - 20;
    expect(calculateMatchPercentage(born(base), born(base - 1))).toBe(5);   // <= 2 years
    expect(calculateMatchPercentage(born(base), born(base - 4))).toBe(4);   // <= 5 years, 3.5 rounds to 4
    expect(calculateMatchPercentage(born(base), born(base - 8))).toBe(2);   // <= 10 years
    expect(calculateMatchPercentage(born(base), born(base - 20))).toBe(0);  // beyond
  });

  it('gives a shared language 5', () => {
    expect(calculateMatchPercentage({ language: 'ar' }, { language: 'ar' })).toBe(5);
    expect(calculateMatchPercentage({ language: 'ar' }, { language: 'en' })).toBe(0);
  });

  it('ignores academic level, which filters rather than scores', () => {
    expect(calculateMatchPercentage(like({ level: 'advanced' }), like({ level: 'beginner' }))).toBe(100);
  });

  it('ignores availability, which nothing in discovery reads', () => {
    const withTimes = calculateMatchPercentage(
      like({ availableTimes: [{ day: 'mon', startTime: '09:00', endTime: '11:00' }] }),
      like({ availableTimes: [] }),
    );
    expect(withTimes).toBe(100);
  });

  it('survives missing and malformed fields without NaN', () => {
    for (const bad of [{}, { subjects: null }, { interests: 'not an array' }, { dateOfBirth: 'nonsense' }, { location: null }]) {
      const n = calculateMatchPercentage(bad, full);
      expect(Number.isNaN(n)).toBe(false);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThanOrEqual(100);
    }
  });

  it('never returns outside 0 to 100', () => {
    expect(calculateMatchPercentage(full, full)).toBeLessThanOrEqual(100);
    expect(calculateMatchPercentage(empty, full)).toBeGreaterThanOrEqual(0);
  });
});
