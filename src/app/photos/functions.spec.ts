import { describe, expect, it } from 'vite-plus/test';
import { matchFiles, nameNewFile, typeOf } from './functions';

describe('nameNewFile', () => {
  it.each([
    ['IMG_2034.JPG', 'photos/IMG_2034.jpg'],
    ['Mormor & Åse, Sønderho 1912.jpeg', 'photos/Mormor-Aase-Soenderho-1912.jpeg'],
    ['C:\\Billeder\\bryllup.png', 'photos/bryllup.png'],
    ['家族.png', 'photos/photo.png'],
    ['Mormor fortæller.m4a', 'recordings/Mormor-fortaeller.m4a'],
    ['家族.mp3', 'recordings/recording.mp3'],
    ['Dåbsattest 1912.PDF', 'documents/Daabsattest-1912.pdf'],
  ])('makes %j safe for every program', (name, expected) => {
    expect(nameNewFile(name, new Set())).toBe(expected);
  });

  it('never takes a name that is in use', () => {
    expect(nameNewFile('a.jpg', new Set(['photos/a.jpg', 'photos/a-2.jpg']))).toBe(
      'photos/a-3.jpg',
    );
  });
});

describe('matchFiles', () => {
  it.each([
    ['media/a.jpg', ['media/a.jpg'], 'media/a.jpg'],
    [
      'C:\\Users\\Karen\\Pictures\\Farfar 1.JPG',
      ['Pictures/farfar 1.jpg'],
      'Pictures/farfar 1.jpg',
    ],
    ['media/CharlotteBront%C3%AB.jpg', ['media/CharlotteBrontë.jpg'], 'media/CharlotteBrontë.jpg'],
    ['https://example.com/x/a_1.jpg?size=big', ['Downloads/a_1.jpg'], 'Downloads/a_1.jpg'],
    ['old/2/a.jpg', ['export/1/a.jpg', 'export/old/2/a.jpg'], 'export/old/2/a.jpg'],
  ])('finds %j among %j', (wanted, available, expected) => {
    expect(matchFiles([{ file: wanted, title: '' }], available).get(wanted)).toBe(expected);
  });

  it('recognises a photo by its title when a website has renamed it', () => {
    const file = 'https://example.com/5_abc_Z.jpg';
    const found = matchFiles([{ file, title: 'Farmor_1950' }], ['album.zip/farmor_1950.jpg']);
    expect(found.get(file)).toBe('album.zip/farmor_1950.jpg');
  });

  it('leaves out what is not there', () => {
    expect(matchFiles([{ file: 'a.jpg', title: '' }], ['b.jpg', '.jpg']).size).toBe(0);
  });
});

describe('typeOf', () => {
  it('trusts the ending first, and then what the file says', () => {
    expect(typeOf('a.JPEG', 'png')).toBe('image/jpeg');
    expect(typeOf('scan', 'jpg')).toBe('image/jpeg');
    expect(typeOf('voice.mp3', 'audio/mp3')).toBe('audio/mpeg');
    expect(typeOf('voice', 'audio/mp3')).toBe('audio/mp3');
    expect(typeOf('unknown.xyz')).toBe('');
  });
});
