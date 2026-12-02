// From Heart Apps\Tools\heart-apps\apps.json (sync_heart_apps.py writes this file in every app). Don't edit here:
// change apps.json and run the script, so every app and site shows the same list. Story Heart isn't in apps.json
// yet; until it is, this copy was written by hand from Kural Heart's.

export type HeartApp = { name: string; tagline: string; url: string; icon: number };

/** The other Heart Apps, for the About card, in the same order as the website. */
export const OTHER_HEART_APPS: HeartApp[] = [
  { name: 'Prompt Heart', tagline: 'For the AI prompts that work', url: 'https://heartapps.github.io/prompt-heart/', icon: require('../../assets/prompt-heart.png') as number },
  { name: 'Watch Heart', tagline: 'A diary for films, series and anime', url: 'https://heartapps.github.io/watch-heart/', icon: require('../../assets/watch-heart.png') as number },
  { name: 'Kural Heart', tagline: 'A private journal with Thiruvalluvar', url: 'https://heartapps.github.io/kural-heart/', icon: require('../../assets/kural-heart.png') as number },
];

export const HEART_APPS_HOME = 'https://heartapps.github.io/';
