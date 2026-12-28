const mostSuggestions = 400;

export const byFrequency = (values: Iterable<string>): readonly string[] => {
  const counts = new Map<string, number>();
  for (const value of values) if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts]
    .sort(([a, first], [b, second]) => second - first || a.localeCompare(b))
    .slice(0, mostSuggestions)
    .map(([value]) => value);
};
