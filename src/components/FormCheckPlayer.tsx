// Base fallback for TypeScript resolution; Metro uses FormCheckPlayer.web.tsx on web
// and FormCheckPlayer.native.tsx on iOS/Android.
export { FormCheckPlayer } from './FormCheckPlayer.native';
export type { FormCheckPlayerProps } from './FormCheckPlayer.types';
