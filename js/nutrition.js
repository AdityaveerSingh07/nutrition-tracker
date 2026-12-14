export const ACTIVITY = {
  sedentary: { label: 'Mostly sitting', sub: 'Desk job, little exercise', factor: 1.2, protein: 1.2 },
  light: { label: 'Lightly active', sub: 'Exercise 1–3 days a week', factor: 1.375, protein: 1.4 },
  moderate: { label: 'Active', sub: 'Exercise 3–5 days a week', factor: 1.55, protein: 1.6 },
  high: { label: 'Very active', sub: 'Hard training 6–7 days a week', factor: 1.725, protein: 1.8 },
};
export const GOAL = {
  lose: { label: 'Lose fat', sub: 'About 15% fewer calories', factor: .85, protein: .2 },
  maintain: { label: 'Stay fit', sub: 'Keep my current weight', factor: 1, protein: 0 },
  gain: { label: 'Build muscle', sub: 'About 10% more calories', factor: 1.1, protein: .2 },
};
export const GENDER = { male: { label: 'Male' }, female: { label: 'Female' }, other: { label: 'Other' } };

export const cm = p => (p.ft * 12 + p.inch) * 2.54;
export const bmi = p => p.kg / (cm(p) / 100) ** 2;

export const MIN_KCAL = 1000, MAX_KCAL = 6000;

/**
 * Splits a person's own calorie target in a fixed order: protein for their body first, then carbs, then fat with
 * what is left (always 20 to 30% of calories), then fibre.
 */
function split(kcal, protein) {
  const p = Math.round(Math.min(Math.max(protein, kcal * .15 / 4), kcal * .35 / 4));
  const carbs = Math.min(kcal * .55, kcal * .8 - p * 4);
  const f = Math.round((kcal - p * 4 - carbs) / 9);
  return { p, c: Math.round((kcal - p * 4 - f * 9) / 4), f, b: Math.round(kcal / 1000 * 14) };
}

/** Daily targets. With `kcalGoal` set, the calories are the person's own. BMR: Mifflin–St Jeor; "other" uses the midpoint of the male and female constants. */
export function targets(p) {
  const bmr = 10 * p.kg + 6.25 * cm(p) - 5 * p.age + { male: 5, female: -161, other: -78 }[p.gender];
  const tdee = bmr * ACTIVITY[p.activity].factor;
  // No calorie deficit for teenagers or anyone already underweight.
  const noDeficit = p.goal === 'lose' && (p.age < 18 || bmi(p) < 18.5);
  const goal = noDeficit ? GOAL.maintain : GOAL[p.goal];
  const floor = { male: 1500, female: 1200, other: 1350 }[p.gender];
  const kcal = Math.round(Math.max(tdee * goal.factor, floor) / 10) * 10;
  // Protein scales with body weight, capped at the weight for BMI 27 so it stays realistic.
  const refKg = Math.min(p.kg, 27 * (cm(p) / 100) ** 2);
  const need = refKg * (ACTIVITY[p.activity].protein + goal.protein);
  const rest = { bmr: Math.round(bmr), tdee: Math.round(tdee), noDeficit, auto: kcal };
  if (p.kcalGoal) {
    const own = p.kcalGoal, fragile = p.age < 18 || bmi(p) < 18.5;
    return { kcal: own, ...split(own, need), ...rest, manual: true, low: own < floor || (fragile && own < tdee * .95), high: own > tdee * 1.35 };
  }
  const protein = Math.round(Math.min(need, kcal * .35 / 4));
  const fat = Math.round(kcal * .27 / 9);
  const carbs = Math.round((kcal - protein * 4 - fat * 9) / 4);
  const fibre = Math.round(kcal / 1000 * 14);
  return { kcal, p: protein, c: carbs, f: fat, b: fibre, ...rest };
}
