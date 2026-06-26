declare module 'mind-ar/dist/mindar-image-three.prod.js' {
  export class MindARThree {
    constructor(options: {
      container: HTMLElement;
      imageTargetSrc: string | string[];
    });

    renderer: import('three').WebGLRenderer;
    scene: import('three').Scene;
    camera: import('three').Camera;

    addAnchor(targetIndex: number): {
      group: import('three').Group;
      onTargetFound: (() => void) | Event;
      onTargetLost: (() => void) | Event;
    };

    start(): Promise<void>;
    stop(): void;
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
