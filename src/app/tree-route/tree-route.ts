import { Injectable, computed, inject, linkedSignal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRouteSnapshot, NavigationEnd, Params, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { defaultView, viewsWithCentre } from './constants';

interface RouteState {
  readonly view: string;
  readonly params: Params;
  readonly query: Params;
}

const nowhere: RouteState = { view: '', params: {}, query: {} };

const findViewName = (snapshot: ActivatedRouteSnapshot): string =>
  snapshot.firstChild ? findViewName(snapshot.firstChild) : (snapshot.url[0]?.path ?? '');

const collectParams = (snapshot: ActivatedRouteSnapshot): Params => ({
  ...snapshot.params,
  ...(snapshot.firstChild ? collectParams(snapshot.firstChild) : {}),
});

@Injectable({ providedIn: 'root' })
export class TreeRoute {
  readonly #router = inject(Router);
  readonly #state = toSignal(
    this.#router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map((): RouteState => {
        const { root } = this.#router.routerState.snapshot;
        return { view: findViewName(root), params: collectParams(root), query: root.queryParams };
      }),
    ),
    { initialValue: nowhere },
  );

  readonly view = computed(() => this.#state().view);
  readonly treeId = computed<string | undefined>(() => this.#state().params['tree']);
  readonly personId = computed<string | undefined>(() => this.#state().params['id']);
  readonly selectedId = computed<string | undefined>(() => this.#state().query['person']);

  readonly lastChartView = linkedSignal<string, string>({
    source: this.view,
    computation: (view, previous) =>
      viewsWithCentre.includes(view) ? view : (previous?.value ?? defaultView),
  });
}
