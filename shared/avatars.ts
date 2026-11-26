export const AVATARS = [
  { id: 'fox', name: 'Zorro', color: '#eeb77c', background: '#f4ddba' },
  { id: 'cat', name: 'Gato', color: '#d4b29b', background: '#ebe0d0' },
  { id: 'dog', name: 'Perrito', color: '#bd986e', background: '#e9d9bf' },
  { id: 'rabbit', name: 'Conejo', color: '#e9e1d5', background: '#e8dedb' },
  { id: 'panda', name: 'Panda', color: '#ece8d9', background: '#dce4d0' },
  { id: 'bear', name: 'Osito', color: '#aa7d58', background: '#e6d5b9' },
  { id: 'deer', name: 'Ciervo', color: '#c69768', background: '#e1e4cd' },
  { id: 'owl', name: 'Búho', color: '#a98b6d', background: '#e4ddc6' },
  { id: 'tiger', name: 'Tigre', color: '#e4a355', background: '#f0dfbd' },
  { id: 'penguin', name: 'Pingüino', color: '#536e77', background: '#d8e6e4' },
] as const;
export type AvatarId = typeof AVATARS[number]['id'];
export function isAvatar(value: unknown): value is AvatarId { return AVATARS.some(a => a.id === value); }
export function avatarFor(value: unknown, index = 0): AvatarId { return isAvatar(value) ? value : AVATARS[index % AVATARS.length].id; }
