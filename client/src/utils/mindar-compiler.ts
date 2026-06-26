/**
 * Compiles an image into a MindAR .mind tracking file using the browser-side compiler.
 * MindAR's compiler requires browser APIs (Canvas, Web Workers).
 */
export async function compileImageTarget(
  imageFile: File,
  onProgress?: (progress: number) => void,
): Promise<{ mindBuffer: ArrayBuffer; thumbnailBlob: Blob }> {
  /* Dynamically import the MindAR compiler (it's a large module) */
  const { Compiler } = await import('mind-ar/dist/mindar-image.prod.js');

  const compiler = new Compiler();

  /* Load the image */
  const img = await loadImage(imageFile);

  /* Compile the image target */
  await compiler.compileImageTargets([img], (progress: number) => {
    onProgress?.(Math.round(progress * 100));
  });

  /* Export the compiled data */
  const exportedBuffer = await compiler.exportData();

  /* Generate a thumbnail from the uploaded image */
  const thumbnailBlob = await generateThumbnail(img, 256);

  return { mindBuffer: exportedBuffer, thumbnailBlob };
}

/**
 * Compiles multiple image targets from URLs into a single .mind tracking file on the fly.
 */
export async function compileMultipleImageTargets(
  imageUrls: string[],
  onProgress?: (progress: number) => void,
): Promise<ArrayBuffer> {
  const { Compiler } = await import('mind-ar/dist/mindar-image.prod.js');
  const compiler = new Compiler();

  const images = await Promise.all(imageUrls.map((url) => loadImageFromUrl(url)));

  await compiler.compileImageTargets(images, (progress: number) => {
    onProgress?.(Math.round(progress * 100));
  });

  return await compiler.exportData();
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

function generateThumbnail(img: HTMLImageElement, maxSize: number): Promise<Blob> {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    const scale = Math.min(maxSize / img.width, maxSize / img.height, 1);
    canvas.width = img.width * scale;
    canvas.height = img.height * scale;

    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => resolve(blob!),
      'image/webp',
      0.8,
    );
  });
}
