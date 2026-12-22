declare module 'mind-ar/dist/mindar-image-three.prod.js' {
  // Loosely typed on purpose: the session reaches into renderer/scene/camera/controller/video.
  export class MindARThree {
    constructor(options: {
      container: HTMLElement;
      imageTargetSrc: string | string[];
      maxTrack?: number;
      uiLoading?: 'yes' | 'no';
      uiScanning?: 'yes' | 'no';
      uiError?: 'yes' | 'no';
      filterMinCF?: number;
      filterBeta?: number;
      warmupTolerance?: number;
      missTolerance?: number;
    });
    [key: string]: any;
  }
}

declare module 'mind-ar/dist/mindar-image.prod.js' {
  export class Compiler {
    compileImageTargets(
      images: HTMLImageElement[],
      progressCallback?: (progress: number) => void,
    ): Promise<any>;

    exportData(): Promise<ArrayBuffer>;
  }
}
