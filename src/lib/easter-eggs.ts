export type SeasonalEgg = { key: string; message: string };

export function seasonalEgg(now: Date): SeasonalEgg | null {
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const day = now.getDate();
  const date = `${year}-${month}-${day}`;
  if (month === 2 && day === 14)
    return {
      key: date,
      message:
        "Roses are red, wheelie bins are green. You’re the best bin lover we’ve ever seen. Happy Valentine’s Day!",
    };
  if (month === 4 && day === 1)
    return {
      key: date,
      message:
        "April Fools! We considered launching OnlyBrooms, but decided to sweep that idea under the rug.",
    };
  if (month === 12 && day === 25)
    return { key: date, message: "Merry Binmas! Hope you’ve bin good this year." };
  if (now.getHours() < 4)
    return { key: date, message: "Up late looking at dirty bins? We won’t judge." };
  return null;
}
