/* onnxruntime-web 타입 스텁 — 이 패키지를 단독으로 tsc 검사할 때만 쓰입니다.
   실제 프로젝트에서는 `npm i onnxruntime-web@1.31.1` 을 설치하면 정식 타입이 잡힙니다.
   (public/duckroom-ai/ort-wasm-simd-threaded.wasm 도 같은 버전으로 복사하세요) */

declare module 'onnxruntime-web/wasm' {
  export interface TensorData {
    data: Float32Array;
    dims: number[];
  }
  export class Tensor {
    constructor(type: 'float32', data: Float32Array, dims: number[]);
    data: Float32Array;
    dims: number[];
  }
  export interface InferenceSession {
    run(feeds: Record<string, Tensor>): Promise<Record<string, Tensor>>;
    inputNames: string[];
    outputNames: string[];
  }
  export const InferenceSession: {
    create(buffer: Uint8Array, options?: { executionProviders?: string[]; graphOptimizationLevel?: string }): Promise<InferenceSession>;
  };
  export const env: {
    wasm: { wasmPaths: string | { wasm?: string; mjs?: string }; numThreads: number };
    logLevel: string;
  };
}
