import { Type } from '@angular/core';
import { MsrBadgeIconComponent } from '@captains-chest/material-symbols-rounded-icons/badge';
import { MsrCandleIconComponent } from '@captains-chest/material-symbols-rounded-icons/candle';
import { MsrChairIconComponent } from '@captains-chest/material-symbols-rounded-icons/chair';
import { MsrChildCareIconComponent } from '@captains-chest/material-symbols-rounded-icons/child-care';
import { MsrChurchIconComponent } from '@captains-chest/material-symbols-rounded-icons/church';
import { MsrContractIconComponent } from '@captains-chest/material-symbols-rounded-icons/contract';
import { MsrCottageIconComponent } from '@captains-chest/material-symbols-rounded-icons/cottage';
import { MsrDeceasedIconComponent } from '@captains-chest/material-symbols-rounded-icons/deceased';
import { MsrFamilyRestroomIconComponent } from '@captains-chest/material-symbols-rounded-icons/family-restroom';
import { MsrFavoriteIconComponent } from '@captains-chest/material-symbols-rounded-icons/favorite';
import { MsrFlagIconComponent } from '@captains-chest/material-symbols-rounded-icons/flag';
import { MsrFoldedHandsIconComponent } from '@captains-chest/material-symbols-rounded-icons/folded-hands';
import { MsrHeartBrokenIconComponent } from '@captains-chest/material-symbols-rounded-icons/heart-broken';
import { MsrHomeIconComponent } from '@captains-chest/material-symbols-rounded-icons/home';
import { MsrListAltIconComponent } from '@captains-chest/material-symbols-rounded-icons/list-alt';
import { MsrLuggageIconComponent } from '@captains-chest/material-symbols-rounded-icons/luggage';
import { MsrMilitaryTechIconComponent } from '@captains-chest/material-symbols-rounded-icons/military-tech';
import { MsrPersonIconComponent } from '@captains-chest/material-symbols-rounded-icons/person';
import { MsrSchoolIconComponent } from '@captains-chest/material-symbols-rounded-icons/school';
import { MsrSynagogueIconComponent } from '@captains-chest/material-symbols-rounded-icons/synagogue';
import { MsrWaterDropIconComponent } from '@captains-chest/material-symbols-rounded-icons/water-drop';
import { MsrWorkIconComponent } from '@captains-chest/material-symbols-rounded-icons/work';

export const eventIcons: Readonly<Record<string, Type<unknown>>> = {
  ANUL: MsrHeartBrokenIconComponent,
  BAPM: MsrWaterDropIconComponent,
  BARM: MsrSynagogueIconComponent,
  BASM: MsrSynagogueIconComponent,
  BIRT: MsrChildCareIconComponent,
  BLES: MsrFoldedHandsIconComponent,
  BURI: MsrCandleIconComponent,
  CENS: MsrListAltIconComponent,
  CHR: MsrWaterDropIconComponent,
  CHRA: MsrWaterDropIconComponent,
  CONF: MsrChurchIconComponent,
  CREM: MsrCandleIconComponent,
  DEAT: MsrDeceasedIconComponent,
  DIV: MsrHeartBrokenIconComponent,
  DIVF: MsrHeartBrokenIconComponent,
  DSCR: MsrPersonIconComponent,
  EDUC: MsrSchoolIconComponent,
  EMIG: MsrLuggageIconComponent,
  ENGA: MsrFavoriteIconComponent,
  FCOM: MsrChurchIconComponent,
  GRAD: MsrSchoolIconComponent,
  IMMI: MsrLuggageIconComponent,
  MARB: MsrFavoriteIconComponent,
  MARC: MsrContractIconComponent,
  MARL: MsrContractIconComponent,
  MARR: MsrFavoriteIconComponent,
  MARS: MsrContractIconComponent,
  NATI: MsrFlagIconComponent,
  NATU: MsrFlagIconComponent,
  NCHI: MsrFamilyRestroomIconComponent,
  OCCU: MsrWorkIconComponent,
  ORDN: MsrFoldedHandsIconComponent,
  PROB: MsrContractIconComponent,
  PROP: MsrCottageIconComponent,
  RELI: MsrFoldedHandsIconComponent,
  RESI: MsrHomeIconComponent,
  RETI: MsrChairIconComponent,
  TITL: MsrBadgeIconComponent,
  WILL: MsrContractIconComponent,
  _MILT: MsrMilitaryTechIconComponent,
  _SEPR: MsrHeartBrokenIconComponent,
};
