const highestLatitude = 84;
const kmAroundEquator = 40_075;

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

export const project = (longitude: number, latitude: number, width: number) => {
  const northing = Math.min(Math.max(latitude, -highestLatitude), highestLatitude);
  const height = Math.log(Math.tan(Math.PI / 4 + toRadians(northing) / 2)) / (2 * Math.PI);
  return { x: ((longitude + 180) / 360) * width, y: (0.5 - height) * width };
};

export const unproject = ({ x, y }: { readonly x: number; readonly y: number }, width: number) => ({
  longitude: (x / width) * 360 - 180,
  latitude: (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / width))) * 180) / Math.PI,
});

export const kmPerUnit = (point: { readonly x: number; readonly y: number }, width: number) =>
  (kmAroundEquator / width) * Math.cos(toRadians(unproject(point, width).latitude));
