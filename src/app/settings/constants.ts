import { SettingOption } from './models';

export const appearances: readonly SettingOption[] = [
  { value: '', name: 'settings.sameAsDevice' },
  { value: 'light', name: 'settings.light' },
  { value: 'dark', name: 'settings.dark' },
];
