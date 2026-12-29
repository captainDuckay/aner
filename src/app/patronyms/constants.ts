// The Danish National Archives warn that a name in -sen can be either kind for those born from
// about 1826: https://en.rigsarkivet.dk/guide/danish-names/
export const firstYearOfFixedNames = 1826;

export const namesEndingInS: ReadonlySet<string> = new Set(
  (
    'Andreas Anders Asmus Claus Elias Esaias Frands Frans Gregers Hannes Hans Jens Jes ' +
    'Johannes Jonas Jöns Klaus Lars Laurids Laurits Magnus Mads Mathias Mathies Mats Mogens ' +
    'Måns Niels Nils Nis Rasmus Thomas Tobias Troels Truels Villads Zacharias'
  ).split(' '),
);

export const otherFatherNames: ReadonlySet<string> = new Set(
  (
    'Adam Aksel Albert Anton August Axel Bendt Bent Bernt Bertel Bo Carl Christen Christian ' +
    'Christoffer Daniel David Didrik Ditlev Ebbe Einar Eilert Enevold Erik Eskild Esper Frederik ' +
    'Gudmund Gunder Gunnar Gustaf Gustav Halvor Harald Henrik Herman Ib Isak Ivar Iver Jacob Jakob ' +
    'Jep Jeppe Jesper Johan Jon Jørgen Karl Kjeld Knud Knut Kristen Kristian Kristoffer Lasse ' +
    'Laust Ludvig Marius Martin Mikael Mikkel Morten Ola Ole Olof Oluf Otto Paul Peder Per Peter ' +
    'Petter Poul Povl Samuel Simon Sivert Steffen Sven Svend Søren Terkel Therkild Thor Thorvald ' +
    'Thyge Thøger Tøger Ulrik Vilhelm'
  ).split(' '),
);

export const shortenedNames: Readonly<Record<string, string>> = {
  Ol: 'Ole',
  Las: 'Lasse',
  Thom: 'Thomas',
  Christof: 'Christoffer',
};
