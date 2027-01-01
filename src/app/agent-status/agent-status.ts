import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MsrRobot2IconComponent } from '@captains-chest/material-symbols-rounded-icons/robot-2';
import { AgentLog } from '../agent-log/agent-log';
import { Agents } from '../agents/agents';
import { notAllowed } from '../agents/constants';
import { Translate } from '../language/translate';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'app-agent-status',
  imports: [MsrRobot2IconComponent, RouterLink, Translate],
  templateUrl: './agent-status.html',
  styleUrl: './agent-status.scss',
})
export class AgentStatus {
  protected readonly log = inject(AgentLog);

  protected readonly agents = inject(Agents);

  readonly #store = inject(TreeStore);

  protected readonly changes = computed(() =>
    this.log
      .entries()
      .map(({ description, personId }) => {
        const person = this.#store.tree()?.people.get(personId ?? '');
        return { description, link: person && this.#store.linkTo('person', person) };
      })
      .reverse(),
  );

  protected turnOff(): void {
    this.agents.choose(notAllowed);
  }
}
