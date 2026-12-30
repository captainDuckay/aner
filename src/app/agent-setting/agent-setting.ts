import { Component, inject } from '@angular/core';
import { Agents } from '../agents/agents';
import { Translate } from '../language/translate';
import { agentChoices } from './constants';

@Component({
  selector: 'fieldset[app-agent-setting]',
  imports: [Translate],
  templateUrl: './agent-setting.html',
  styleUrl: '../settings/fieldset.scss',
  host: { 'aria-describedby': 'agents-help' },
})
export class AgentSetting {
  protected readonly agents = inject(Agents);
  protected readonly choices = agentChoices;
}
