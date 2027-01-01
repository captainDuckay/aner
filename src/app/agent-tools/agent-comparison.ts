import { Injectable, inject } from '@angular/core';
import { AgentProblem } from '../agent-answers/agent-problem';
import { comparisonParts } from '../agent-comparison/constants';
import {
  describeComparison,
  findDifferences,
  findNewPeople,
  findTakeable,
  listDifferences,
  listNewDetails,
} from '../agent-comparison/functions';
import { OpenComparison } from '../agent-comparison/models';
import { AgentLog } from '../agent-log/agent-log';
import { translate } from '../language/functions';
import { TreeArchive } from '../tree-archive/tree-archive';
import { TreeComparison } from '../tree-comparison/tree-comparison';
import { EditTree } from '../tree-editing/types';
import { TreeRoute } from '../tree-route/tree-route';
import { TreeStore } from '../tree-store/tree-store';
import { AgentTree } from './agent-tree';
import { offset, reads, writes } from './constants';
import { describe } from './functions';
import { TakenFacts } from './models';
import { Tool } from './types';

const listOfIds = (description: string) =>
  ({ type: 'array', items: { type: 'string' }, description }) as const;

@Injectable({ providedIn: 'root' })
export class AgentComparison {
  readonly #archive = inject(TreeArchive);
  readonly #current = inject(AgentTree);
  readonly #log = inject(AgentLog);
  readonly #route = inject(TreeRoute);
  readonly #service = inject(TreeComparison);
  readonly #store = inject(TreeStore);

  readonly tools: readonly Tool[] = [
    describe({
      name: 'compareTrees',
      title: 'Compare with another tree',
      description:
        'Compares the open tree with another one from listTrees, and counts what each of them knows that the other does not. Nothing is changed. To compare with a file, use askForFiles first, and then this without a treeId.',
      annotations: writes,
      inputSchema: {
        type: 'object',
        properties: {
          treeId: { type: 'string', description: 'Leave it out to read the comparison on screen.' },
        },
      },
      execute: ({ treeId }) => this.#compare(treeId),
    }),
    describe({
      name: 'listDifferences',
      title: 'List what the other tree says',
      description:
        'Lists one part of the comparison: new people in branches with the closest relatives first, new details about people in both, where the two disagree, or the people who are only in the open tree. What the other tree says is no better than its sources.',
      annotations: reads,
      inputSchema: {
        type: 'object',
        properties: { part: { type: 'string', enum: comparisonParts }, offset },
        required: ['part'],
      },
      execute: ({ part, offset: from = 0 }) => listDifferences(this.#read(), part, from),
    }),
    describe({
      name: 'takeFromOtherTree',
      title: 'Take something from the other tree',
      description:
        'Brings people or details from the compared tree into the open one, with their sources and photos. Take whole branches, only some of the closest people, single differences, or everything new. Where the two disagree, taking the difference replaces what is here. Take people or details, not both at once.',
      annotations: writes,
      inputSchema: {
        type: 'object',
        properties: {
          branchIds: listOfIds('Whole branches from listDifferences.'),
          newPersonIds: listOfIds('Single people under "closest" in a branch.'),
          differenceIds: listOfIds('New details, or disagreements where the other is right.'),
          everything: {
            type: 'string',
            enum: ['newPeople', 'newDetails'],
            description: 'All new people or all new details. Only when you were asked to.',
          },
        },
      },
      execute: (facts) => this.#take(facts),
    }),
    describe({
      name: 'keepMine',
      title: 'Keep what this tree says',
      description:
        'Puts aside differences where the open tree is right, so they are not listed again in this comparison. The tree is not changed.',
      annotations: writes,
      inputSchema: {
        type: 'object',
        properties: { differenceIds: listOfIds('From listDifferences.') },
        required: ['differenceIds'],
      },
      execute: ({ differenceIds }) => {
        findDifferences(this.#read(), differenceIds).forEach((difference) =>
          this.#service.settle(difference),
        );
        return describeComparison(this.#read());
      },
    }),
  ];

  #read(): OpenComparison {
    this.#current.read();
    const [title, comparison] = [this.#service.title(), this.#service.comparison()];
    if (comparison) return { title: title ?? '', comparison, details: this.#service.details() };
    throw new AgentProblem(
      'The open tree is not compared with another one. Use compareTrees with a treeId, or askForFiles.',
    );
  }

  async #compare(treeId: string | undefined) {
    this.#current.read();
    if (treeId) {
      const other = (await this.#archive.list()).find(({ id }) => id === treeId);
      if (treeId === this.#route.treeId()) {
        throw new AgentProblem('That is the tree that is open. Choose another one from listTrees.');
      }
      if (!other) {
        throw new AgentProblem(`There is no tree with the id "${treeId}". Use listTrees.`);
      }
      await this.#current.goTo(this.#store.linkTo('compare').join('/'));
      await this.#service.openStored(other);
      const problem = this.#service.problem();
      if (problem) throw new AgentProblem(`${problem.title}. ${problem.advice}`);
    }
    return describeComparison(this.#read());
  }

  async #take({ branchIds = [], newPersonIds = [], differenceIds = [], everything }: TakenFacts) {
    const open = this.#read();
    this.#current.checkNobodyIsTyping();
    const people =
      everything === 'newPeople'
        ? open.comparison.branches.flatMap((branch) => branch.people.map(({ id }) => id))
        : findNewPeople(open, branchIds, newPersonIds);
    const differences =
      everything === 'newDetails' ? listNewDetails(open) : findTakeable(open, differenceIds);
    if (people.length > 0 === differences.length > 0) {
      throw new AgentProblem(
        people.length > 0
          ? 'Take people first and details afterwards, in two calls.'
          : 'There is nothing to take. Give ids from listDifferences.',
      );
    }
    const edit: EditTree = (description, change) => {
      this.#current.checkNobodyIsTyping();
      this.#log.edit({ description, change });
    };
    const counted =
      people.length > 0
        ? translate('counts.people', { count: people.length })
        : translate('counts.details', { count: differences.length });
    const done = translate('agentLog.took', { what: counted, tree: open.title });
    const isTaken =
      people.length > 0
        ? await this.#service.takePeople(done, people, edit)
        : await this.#service.take(done, differences, edit);
    if (!isTaken) {
      throw new AgentProblem(
        'Nothing was taken. This browser has no room for the photos, or the tree was changed at the same time. Use listDifferences again.',
      );
    }
    return { done, left: describeComparison(this.#read()) };
  }
}
