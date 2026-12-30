import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NoticeBar } from '../notice-bar/notice-bar';
import { Settings } from '../settings/settings';

@Component({
  selector: 'app-root',
  imports: [NoticeBar, RouterOutlet, Settings],
  templateUrl: './viewer.html',
  styleUrl: '../app.scss',
})
export class Viewer {}
