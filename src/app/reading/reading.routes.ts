import { Route, Routes } from '@angular/router';
import { Blog } from '../blog/blog';
import { Post } from '../blog/models';
import { posts } from '../blog/posts';
import { NotFound } from '../not-found/not-found';
import { Privacy } from '../privacy/privacy';

const toRoute = (post: Post): Route => ({
  path: post.path,
  component: post.component,
  title: post.title,
  data: { description: post.description, post },
});

export const readingRoutes: Routes = [
  {
    path: 'blog',
    component: Blog,
    title: 'blog.title',
    data: {
      description: 'blog.description',
    },
  },
  ...posts.map(toRoute),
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
