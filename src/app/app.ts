import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AgentSetting } from './agent-setting/agent-setting';
import { Translate } from './language/translate';
import { NoticeBar } from './notice-bar/notice-bar';
import { Settings } from './settings/settings';

@Component({
  selector: 'app-root',
  imports: [AgentSetting, NoticeBar, RouterOutlet, Settings, Translate],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {}
