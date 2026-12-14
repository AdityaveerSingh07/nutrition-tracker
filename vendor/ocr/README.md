# Label reader

Everything that reads a nutrition label on the device.

- `ort.mjs`, `ort-wasm-simd-threaded.mjs`, `ort-wasm-simd-threaded.wasm`: [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) 1.22.0 (MIT)
- `det.onnx`, `rec.onnx`, `chars.txt`: [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) PP-OCRv5 mobile, text detection and English recognition (Apache 2.0), in the ONNX form published by [RapidOCR](https://github.com/RapidAI/RapidOCR)

`js/ocr-worker.js` runs them. If any of these files change, change `READER` in `sw.js` too, so phones fetch the new ones.
