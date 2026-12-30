import { notAllowed } from '../agents/constants';
import { SettingOption } from '../settings/models';

export const agentChoices: readonly SettingOption[] = [
  { value: '', name: 'settings.allowed' },
  { value: notAllowed, name: 'settings.off' },
];
