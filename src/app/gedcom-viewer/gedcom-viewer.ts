import { Component } from '@angular/core';
import { Reading } from '../reading/reading';

@Component({
  selector: 'app-gedcom-viewer',
  imports: [Reading],
  templateUrl: './gedcom-viewer.html',
})
export class GedcomViewer {}
