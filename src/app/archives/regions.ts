const listed = (names: string): readonly string[] => names.trim().split(/\s*,\s*/);

// Danish trees often name the parish and the county town, and leave out the country.
export const danishRegions = listed(`
  jylland, sjælland, fyn, bornholm, lolland, falster, københavn, copenhagen, aabenraa, aalborg,
  aarhus, assens, esbjerg, faaborg, fredericia, frederiksborg, frederikshavn, haderslev, helsingør,
  herning, hillerød, hjørring, holbæk, holstebro, horsens, kalundborg, kolding, køge, maribo,
  middelfart, nyborg, næstved, odense, præstø, randers, ribe, ringkøbing, ringsted, roskilde, rønne,
  silkeborg, skanderborg, skive, slagelse, sorø, svendborg, sønderborg, thisted, tønder, varde,
  vejle, viborg, vordingborg`);

export const englishAndWelshCounties = listed(`
  anglesey, bedfordshire, berkshire, breconshire, brecknockshire, buckinghamshire, caernarfonshire,
  caernarvonshire, carnarvonshire, cambridgeshire, cardiganshire, carmarthenshire, cheshire,
  cornwall, cumberland, denbighshire, derbyshire, devon, devonshire, dorset, dorsetshire, durham,
  essex, flintshire, glamorgan, glamorganshire, gloucestershire, hampshire, herefordshire,
  hertfordshire, huntingdonshire, kent, lancashire, leicestershire, lincolnshire, london,
  merionethshire, middlesex, monmouthshire, montgomeryshire, norfolk, northamptonshire,
  northumberland, nottinghamshire, oxfordshire, pembrokeshire, radnorshire, rutland, shropshire,
  somerset, somersetshire, staffordshire, suffolk, surrey, sussex, warwickshire, westmorland,
  wiltshire, worcestershire, yorkshire`);

export const irishCounties = listed(`
  antrim, armagh, carlow, cavan, clare, cork, donegal, dublin, fermanagh, galway, kerry, kildare,
  kilkenny, laois, leitrim, limerick, londonderry, longford, louth, mayo, meath, monaghan, offaly,
  roscommon, sligo, tipperary, tyrone, waterford, westmeath, wexford, wicklow`);

export const americanStates = listed(`
  alabama, alaska, arizona, arkansas, california, colorado, connecticut, delaware, florida,
  georgia, hawaii, idaho, illinois, indiana, iowa, kansas, kentucky, louisiana, maine, maryland,
  massachusetts, michigan, minnesota, mississippi, missouri, montana, nebraska, nevada,
  new hampshire, new jersey, new mexico, new york, north carolina, north dakota, ohio, oklahoma,
  oregon, pennsylvania, rhode island, south carolina, south dakota, tennessee, texas, utah,
  vermont, virginia, washington, west virginia, wisconsin, wyoming`);

export const americanStateCodes = listed(`
  AL, AK, AZ, AR, CA, CO, CT, DE, FL, GA, HI, ID, IL, IN, IA, KS, KY, LA, ME, MD, MA, MI, MN, MS,
  MO, MT, NE, NV, NH, NJ, NM, NY, NC, ND, OH, OK, OR, PA, RI, SC, SD, TN, TX, UT, VT, VA, WA, WV,
  WI, WY`);

export const canadianProvinces = listed(`
  alberta, british columbia, manitoba, new brunswick, newfoundland, nova scotia, ontario,
  prince edward island, quebec, saskatchewan, upper canada, lower canada`);

export const australianStates = listed(
  'new south wales, queensland, south australia, tasmania, victoria, western australia',
);
