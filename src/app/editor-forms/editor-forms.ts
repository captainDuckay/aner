import { Component, inject } from '@angular/core';
import { Editor } from '../editor/editor';
import { EventForm } from '../event-form/event-form';
import { MergeForm } from '../merge-form/merge-form';
import { NameForm } from '../name-form/name-form';
import { NoteForm } from '../note-form/note-form';
import { PersonForm } from '../person-form/person-form';
import { RelativeForm } from '../relative-form/relative-form';
import { SearchForm } from '../search-form/search-form';
import { SourceForm } from '../source-form/source-form';
import { TitleForm } from '../title-form/title-form';

@Component({
  selector: 'app-editor-forms',
  imports: [
    EventForm,
    MergeForm,
    NameForm,
    NoteForm,
    PersonForm,
    RelativeForm,
    SearchForm,
    SourceForm,
    TitleForm,
  ],
  templateUrl: './editor-forms.html',
})
export class EditorForms {
  protected readonly editor = inject(Editor);
}
