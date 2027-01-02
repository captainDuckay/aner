import {
  EnvironmentProviders,
  Injectable,
  Injector,
  declareExperimentalWebMcpTool,
  inject,
  provideEnvironmentInitializer,
} from '@angular/core';
import { AgentProblem } from '../agent-answers/agent-problem';
import {
  describePerson,
  describeTree,
  explainRelation,
  findPerson,
  findPhoto,
  listLine,
  listNextSteps,
  readInFull,
  searchPeople,
  searchSources,
  tellTimeAndPlace,
} from '../agent-answers/functions';
import {
  planConnection,
  planDisconnection,
  planEntryRemoval,
  planEvent,
  planHiddenStep,
  planMerge,
  planName,
  planNewPerson,
  planNote,
  planParentJudgement,
  planParentKind,
  planPersonFacts,
  planRemoval,
  planRepeatedSources,
  planSearch,
  planShownSteps,
  planSource,
  planStartPerson,
  planUnusedSources,
} from '../agent-changes/functions';
import { AgentLog } from '../agent-log/agent-log';
import { Agents } from '../agents/agents';
import { notAllowed } from '../agents/constants';
import { Backups } from '../backup/backups';
import { translate } from '../language/functions';
import { parentKinds } from '../family-tree/constants';
import { LifeChapters } from '../life-chapters/life-chapters';
import { Notices } from '../notices/notices';
import { Photos } from '../photos/photos';
import { findSchemaProblems } from '../schema/functions';
import { TreeArchive } from '../tree-archive/tree-archive';
import { TreeDocument } from '../tree-document/tree-document';
import { createTree } from '../tree-editing/functions';
import { TreeExport } from '../tree-export/tree-export';
import { describeTree as describeNewTree } from '../tree-import/functions';
import { isExampleName } from '../tree-import/open-example';
import { TreeImport } from '../tree-import/tree-import';
import { ExampleName } from '../tree-import/types';
import { TreeRoute } from '../tree-route/tree-route';
import { TreeStore } from '../tree-store/tree-store';
import { EventTexts } from '../world-events/event-texts';
import {
  connectionFacts,
  eventFacts,
  exportFormats,
  offset,
  personFacts,
  personId,
  reads,
  relation,
  writes,
} from './constants';
import { AgentTree } from './agent-tree';
import { AgentComparison } from './agent-comparison';
import { AgentFiles } from './agent-files';
import { describe } from './functions';
import { Tool } from './types';

const readExampleName = (treeId: string): ExampleName | undefined => {
  const [, name = 'linden'] = /^example(?:\/(\w+))?$/.exec(treeId) ?? [];
  return treeId.startsWith('example') && isExampleName(name) ? name : undefined;
};

const introductionDurationMs = 15_000;

@Injectable({ providedIn: 'root' })
export class AgentTools {
  readonly #agents = inject(Agents);
  readonly #archive = inject(TreeArchive);
  readonly #current = inject(AgentTree);
  readonly #document = inject(TreeDocument);
  readonly #import = inject(TreeImport);
  readonly #injector = inject(Injector);
  readonly #log = inject(AgentLog);
  readonly #notices = inject(Notices);
  readonly #photos = inject(Photos);
  readonly #route = inject(TreeRoute);
  readonly #store = inject(TreeStore);
  #isIntroduced = false;

  readonly all: readonly Tool[] = [
    ...this.#listTreeTools(),
    ...this.#listReadingTools(),
    ...this.#listChangingTools(),
    ...this.#listTidyingTools(),
    ...inject(AgentFiles).tools,
    ...inject(AgentComparison).tools,
  ].map((tool) => this.#makeSafe(tool));

  #listTreeTools(): readonly Tool[] {
    return [
      describe({
        name: 'listTrees',
        title: 'List the trees',
        description:
          'Lists the family trees that are kept in this browser, newest first, with their ids.',
        annotations: reads,
        inputSchema: { type: 'object', properties: {} },
        execute: async () => ({
          openTreeId: this.#document.entry()?.id,
          trees: (await this.#archive.list()).map(({ id, title, peopleCount }) => ({
            treeId: id,
            title,
            people: peopleCount,
          })),
        }),
      }),
      describe({
        name: 'openTree',
        title: 'Open a tree',
        description:
          'Opens one of the trees from listTrees on the screen, and describes it. The other tools work on the tree that is open. To open a GEDCOM file, use askForFiles.',
        annotations: writes,
        inputSchema: {
          type: 'object',
          properties: {
            treeId: {
              type: 'string',
              description:
                'The id from listTrees, or an example to try: "example" for an ordinary family, "example/ravnsmark" for 30,000 people whose cousins married, "example/skywalker" for Star Wars.',
            },
          },
          required: ['treeId'],
        },
        execute: async ({ treeId }) => {
          const example = readExampleName(treeId);
          const address = example ? await this.#import.openExample(example) : `/tree/${treeId}`;
          const [, , id] = address.split('/');
          if (!(await this.#archive.list()).some((tree) => tree.id === id)) {
            throw new AgentProblem(`There is no tree with the id "${treeId}". Use listTrees.`);
          }
          await this.#current.goTo(address);
          await this.#current.whenOpen(id);
          return this.#describeTree();
        },
      }),
      describe({
        name: 'startTree',
        title: 'Start a new tree',
        description:
          'Starts a new family tree with one person, usually the person you are helping, and opens it. Add the family afterwards with addPerson. Trees that are already there are not touched.',
        annotations: writes,
        inputSchema: { type: 'object', properties: personFacts, required: ['givenName'] },
        execute: async (facts) => {
          const records = createTree(facts, new Date());
          const family = facts.surname?.trim() || facts.givenName.trim();
          await this.#current.goTo('/');
          await this.#import.start(
            translate('startTree.theFamily', { family }),
            describeNewTree(records),
          );
          await this.#current.whenOpen(this.#route.treeId() ?? '');
          return this.#describeTree();
        },
      }),
      describe({
        name: 'getTree',
        title: 'Read about the open tree',
        description:
          'Describes the open tree: how many people it has, who it starts from, how far each generation is known, and whom the person is looking at. Begin here. People with isLiving are probably alive: do not look them up or pass on their details unless you were asked to.',
        annotations: reads,
        inputSchema: { type: 'object', properties: {} },
        execute: () => this.#describeTree(),
      }),
      describe({
        name: 'updateTree',
        title: 'Name the tree, or choose who it starts from',
        description:
          'Changes the name of the open tree, or the person its charts, relations and next steps start from. What you leave out stays as it is.',
        annotations: writes,
        inputSchema: {
          type: 'object',
          properties: { title: { type: 'string' }, startPersonId: personId },
        },
        execute: ({ title, startPersonId }) => this.#updateTree(title?.trim(), startPersonId),
      }),
      describe({
        name: 'exportTree',
        title: 'Download the tree as a file',
        description:
          'Downloads the open tree as a GEDCOM file to the computer of the person, with everything that was changed. Photos come along in a .zip or .gdz. The tree here stays as it is. The browser may ask the person to allow more than one download.',
        annotations: writes,
        inputSchema: {
          type: 'object',
          properties: {
            format: {
              type: 'string',
              enum: exportFormats,
              description:
                '"whole" if left out. "gedcom7" is for newer programs, "withoutPrivatePeople" to share, and "backup" keeps everything for Aner (packing photos smaller in the backup while keeping originals here).',
            },
          },
        },
        execute: ({ format = 'whole' }) => this.#exportTree(format),
      }),
      describe({
        name: 'showPerson',
        title: 'Show a person on the screen',
        description:
          'Shows a person to the human in one of the views: the page about their life, the time and the places they lived in, a chart around them, a timeline or a map. With a fileId it opens that photo in large, so you can look at it too if you can see the screen.',
        annotations: writes,
        inputSchema: {
          type: 'object',
          properties: {
            personId,
            view: {
              type: 'string',
              enum: [
                'person',
                'times',
                'ancestors',
                'descendants',
                'hourglass',
                'fan',
                'timeline',
                'places',
                'book',
              ],
            },
            fileId: { type: 'string', description: 'A photo under "files" in getPerson.' },
          },
          required: ['personId'],
        },
        execute: async ({ personId: id, view = 'person', fileId }) => {
          const person = findPerson(this.#current.read(), id);
          const photo = fileId ? findPhoto(this.#current.read(), person, fileId) : undefined;
          await this.#current.goTo(this.#store.linkTo(photo ? 'person' : view, person).join('/'));
          this.#photos.openKey.set(photo?.key);
          return { shown: person.name, view: photo ? 'person' : view };
        },
      }),
    ];
  }

  #listReadingTools(): readonly Tool[] {
    return [
      describe({
        name: 'findPeople',
        title: 'Find people',
        description:
          'Finds people in the open tree by any part of their name, or by a year of birth or death. All words must match. Without a query it lists everyone.',
        annotations: reads,
        inputSchema: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'Such as "anna linden" or "1892".' },
            offset,
          },
        },
        execute: ({ query = '', offset: from = 0 }) =>
          searchPeople(this.#current.read(), query, from),
      }),
      describe({
        name: 'getPerson',
        title: 'Read about a person',
        description:
          'Reads everything the open tree says about one person: names, parents, siblings, partners, children, godparents and others around them, events with sources, notes, photos and documents, and which records have been searched for them. The ids are for correcting and removing.',
        annotations: reads,
        inputSchema: { type: 'object', properties: { personId }, required: ['personId'] },
        execute: ({ personId: id }) => {
          const open = this.#current.read();
          return describePerson(open, findPerson(open, id));
        },
      }),
      describe({
        name: 'readInFull',
        title: 'Read a long text',
        description:
          'Reads all of an event, a note or a search that getPerson has cut short with "…". Use the id you get here when you correct it, so nothing is lost.',
        annotations: reads,
        inputSchema: {
          type: 'object',
          properties: {
            personId,
            entryId: {
              type: 'string',
              description: 'The eventId, noteId or searchId from getPerson.',
            },
          },
          required: ['personId', 'entryId'],
        },
        execute: ({ personId: id, entryId }) => {
          const open = this.#current.read();
          return readInFull(open, findPerson(open, id), entryId);
        },
      }),
      describe({
        name: 'getLine',
        title: 'List ancestors or descendants',
        description:
          'Lists the ancestors or the descendants of a person, generation by generation.',
        annotations: reads,
        inputSchema: {
          type: 'object',
          properties: {
            personId,
            direction: { type: 'string', enum: ['ancestors', 'descendants'] },
            generations: { type: 'integer', description: 'How many generations. 4 if left out.' },
            offset,
          },
          required: ['personId', 'direction'],
        },
        execute: ({ personId: id, direction, generations = 4, offset: from = 0 }) => {
          const open = this.#current.read();
          return listLine(open, findPerson(open, id), direction, generations, from);
        },
      }),
      describe({
        name: 'explainRelation',
        title: 'Explain how two people are related',
        description:
          'Tells what one person is to another, such as a second cousin, and through whom they are related.',
        annotations: reads,
        inputSchema: {
          type: 'object',
          properties: { personId, otherPersonId: personId },
          required: ['personId', 'otherPersonId'],
        },
        execute: ({ personId: id, otherPersonId }) => {
          const open = this.#current.read();
          return explainRelation(open, findPerson(open, id), findPerson(open, otherPersonId));
        },
      }),
      describe({
        name: 'getTimeAndPlace',
        title: 'Read about the time and the places of a life',
        description:
          'Tells what it was like where a person lived, place by place: how many lived there and what from, the railway, what happened in the country in those years, and links to old maps, newspapers and pictures of the place. Use it to tell a story about a life, and say what is known about the place and not about the person. The figures are read by a machine, so check them on the page linked to.',
        annotations: reads,
        inputSchema: { type: 'object', properties: { personId }, required: ['personId'] },
        execute: ({ personId: id }) => this.#tellTimeAndPlace(id),
      }),
      describe({
        name: 'getNextSteps',
        title: 'List what to find out next',
        description:
          'Lists what is wrong, missing or without a source among the ancestors of the start person, the most important first, with free archives where the answer may be. Read the searches of the person with getPerson before you look, and write down yours with saveSearch.',
        annotations: reads,
        inputSchema: { type: 'object', properties: { offset } },
        execute: ({ offset: from = 0 }) => listNextSteps(this.#current.read(), from),
      }),
      describe({
        name: 'findSources',
        title: 'Find sources',
        description:
          'Finds the sources used in the open tree by title, author or publisher, and whom they tell about. Without a query it lists them all. Use the same title when you add a fact from a source that is already there.',
        annotations: reads,
        inputSchema: { type: 'object', properties: { query: { type: 'string' }, offset } },
        execute: ({ query = '', offset: from = 0 }) =>
          searchSources(this.#current.read(), query, from),
      }),
    ];
  }

  #listChangingTools(): readonly Tool[] {
    return [
      describe({
        name: 'addPerson',
        title: 'Add a person',
        description:
          'Adds a new person to the open tree as a relative of somebody who is already there. Look with findPeople first, so nobody is added twice. Only write what you have been told or have read in a record.',
        annotations: writes,
        inputSchema: {
          type: 'object',
          properties: { personId, relation, ...personFacts, ...connectionFacts },
          required: ['personId', 'relation'],
        },
        execute: ({ personId: id, relation: name, otherParentId, isParentOfChildren, ...facts }) =>
          this.#current.change(
            planNewPerson(
              this.#current.read(),
              { personId: id, relation: name, otherParentId, isParentOfChildren },
              facts,
            ),
          ),
      }),
      describe({
        name: 'connectPeople',
        title: 'Connect two people',
        description:
          'Connects two people who are both already in the open tree, for example as partners or as parent and child.',
        annotations: writes,
        inputSchema: {
          type: 'object',
          properties: { personId, relation, otherPersonId: personId, ...connectionFacts },
          required: ['personId', 'relation', 'otherPersonId'],
        },
        execute: ({ personId: id, relation: name, otherPersonId, ...rest }) =>
          this.#current.change(
            planConnection(
              this.#current.read(),
              { personId: id, relation: name, ...rest },
              otherPersonId,
            ),
          ),
      }),
      describe({
        name: 'disconnectPeople',
        title: 'Disconnect two people',
        description:
          'Takes apart two people who were connected wrongly. Both stay in the tree. It is the other person who leaves the family: a child or a sibling then loses both parents, and a parent or a partner leaves all the children. So when a parent is wrong for only one of several children, give the parent as personId and the child as otherPersonId. Only do this when you were asked to, or to correct yourself.',
        annotations: writes,
        inputSchema: {
          type: 'object',
          properties: { personId, otherPersonId: personId },
          required: ['personId', 'otherPersonId'],
        },
        execute: ({ personId: id, otherPersonId }) =>
          this.#current.change(planDisconnection(this.#current.read(), id, otherPersonId)),
      }),
      describe({
        name: 'setParentKind',
        title: 'Say what kind of parent somebody is',
        description:
          'Writes down whether a recorded parent of a person is a parent by birth, by adoption, a foster parent or a step-parent.',
        annotations: writes,
        inputSchema: {
          type: 'object',
          properties: {
            personId,
            parentId: personId,
            kind: { type: 'string', enum: parentKinds },
          },
          required: ['personId', 'parentId', 'kind'],
        },
        execute: ({ personId: id, parentId, kind }) =>
          this.#current.change(planParentKind(this.#current.read(), id, parentId, kind)),
      }),
      describe({
        name: 'judgeParents',
        title: 'Say how certain the parents are',
        description:
          'Writes down whether the recorded parents of a person are the right ones. Use "uncertain" when the records do not settle it, and "no" when a record proves it wrong: they are then kept as not the parents, and left out of the charts. It holds for both parents at once.',
        annotations: writes,
        inputSchema: {
          type: 'object',
          properties: {
            personId,
            answer: { type: 'string', enum: ['yes', 'uncertain', 'no'] },
            reason: {
              type: 'string',
              description: 'What speaks for or against it. Replaces the reason that is there.',
            },
          },
          required: ['personId', 'answer'],
        },
        execute: ({ personId: id, ...judgement }) =>
          this.#current.change(planParentJudgement(this.#current.read(), id, judgement)),
      }),
      describe({
        name: 'updatePerson',
        title: 'Correct a person',
        description:
          'Corrects the name, sex, birth or death of a person in the open tree. What you leave out stays as it is. An empty text removes what is there.',
        annotations: writes,
        inputSchema: {
          type: 'object',
          properties: { personId, ...personFacts },
          required: ['personId'],
        },
        execute: ({ personId: id, ...facts }) =>
          this.#current.change(planPersonFacts(this.#current.read(), id, facts)),
      }),
      describe({
        name: 'saveEvent',
        title: 'Add or correct an event',
        description:
          'Adds an event to a person in the open tree, such as a baptism, a census or a marriage. With an eventId from getPerson it corrects that event, and what you leave out stays as it is. Give the source whenever you know it: facts without one count for little.',
        annotations: writes,
        inputSchema: {
          type: 'object',
          properties: {
            personId,
            eventId: { type: 'string', description: 'Only to correct an event that is there.' },
            ...eventFacts,
          },
          required: ['personId'],
        },
        execute: ({ personId: id, eventId, ...facts }) =>
          this.#current.change(planEvent(this.#current.read(), id, eventId, facts)),
      }),
      describe({
        name: 'saveName',
        title: 'Add or correct another name',
        description:
          'Adds another name a person has had, such as a married name. With a nameId from getPerson it corrects that name, and what you leave out stays as it is. The name they are known by is changed with updatePerson. When a name was changed on a known day, also save an event with the label "Name change".',
        annotations: writes,
        inputSchema: {
          type: 'object',
          properties: {
            personId,
            nameId: { type: 'string', description: 'Only to correct a name that is there.' },
            givenName: { type: 'string' },
            surname: { type: 'string' },
            kind: {
              type: 'string',
              description:
                'One of birth, maiden, married, immigrant, professional or aka, or else in your own words.',
            },
          },
          required: ['personId'],
        },
        execute: ({ personId: id, nameId, ...facts }) =>
          this.#current.change(planName(this.#current.read(), id, nameId, facts)),
      }),
      describe({
        name: 'saveNote',
        title: 'Write or correct a note',
        description:
          'Adds a note to a person in the open tree, for a story or anything else that is not an event. With a noteId from getPerson the text replaces that note.',
        annotations: writes,
        inputSchema: {
          type: 'object',
          properties: {
            personId,
            noteId: { type: 'string', description: 'Only to replace a note that is there.' },
            text: { type: 'string' },
          },
          required: ['personId', 'text'],
        },
        execute: ({ personId: id, noteId, text }) =>
          this.#current.change(planNote(this.#current.read(), id, noteId, text)),
      }),
      describe({
        name: 'saveSearch',
        title: 'Write down or correct a search',
        description:
          'Writes down that a record was searched for a person, also when nothing was found, so nobody has to look there again. With a searchId from getPerson it corrects that search, and what you leave out stays as it is.',
        annotations: writes,
        inputSchema: {
          type: 'object',
          properties: {
            personId,
            searchId: { type: 'string', description: 'Only to correct a search that is there.' },
            place: {
              type: 'string',
              description: 'Which record was searched, such as "Census 1880, Skagen".',
            },
            result: { type: 'string', description: 'What was found. Leave it out if nothing was.' },
            date: { type: 'string', description: 'The day of the search. Today if left out.' },
          },
          required: ['personId'],
        },
        execute: ({ personId: id, searchId, ...search }) =>
          this.#current.change(planSearch(this.#current.read(), id, searchId, search)),
      }),
      describe({
        name: 'removeEntry',
        title: 'Remove something about a person',
        description:
          'Removes an event with its sources, another name, a note, a search, a photo or document, the copy of a source, or the tie to a godparent, witness, friend or neighbour. Only do this when you were asked to.',
        annotations: { ...writes, consequentialHint: true },
        inputSchema: {
          type: 'object',
          properties: {
            personId,
            entryId: {
              type: 'string',
              description: 'The eventId, nameId, noteId, searchId, tieId or fileId from getPerson.',
            },
          },
          required: ['personId', 'entryId'],
        },
        execute: ({ personId: id, entryId }) =>
          this.#current.change(planEntryRemoval(this.#current.read(), id, entryId)),
      }),
      describe({
        name: 'removePerson',
        title: 'Remove a person',
        description:
          'Removes a person from the open tree, with everything that is written about them. Only do this when you were asked to.',
        annotations: { ...writes, consequentialHint: true },
        inputSchema: { type: 'object', properties: { personId }, required: ['personId'] },
        execute: ({ personId: id }) => {
          const plan = planRemoval(this.#current.read(), id);
          const answer = this.#current.change(plan);
          this.#store.leave(id);
          return answer;
        },
      }),
      describe({
        name: 'undoChange',
        title: 'Undo your last change',
        description:
          'Undoes the last change you made to the open tree. It does not undo what the person has done since.',
        annotations: writes,
        inputSchema: { type: 'object', properties: {} },
        execute: () => {
          this.#current.read();
          this.#current.checkNobodyIsTyping();
          const entry = this.#log.undo();
          if (entry) return { undone: entry.description };
          throw new AgentProblem(
            'The last change was not made by you, or there is nothing to undo. The person can undo it with the arrows at the top.',
          );
        },
      }),
      describe({
        name: 'redoChange',
        title: 'Do an undone change again',
        description: 'Brings back the change you made that was undone last.',
        annotations: writes,
        inputSchema: { type: 'object', properties: {} },
        execute: () => {
          this.#current.read();
          this.#current.checkNobodyIsTyping();
          const entry = this.#log.redo();
          if (entry) return { done: entry.description };
          throw new AgentProblem(
            'No change of yours was undone last, so there is nothing to redo.',
          );
        },
      }),
    ];
  }

  #listTidyingTools(): readonly Tool[] {
    return [
      describe({
        name: 'mergePeople',
        title: 'Merge two people who are the same',
        description:
          'Makes one person of two who are the same. The one you keep gets the relatives, events, notes and sources of the other, and where they disagree both are kept. Read both with getPerson first, and only merge when the records show that they are the same.',
        annotations: { ...writes, consequentialHint: true },
        inputSchema: {
          type: 'object',
          properties: { keptPersonId: personId, otherPersonId: personId },
          required: ['keptPersonId', 'otherPersonId'],
        },
        execute: async ({ keptPersonId, otherPersonId }) => {
          const open = this.#current.read();
          const answer = this.#current.change(planMerge(open, keptPersonId, otherPersonId));
          if (this.#route.personId() === otherPersonId) {
            const kept = findPerson(this.#current.read(), keptPersonId);
            await this.#current.goTo(this.#store.linkTo(this.#route.view(), kept).join('/'));
          } else {
            this.#store.leave(otherPersonId);
          }
          return answer;
        },
      }),
      describe({
        name: 'updateSource',
        title: 'Correct a source',
        description:
          'Corrects a source everywhere it is used. What you leave out stays as it is. If it becomes the same as another source, the two are merged. To correct what one event says about its source, use saveEvent.',
        annotations: writes,
        inputSchema: {
          type: 'object',
          properties: {
            sourceId: { type: 'string', description: 'The sourceId from findSources.' },
            title: { type: 'string' },
            author: { type: 'string' },
            publisher: { type: 'string' },
          },
          required: ['sourceId'],
        },
        execute: ({ sourceId, ...facts }) =>
          this.#current.change(planSource(this.#current.read(), sourceId, facts)),
      }),
      describe({
        name: 'tidySources',
        title: 'Tidy the sources',
        description:
          'Merges the sources that are in the open tree more than once, or removes those that no fact uses.',
        annotations: writes,
        inputSchema: {
          type: 'object',
          properties: {
            task: { type: 'string', enum: ['mergeRepeated', 'removeUnused'] },
            sourceId: {
              type: 'string',
              description: 'Only for removeUnused, to remove a single source.',
            },
          },
          required: ['task'],
        },
        execute: ({ task, sourceId }) => {
          const open = this.#current.read();
          return this.#current.change(
            task === 'mergeRepeated' ? planRepeatedSources() : planUnusedSources(open, sourceId),
          );
        },
      }),
      describe({
        name: 'hideNextStep',
        title: 'Hide a next step',
        description:
          'Hides a step from getNextSteps that cannot be solved or is not wrong after all, so it is not suggested again.',
        annotations: writes,
        inputSchema: {
          type: 'object',
          properties: {
            stepId: { type: 'string', description: 'The stepId from getNextSteps.' },
          },
          required: ['stepId'],
        },
        execute: ({ stepId }) => this.#current.change(planHiddenStep(this.#current.read(), stepId)),
      }),
      describe({
        name: 'showHiddenSteps',
        title: 'Bring back the hidden next steps',
        description: 'Brings back every step that was hidden in the open tree.',
        annotations: writes,
        inputSchema: { type: 'object', properties: {} },
        execute: () => {
          this.#current.read();
          return this.#current.change(planShownSteps());
        },
      }),
    ];
  }

  #updateTree(title: string | undefined, startPersonId: string | undefined) {
    const open = this.#current.read();
    if (title === '') throw new AgentProblem('The name of the tree is empty.');
    if (!title && !startPersonId) throw new AgentProblem('Give a title or a startPersonId.');
    if (startPersonId) this.#current.change(planStartPerson(open, startPersonId));
    if (title) this.#current.rename(title);
    return this.#describeTree();
  }

  async #exportTree(format: (typeof exportFormats)[number]) {
    if (format !== 'backupOfAllTrees') this.#current.read();
    const files = this.#injector.get(TreeExport);
    if (format === 'backup' && files.isPacking()) {
      throw new AgentProblem('A backup is already being packed. Wait until it finishes.');
    }
    if (format === 'backupOfAllTrees' && this.#injector.get(Backups).isPacking()) {
      throw new AgentProblem('A backup is already being packed. Wait until it finishes.');
    }
    if (format === 'gedcom7' && files.isVersion7()) {
      throw new AgentProblem('This tree is already GEDCOM 7. Use the format "whole".');
    }
    const download = {
      whole: () => files.download(),
      withoutPhotos: () => files.download(false),
      gedcom7: () => files.downloadAsVersion7(),
      withoutPrivatePeople: () => files.downloadWithoutPrivate(),
      backup: () => files.downloadBackup(),
      backupOfAllTrees: async () => {
        await this.#document.stored();
        return this.#injector.get(Backups).downloadAll();
      },
    };
    const downloaded = await download[format]();
    if (!downloaded) throw new AgentProblem('The file could not be made. There may be no trees.');
    return { downloaded };
  }

  async #tellTimeAndPlace(id: string) {
    const person = findPerson(this.#current.read(), id);
    const lives = this.#injector.get(LifeChapters);
    const texts = this.#injector.get(EventTexts);
    const problem = 'The history of the places could not be fetched. Try again in a moment.';
    const chapters = await this.#current.waitFor(() => lives.of(person), lives.hasFailed, problem);
    const told = await this.#current.waitFor(texts.all, texts.hasFailed, problem);
    return tellTimeAndPlace(person, chapters, told);
  }

  #describeTree() {
    const open = this.#current.read();
    const onScreen = this.#store.selected() ?? this.#store.centre();
    return {
      title: this.#document.entry()?.title,
      ...describeTree(open),
      view: this.#route.view(),
      personOnScreen: onScreen && { id: onScreen.id, name: onScreen.name },
      missingFiles: this.#photos.missing().length,
      hasChangesOnlyInThisBrowser: this.#document.hasUnsavedChanges(),
    };
  }

  // The browser tells the agent nothing about an error but that there was one.
  #makeSafe(tool: Tool): Tool {
    return {
      ...tool,
      execute: async (input, options) => {
        // Browsers hand over what the agent wrote without comparing it to the schema.
        const problems = findSchemaProblems(tool.inputSchema ?? {}, input);
        if (problems.length > 0) return { error: `${problems.join('. ')}.` };
        if (options?.signal?.aborted) return { error: 'The call was cancelled.' };
        this.#introduce();
        try {
          return await tool.execute(input, options);
        } catch (error) {
          if (error instanceof AgentProblem) return { error: error.message };
          console.error(error);
          return { error: 'Something went wrong in Aner. Read the tree again before you go on.' };
        } finally {
          this.#log.noteUse();
        }
      },
    };
  }

  #introduce(): void {
    if (this.#isIntroduced) return;
    this.#isIntroduced = true;
    this.#notices.show(
      translate('agentLog.agentIsReading'),
      translate('agentLog.turnOff'),
      () => this.#agents.choose(notAllowed),
      introductionDurationMs,
    );
  }
}

export const provideAgentTools = (): EnvironmentProviders =>
  provideEnvironmentInitializer(() => {
    for (const tool of inject(AgentTools).all) void declareExperimentalWebMcpTool(tool);
  });
