import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

// All WebGL sections share one transcoder worker pool. A section releases its
// lease on teardown; the pool closes only after the last consumer releases it.
let shared;

export function acquireKTX2(renderer) {
  if (!shared) {
    shared = {
      loader: new KTX2Loader()
        .setTranscoderPath(`${import.meta.env.BASE_URL}ocean-hero/basis/`)
        .setWorkerLimit(2)
        .detectSupport(renderer),
      users: 0,
    };
  }
  const entry = shared;
  entry.users++;
  let released = false;
  return {
    loader: entry.loader,
    release() {
      if (released) return;
      released = true;
      if (--entry.users === 0) {
        entry.loader.dispose();
        if (shared === entry) shared = undefined;
      }
    },
  };
}
