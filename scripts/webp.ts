import type { Page } from '@playwright/test';

export const toWebp = async (page: Page, picture: Buffer, width?: number): Promise<Buffer> => {
  const encoded = await page.evaluate(
    async ([data, width]) => {
      const image = Object.assign(new Image(), { src: `data:image/png;base64,${data}` });
      await image.decode();
      const scale = width ? width / image.naturalWidth : 1;
      const canvas = Object.assign(document.createElement('canvas'), {
        width: image.naturalWidth * scale,
        height: image.naturalHeight * scale,
      });
      const drawing = canvas.getContext('2d');
      if (!drawing) return '';
      drawing.imageSmoothingQuality = 'high';
      drawing.drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/webp', 0.82).split(',')[1] ?? '';
    },
    [picture.toString('base64'), width] as const,
  );
  return Buffer.from(encoded, 'base64');
};
