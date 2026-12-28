import { Component } from '@angular/core';
import { comparison } from './constants';
import { Reading } from '../reading/reading';

@Component({
  selector: 'app-myheritage-alternative',
  imports: [Reading],
  templateUrl: './myheritage-alternative.html',
  styleUrl: './myheritage-alternative.scss',
})
export class MyheritageAlternative {
  protected readonly comparison = comparison;
}
