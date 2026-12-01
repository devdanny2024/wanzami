export const WANZAMI_AVATARS = [
  { id: 'storyteller', name: 'The Storyteller', src: '/avatars/wanzami/storyteller.png', color: '#173c48' },
  { id: 'original', name: 'The Original', src: '/avatars/wanzami/original.png', color: '#bc4c13' },
  { id: 'visionary', name: 'The Visionary', src: '/avatars/wanzami/visionary.png', color: '#4d3557' },
  { id: 'scene-stealer', name: 'The Scene Stealer', src: '/avatars/wanzami/scene-stealer.png', color: '#98702f' },
  { id: 'legend', name: 'The Legend', src: '/avatars/wanzami/legend.png', color: '#254338' },
  { id: 'dreamer', name: 'The Dreamer', src: '/avatars/wanzami/dreamer.png', color: '#35365e' },
  { id: 'little-explorer', name: 'Little Explorer', src: '/avatars/wanzami/little-explorer.png', color: '#397d7d' },
  { id: 'little-star', name: 'Little Star', src: '/avatars/wanzami/little-star.png', color: '#c98b6c' },
] as const;
export const DEFAULT_WANZAMI_AVATAR = WANZAMI_AVATARS[0].src;
export function avatarName(src: string) { return WANZAMI_AVATARS.find(avatar => avatar.src === src)?.name || 'Your current avatar'; }
