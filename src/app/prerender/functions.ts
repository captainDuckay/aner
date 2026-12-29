import { ActivatedRouteSnapshot } from '@angular/router';

export const findPage = (route: ActivatedRouteSnapshot): ActivatedRouteSnapshot =>
  route.firstChild ? findPage(route.firstChild) : route;
