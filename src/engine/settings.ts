export type Quality = 'low' | 'medium' | 'ultra';
export type Light = 'morning' | 'day' | 'golden';
export interface Settings {
  quality: Quality;
  light: Light;
  sound: boolean;
  seasonal: boolean;
  music: boolean;
  locale: 'en' | 'ro';
}
export const initialSettings: Settings = {
  quality: 'low',
  light: 'day',
  sound: false,
  seasonal: true,
  music: true,
  locale: 'en',
};
export const qualityNames = { low: 'Low', medium: 'Medium', ultra: 'Ultra' };
export const lightNames = { morning: 'Early morning', day: 'Clear daylight', golden: 'Golden hour' };
export function readSettings(): Settings {
  try {
    const data = JSON.parse(localStorage.getItem('forgotten-valley.settings.v1') || '{}');
    return {
      quality: Object.hasOwn(qualityNames, data.quality) ? data.quality : initialSettings.quality,
      light: Object.hasOwn(lightNames, data.light) ? data.light : initialSettings.light,
      sound: data.sound === true,
      seasonal: data.seasonal !== false,
      music: data.music !== false,
      locale: data.locale === 'ro' ? 'ro' : 'en',
    };
  } catch {
    return { ...initialSettings };
  }
}
export function saveSettings(settings: Settings) {
  try {
    localStorage.setItem('forgotten-valley.settings.v1', JSON.stringify(settings));
  } catch {
    /* Private sessions can still play. */
  }
}
