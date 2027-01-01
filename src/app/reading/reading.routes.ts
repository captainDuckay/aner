import { Route, Routes } from '@angular/router';
import { allTags, guidePath, tagDetails } from '../guide/constants';
import { articles, pathOfTag } from '../guide/functions';
import { Guide } from '../guide/guide';
import { Article } from '../guide/models';
import { Tag } from '../guide/types';
import { GuideTag } from '../guide-tag/guide-tag';
import { NotFound } from '../not-found/not-found';
import { Privacy } from '../privacy/privacy';

const toArticleRoute = (article: Article): Route => ({
  path: article.path,
  loadComponent: article.load,
  title: article.title,
  data: { description: article.description, article, isInGuide: true },
});

const toTagRoute = (tag: Tag): Route => ({
  path: pathOfTag(tag),
  component: GuideTag,
  title: tagDetails[tag].title,
  data: { description: tagDetails[tag].holds, tag, isInGuide: true },
});

export const readingRoutes: Routes = [
  {
    path: guidePath,
    component: Guide,
    title: 'guide.title',
    data: { description: 'guide.description', isInGuide: true },
  },
  ...allTags.map(toTagRoute),
  ...articles.map(toArticleRoute),
  {
    path: 'privacy',
    component: Privacy,
    title: 'privacy.title',
    data: {
      description: 'reading.whatAnerKeeps',
    },
  },
  {
    path: '404',
    component: NotFound,
    title: 'common.thisPageDoesNotExist',
    data: { isUnlisted: true },
  },
];
