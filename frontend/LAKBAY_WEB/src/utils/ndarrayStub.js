// Stand-in for ndarray, ndarray-pixels and ndarray-lanczos (see vite.config.js).
//
// @gltf-transform/functions imports these for texture pixel work. ndarray-ops
// builds its functions with `new Function(...)` as soon as it is imported,
// which the site's Content-Security-Policy blocks (no 'unsafe-eval'), so the
// 3D model converter in arSafeGlb.js failed to load at all.
//
// arSafeGlb.js never needs pixel work from gltf-transform: it converts
// textures itself with a canvas and calls prune({ keepSolidTextures: true }).
// These stubs only throw if some future code path tries to use them.

const unavailable = (name) => () => {
  throw new Error(`${name} is not available in the web CMS (blocked by the Content-Security-Policy).`);
};

const ndarray = unavailable('ndarray');
export default ndarray;
export const getPixels = unavailable('ndarray-pixels getPixels');
export const savePixels = unavailable('ndarray-pixels savePixels');
export const lanczos2 = unavailable('ndarray-lanczos');
export const lanczos3 = unavailable('ndarray-lanczos');
