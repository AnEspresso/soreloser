Text reader for Peloton photos. Served from here so photos are read on the phone and nothing is fetched from another site.

worker.min.js                    tesseract.js 7.0.0 (Apache-2.0), node_modules/tesseract.js/dist
tesseract-core-simd-lstm.wasm.js tesseract.js-core, the version tesseract.js 7.0.0 installs (Apache-2.0)
eng.traineddata.gz               @tesseract.js-data/eng 1.0.0, 4.0.0_best_int (package MIT, model Apache-2.0)

LICENSE.txt is the Apache-2.0 text for all three.

If tesseract.js is updated, copy the first two files again. src/lib/photo/photo.test.ts fails until they match.
