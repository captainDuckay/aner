import {
  EnvironmentInjector,
  Injectable,
  createEnvironmentInjector,
  inject,
  signal,
} from '@angular/core';
import { agentsKey, notAllowed } from './constants';

interface WaitingContext {
  readonly waitForToolsUntil?: (ready: Promise<void>) => unknown;
}

// Tools for AI agents, see https://developer.chrome.com/docs/ai/webmcp. Nothing is fetched for them
// in a browser without agents.
@Injectable({ providedIn: 'root' })
export class Agents {
  readonly #injector = inject(EnvironmentInjector);
  readonly #isAllowed = signal(false);
  readonly isAllowed = this.#isAllowed.asReadonly();
  #tools: EnvironmentInjector | undefined;

  start(): void {
    const context = document.modelContext as WaitingContext | undefined;
    if (!context || this.#readChoice() === notAllowed) return;
    const ready = this.#allow();
    context.waitForToolsUntil?.(ready);
  }

  choose(choice: string): void {
    try {
      localStorage.setItem(agentsKey, choice);
    } catch {
      // The choice then lasts for as long as the page is open.
    }
    if (choice !== notAllowed) return this.start();
    this.#isAllowed.set(false);
    this.#tools?.destroy();
    this.#tools = undefined;
  }

  async #allow(): Promise<void> {
    if (this.#isAllowed()) return;
    this.#isAllowed.set(true);
    const { provideAgentTools } = await import('../agent-tools/agent-tools');
    if (this.#isAllowed()) {
      this.#tools = createEnvironmentInjector([provideAgentTools()], this.#injector);
    }
  }

  #readChoice(): string | null {
    try {
      return localStorage.getItem(agentsKey);
    } catch {
      return null;
    }
  }
}
