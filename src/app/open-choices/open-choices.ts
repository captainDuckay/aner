import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OpenFile } from '../open-file/open-file';

@Component({
  selector: 'app-open-choices',
  imports: [OpenFile, RouterLink],
  templateUrl: './open-choices.html',
  styleUrl: './open-choices.scss',
})
export class OpenChoices {}
