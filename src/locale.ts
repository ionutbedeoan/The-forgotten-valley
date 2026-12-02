import { romanian } from './romanian';

export type Translate = (text: string) => string;
export const english: Translate = (text) => text;
export function translator(locale: 'en' | 'ro'): Translate {
  if (locale === 'en') return english;
  return (key) => {
    if (romanian[key]) return romanian[key];
    if (key.startsWith('Walking to ')) {
      const place = key.slice('Walking to '.length);
      return romanian['Walking to'] + ' ' + (romanian[place] ?? place);
    }
    for (const prefix of [
      'A landscape asset could not be loaded.',
      'A settler model could not be opened.',
      'Some settlement paths are blocked.',
    ]) {
      if (key.startsWith(prefix + ' ')) return romanian[prefix] + ' ' + key.slice(prefix.length + 1);
    }
    return key;
  };
}
