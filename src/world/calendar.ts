export const secondsPerHour = 16;
export const openingHour = 9.32;
export const daySeconds = secondsPerHour * 24;
export const seasons = ['Spring', 'Summer', 'Autumn', 'Winter'] as const;
export type Season = (typeof seasons)[number];
export type Weather = 'Clear' | 'Rain' | 'Mist' | 'Snow';

export function calendarAt(time: number) {
  const absolute = time / secondsPerHour + openingHour;
  const day = Math.floor(absolute / 24) + 1;
  const hour = absolute % 24;
  const season = seasons[Math.floor((day - 1) / 2) % seasons.length];
  const block = Math.floor(hour / 6);
  const weather: Weather =
    season === 'Winter'
      ? block === 2 && day % 2 === 0
        ? 'Clear'
        : 'Snow'
      : block === 0
        ? 'Mist'
        : (block === 2 && (season === 'Spring' || day % 2 === 0)) ||
            (block === 1 && season === 'Autumn' && day % 2 === 0)
          ? 'Rain'
          : 'Clear';
  return { day, hour, season, weather };
}

export function cropSeconds(time: number) {
  const { season } = calendarAt(time);
  return season === 'Winter' ? 42 : season === 'Summer' ? 20 : season === 'Autumn' ? 29 : 24;
}

export function untilMorning(time: number) {
  const { hour } = calendarAt(time);
  return (hour < 6 ? 6 - hour : 30 - hour) * secondsPerHour;
}
