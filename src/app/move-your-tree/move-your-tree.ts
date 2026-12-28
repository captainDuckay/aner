import { Component } from '@angular/core';
import { exportGuides } from '../export-guide/constants';
import { Reading } from '../reading/reading';

@Component({
  selector: 'app-move-your-tree',
  imports: [Reading],
  templateUrl: './move-your-tree.html',
  styleUrl: './move-your-tree.scss',
})
export class MoveYourTree {
  protected readonly guides = exportGuides;
}
