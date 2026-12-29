export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Bounds {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface Size {
  readonly width: number;
  readonly height: number;
}

export interface View extends Point {
  readonly scale: number;
}

export interface Gesture {
  readonly centre: Point;
  readonly spread: number;
}

export interface ScaleLimits {
  readonly smallest: number;
  readonly largest: number;
  readonly largestFit: number;
}
