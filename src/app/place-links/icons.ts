import type { Type } from '@angular/core';
import { MsrArticleIconComponent } from '@captains-chest/material-symbols-rounded-icons/article';
import { MsrMapIconComponent } from '@captains-chest/material-symbols-rounded-icons/map';
import { MsrMenuBookIconComponent } from '@captains-chest/material-symbols-rounded-icons/menu-book';
import { MsrNewspaperIconComponent } from '@captains-chest/material-symbols-rounded-icons/newspaper';
import { MsrPhotoLibraryIconComponent } from '@captains-chest/material-symbols-rounded-icons/photo-library';
import { MsrRecordVoiceOverIconComponent } from '@captains-chest/material-symbols-rounded-icons/record-voice-over';
import { LinkKind } from './types';

export const linkIcons: Readonly<Record<LinkKind, Type<unknown>>> = {
  book: MsrMenuBookIconComponent,
  newspapers: MsrNewspaperIconComponent,
  pictures: MsrPhotoLibraryIconComponent,
  map: MsrMapIconComponent,
  stories: MsrRecordVoiceOverIconComponent,
  article: MsrArticleIconComponent,
};
