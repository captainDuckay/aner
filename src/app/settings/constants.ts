import { notAllowed } from '../agents/constants';
import { SettingOption } from './models';

export const appearances: readonly SettingOption[] = [
  { value: '', name: 'settings.sameAsDevice' },
  { value: 'light', name: 'settings.light' },
  { value: 'dark', name: 'settings.dark' },
];

export const agentChoices: readonly SettingOption[] = [
  { value: '', name: 'settings.allowed' },
  { value: notAllowed, name: 'settings.off' },
];
