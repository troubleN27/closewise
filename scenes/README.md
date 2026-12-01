# Closewise scenes

Staged stills for the public site, built with [Remotion](https://www.remotion.dev): real app captures with a cursor, highlights and floating cards on top.

1. In the app root: `npm run screenshots` — captures the app at 2x into `scenes/public/captures/` (not committed).
2. Here: `npm install`, then `npm run stills` (all scenes) or `npm run stills -- hero` (one scene).
   The stills land in the app's `public/scenes/{locale}-{scene}.jpg`.
3. `npm run dev` opens Remotion Studio to tune a scene.

Scenes: `hero`, `contacts`, `contact`, `tasks`, `team`, `dashboard` (1600×1000) and `won` (1000×1250, sign-in screen). Overlay texts live in `src/texts.ts` (RU/EN).

Remotion is free for individuals and teams of up to 3; larger companies need a [license](https://www.remotion.dev/docs/license).
