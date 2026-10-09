export const round2 = (value: number): number =>
  Math.round((value + Number.EPSILON) * 100) / 100;

export const formatMoney = (value: number): string => `$${round2(value).toFixed(2)}`;
