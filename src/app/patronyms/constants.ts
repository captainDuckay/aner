// The Danish National Archives warn that a name in -sen can be either kind for those born from
// about 1826: https://en.rigsarkivet.dk/guide/danish-names/
export const firstYearOfFixedNames = 1826;

export const namesEndingInS: ReadonlySet<string> = new Set(
  (
    'Anders Andreas Andres Asmus Claus Cornelius Dines Elias Esaias Frands Frans Gravers ' +
    'Gregers Hannes Hans Jens Jes Johannes Jonas Julius Jöns Klaus Lars Laurids Laurits Laurs ' +
    'Lukas Mads Magnus Mans Marcus Marius Markus Mathias Mathies Mats Matthias Matthis Mattis ' +
    'Matts Mogens Mons Mourids Mourits Måns Niels Nils Nis Paulus Petrus Rasmus Thomas ' +
    'Thorgils Tobias Torgils Troels Truels Tyrgils Tønnes Villads Willads Zacharias'
  ).split(' '),
);

export const otherFatherNames: ReadonlySet<string> = new Set(
  (
    'Abraham Adam Aksel Albert Albrecht Alf Alv Amund Anton Arne Asger Aslak August Axel ' +
    'Bendt Bengt Bent Bernt Bertel Berthel Birger Björn Bjørn Bo Bård Carl Chresten Christen ' +
    'Christian Christoffer Christopher Dan Daniel David Didrik Ditlev Ebbe Eilert Einar ' +
    'Eivind Enevold Erich Erik Erling Ernst Eske Eskild Espen Esper Finn Frederik Gudmand ' +
    'Gudmund Gunder Gunnar Gustaf Gustav Haagen Hallvard Halvard Halvor Harald Hemming ' +
    'Hendrik Henrich Henrik Herman Holger Håkan Håkon Ib Ingvard Isaac Isak Ivar Iver Jacob ' +
    'Jakob Jep Jeppe Jesper Jochum Johan John Jokum Jon Jørgen Karl Keld Kjeld Kjetil Knud ' +
    'Knut Kristen Kristian Kristoffer Lasse Lauritz Laust Lorentz Lorenz Ludvig Martin Michel ' +
    'Mikael Mikkel Morten Odd Ola Olaf Olav Ole Olof Oluf Orm Otte Otto Palle Paul Peder Peer ' +
    'Per Peter Petter Philip Poul Povl Pål Roar Samuel Severin Sigurd Simon Sivert Steffen ' +
    'Sten Stephan Strange Sven Svend Søren Terkel Terkild Therkild Thor Thorkild Thorsten ' +
    'Thorvald Thue Thyge Thøger Tord Torkel Torsten Tyge Tøger Ulf Ulrik Valdemar Vilhelm ' +
    'Villum'
  ).split(' '),
);

export const shortestSureName = 4;

export const shortenedNames: Readonly<Record<string, string>> = {
  Ol: 'Ole',
  Las: 'Lasse',
  Thom: 'Thomas',
  Christof: 'Christoffer',
};

export const shortenedSwedishNames: Readonly<Record<string, string>> = {
  ...shortenedNames,
  Ol: 'Olof',
};
