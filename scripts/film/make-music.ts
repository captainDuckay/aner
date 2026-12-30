import { writeFileSync } from 'node:fs';

const rate = 44_100;
const lengthSeconds = 60;
const samples = rate * lengthSeconds;
const beat = 0.75;
const headerBytes = 44;

const dry = [new Float64Array(samples), new Float64Array(samples)] as const;
const wet = [new Float64Array(samples), new Float64Array(samples)] as const;

const semitones: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

const pitchOf = (note: string): number => {
  const [, letter = '', sharp = '', octave = ''] = /^([A-G])(#?)(\d)$/.exec(note) ?? [];
  const key = (semitones[letter] ?? 0) + (sharp ? 1 : 0) + (Number(octave) + 1) * 12;
  return 440 * 2 ** ((key - 69) / 12);
};

const makeDice = (seed: number) => () => {
  seed = (seed * 16_807) % 2_147_483_647;
  return seed / 2_147_483_647;
};
const roll = makeDice(1864);

const add = (index: number, value: number, pan: number, echo: number): void => {
  if (index < 0 || index >= samples) return;
  const sides = [Math.cos((pan * Math.PI) / 2), Math.sin((pan * Math.PI) / 2)];
  for (const [side, share] of sides.entries()) {
    dry[side]![index]! += value * share;
    wet[side]![index]! += value * share * echo;
  }
};

const stiffness = 0.0004;
const loudestPartials = 10;

const playPiano = (note: string, at: number, loudness: number): void => {
  const pitch = pitchOf(note);
  const ring = Math.min(6, 900 / pitch + 1.6);
  const pan = 0.35 + 0.3 * Math.min(1, Math.max(0, Math.log2(pitch / 80) / 4));
  const start = Math.round((at + (roll() - 0.5) * 0.012) * rate);
  const touch = loudness * (0.92 + roll() * 0.16);
  const partials = Array.from({ length: loudestPartials }, (_, index) => {
    const number = index + 1;
    return {
      pitch: pitch * number * Math.sqrt(1 + stiffness * number ** 2),
      strength: number ** -1.7 * Math.exp(-(pitch * number) / (1400 + 2600 * loudness)),
      fade: (1.1 + number * 0.55) / ring,
    };
  }).filter((partial) => partial.pitch < rate / 2.5);
  for (let index = 0; index < ring * rate; index += 1) {
    const time = index / rate;
    const attack = Math.min(1, time / 0.006);
    const release = Math.min(1, (ring - time) / 0.4);
    let value = 0;
    for (const { pitch: tone, strength, fade } of partials) {
      const strings =
        Math.sin(2 * Math.PI * tone * time) + 0.7 * Math.sin(2 * Math.PI * tone * 1.0007 * time);
      value += strings * strength * Math.exp(-time * fade * 2.1);
    }
    const felt = (roll() - 0.5) * Math.exp(-time * 90) * 0.12;
    add(start + index, (value * 0.6 + felt) * attack * release * touch * 0.34, pan, 0.55);
  }
};

const playPad = (notes: readonly string[], from: number, to: number, loudness: number): void => {
  const rises = 1.1;
  const falls = 1.4;
  for (const [voice, note] of notes.entries()) {
    const pitch = pitchOf(note);
    const pan = 0.2 + (0.6 * voice) / Math.max(1, notes.length - 1);
    for (let index = 0; index < (to - from + falls) * rate; index += 1) {
      const time = index / rate;
      const swell =
        Math.min(1, time / rises) ** 2 *
        Math.min(1, Math.max(0, (to - from + falls - time) / falls));
      const drift = 1 + 0.0012 * Math.sin(2 * Math.PI * (0.21 + voice * 0.05) * time);
      const phase = 2 * Math.PI * pitch * drift * time;
      const value =
        Math.sin(phase) + 0.32 * Math.sin(2 * phase + voice) + 0.1 * Math.sin(3 * phase);
      add(Math.round(from * rate) + index, value * swell * loudness * 0.05, pan, 0.8);
    }
  }
};

const playBass = (note: string, at: number, length: number, loudness: number): void => {
  const pitch = pitchOf(note);
  for (let index = 0; index < length * rate; index += 1) {
    const time = index / rate;
    const shape =
      Math.min(1, time / 0.03) * Math.min(1, (length - time) / 0.25) * Math.exp(-time * 0.5);
    const value =
      Math.sin(2 * Math.PI * pitch * time) + 0.35 * Math.sin(4 * Math.PI * pitch * time);
    add(Math.round(at * rate) + index, value * shape * loudness * 0.16, 0.5, 0.05);
  }
};

const playPulse = (at: number, loudness: number): void => {
  const length = 0.35;
  for (let index = 0; index < length * rate; index += 1) {
    const time = index / rate;
    const phase = 2 * Math.PI * (48 * time + (60 / 28) * (1 - Math.exp(-28 * time)));
    add(
      Math.round(at * rate) + index,
      Math.sin(phase) * Math.exp(-time * 13) * loudness * 0.3,
      0.5,
      0.08,
    );
  }
};

const playBar = (at: number, bass: string, chord: readonly string[], loudness: number): void => {
  const [low = '', middle = '', high = '', top = ''] = chord;
  playBass(bass, at, beat * 4, loudness);
  playPad(chord.slice(0, 3), at, at + beat * 4, loudness * 0.9);
  const pattern = [low, middle, high, top, high, middle, high, top];
  for (const [step, note] of pattern.entries()) {
    const accent = step === 0 ? 1.15 : step % 2 === 0 ? 0.85 : 0.7;
    playPiano(note, at + (step * beat) / 2, loudness * accent * 0.8);
  }
};

const question = ['D4', 'E4', 'A4', 'B4', 'D5', 'E5', 'F#5', 'A5'];
for (const [step, note] of question.entries())
  playPiano(note, (step * beat) / 2, 0.42 + step * 0.03);
playPad(['D3', 'A3'], 0, 5.4, 0.45);
playPiano('F#5', 3.75, 0.5);
playPiano('E5', 4.5, 0.42);

playPiano('G2', 6, 0.75);
for (const [step, note] of ['G3', 'D4', 'B4', 'F#5'].entries())
  playPiano(note, 6 + step * 0.03, 0.62);
playPad(['G3', 'D4', 'B4'], 6, 9, 1);
playBass('G2', 6, 3, 0.8);
for (const [step, note] of ['A4', 'B4', 'D5', 'E5', 'F#5', 'A5'].entries()) {
  playPiano(note, 6.75 + (step * beat) / 2, 0.42);
}

const bars: readonly (readonly [string, readonly string[], number])[] = [
  ['D2', ['D4', 'A4', 'D5', 'F#5'], 0.62],
  ['A2', ['C#4', 'A4', 'C#5', 'E5'], 0.62],
  ['B2', ['B3', 'F#4', 'B4', 'D5'], 0.55],
  ['G2', ['B3', 'G4', 'B4', 'D5'], 0.58],
  ['D2', ['A3', 'F#4', 'A4', 'E5'], 0.62],
  ['A2', ['C#4', 'E4', 'A4', 'E5'], 0.66],
  ['B2', ['D4', 'F#4', 'B4', 'C#5'], 0.6],
  ['F#2', ['C#4', 'F#4', 'A4', 'C#5'], 0.6],
  ['G2', ['D4', 'G4', 'B4', 'D5'], 0.7],
  ['A2', ['E4', 'A4', 'C#5', 'E5'], 0.8],
  ['D2', ['F#4', 'A4', 'D5', 'F#5'], 0.8],
  ['G2', ['G4', 'B4', 'D5', 'G5'], 0.82],
];
const firstBarAt = 9;
for (const [index, [bass, chord, loudness]] of bars.entries()) {
  playBar(firstBarAt + index * beat * 4, bass, chord, loudness);
}

const melody: readonly (readonly [number, string])[] = [
  [15, 'F#5'],
  [16.5, 'D5'],
  [18, 'G5'],
  [19.5, 'B5'],
  [21, 'A5'],
  [23.25, 'F#5'],
  [24, 'E5'],
  [27, 'D5'],
  [28.5, 'F#5'],
  [30, 'A5'],
  [31.5, 'C#5'],
  [33, 'B5'],
  [34.5, 'D6'],
  [36, 'C#6'],
  [37.5, 'E6'],
  [39, 'F#6'],
  [41.25, 'D6'],
  [42, 'B5'],
  [43.5, 'D6'],
];
for (const [at, note] of melody) playPiano(note, at, 0.62);
for (let at = 33; at < 45; at += beat) playPulse(at, at < 39 ? 0.45 : 0.7);
for (const [step, note] of ['E4', 'A4', 'B4', 'C#5'].entries())
  playPiano(note, 45 + (step * beat) / 2, 0.55);
playBass('A2', 45, 1.5, 0.6);

const promises: readonly (readonly [number, string, readonly string[]])[] = [
  [46.5, 'G2', ['G3', 'D4', 'B4']],
  [48, 'A2', ['A3', 'E4', 'C#5']],
  [49.5, 'B2', ['B3', 'F#4', 'D5']],
];
for (const [at, bass, chord] of promises) {
  playPulse(at, 0.8);
  playBass(bass, at, 1.6, 0.8);
  playPad(chord, at, at + 1.4, 0.8);
  for (const note of chord) playPiano(note, at, 0.6);
}

for (const [step, note] of question.entries())
  playPiano(note, 51.75 + step * 0.28, 0.32 + step * 0.03);
playPad(['G3', 'B3'], 51.75, 54.5, 0.6);

for (const [step, note] of ['D3', 'A3', 'D4', 'F#4', 'A4', 'D5'].entries()) {
  playPiano(note, 54.75 + step * 0.035, 0.68);
}
playBass('D2', 54.75, 4.6, 0.9);
playPad(['D3', 'A3', 'F#4'], 54.75, 58, 1);
playPiano('A5', 56.25, 0.4);
playPiano('F#5', 57, 0.36);
playPiano('D6', 57.75, 0.3);

const comb = (input: Float64Array, delay: number): Float64Array => {
  const output = new Float64Array(samples);
  let damped = 0;
  for (let index = 0; index < samples; index += 1) {
    const late = index >= delay ? output[index - delay]! : 0;
    damped = late * 0.65 + damped * 0.35;
    output[index] = input[index]! + damped * 0.86;
  }
  return output;
};

const allpass = (input: Float64Array, delay: number): Float64Array => {
  const output = new Float64Array(samples);
  for (let index = 0; index < samples; index += 1) {
    const before = index >= delay ? input[index - delay]! : 0;
    const late = index >= delay ? output[index - delay]! : 0;
    output[index] = -0.5 * input[index]! + before + 0.5 * late;
  }
  return output;
};

const echoOf = (input: Float64Array, spread: number): Float64Array => {
  const together = new Float64Array(samples);
  for (const delay of [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116]) {
    const one = comb(input, delay + spread);
    for (let index = 0; index < samples; index += 1) together[index]! += one[index]! / 8;
  }
  return [556, 441, 341, 225].reduce<Float64Array>(
    (sound, delay) => allpass(sound, delay + spread),
    together,
  );
};

const room = [echoOf(wet[0], 0), echoOf(wet[1], 23)] as const;
const mixed = dry.map((side, number) =>
  side.map((value, index) => value + room[number]![index]! * 0.75),
);
const peak = Math.max(
  ...mixed.map((side) => side.reduce((most, value) => Math.max(most, Math.abs(value)), 0)),
);

const fadeOutSeconds = 1.2;
const file = Buffer.alloc(headerBytes + samples * 4);
file.write('RIFF', 0);
file.writeUInt32LE(file.length - 8, 4);
file.write('WAVEfmt ', 8);
file.writeUInt32LE(16, 16);
file.writeUInt16LE(1, 20);
file.writeUInt16LE(2, 22);
file.writeUInt32LE(rate, 24);
file.writeUInt32LE(rate * 4, 28);
file.writeUInt16LE(4, 32);
file.writeUInt16LE(16, 34);
file.write('data', 36);
file.writeUInt32LE(samples * 4, 40);
for (let index = 0; index < samples; index += 1) {
  const fade = Math.min(1, (samples - index) / (fadeOutSeconds * rate));
  for (const [side, sound] of mixed.entries()) {
    const value = Math.tanh((sound[index]! / peak) * 1.4) * 0.86 * fade;
    file.writeInt16LE(Math.round(value * 32_767), headerBytes + index * 4 + side * 2);
  }
}
writeFileSync(process.argv[2] ?? 'music.wav', file);
