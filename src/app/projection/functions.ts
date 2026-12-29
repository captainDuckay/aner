const highestLatitude = 84;

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

export const project = (longitude: number, latitude: number, width: number) => {
  const northing = Math.min(Math.max(latitude, -highestLatitude), highestLatitude);
  const height = Math.log(Math.tan(Math.PI / 4 + toRadians(northing) / 2)) / (2 * Math.PI);
  return { x: ((longitude + 180) / 360) * width, y: (0.5 - height) * width };
};
