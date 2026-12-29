/** Versioned face-api assets served from Clok It's origin and cached in R2. */

export const FACE_API_VERSION = "1.7.15";
export const FACE_ASSET_ROOT = `/assets/face/${FACE_API_VERSION}`;
export const FACE_API_URL = `${FACE_ASSET_ROOT}/face-api.esm.js`;
export const FACE_MODEL_URL = `${FACE_ASSET_ROOT}/model`;

const UPSTREAM_ROOT = `https://cdn.jsdelivr.net/npm/@vladmandic/face-api@${FACE_API_VERSION}`;

export const FACE_ASSET_FILES = {
  "face-api.esm.js": {
    upstream: `${UPSTREAM_ROOT}/dist/face-api.esm.js`,
    type: "text/javascript; charset=utf-8",
  },
  "model/tiny_face_detector_model-weights_manifest.json": {
    upstream: `${UPSTREAM_ROOT}/model/tiny_face_detector_model-weights_manifest.json`,
    type: "application/json; charset=utf-8",
  },
  "model/tiny_face_detector_model.bin": {
    upstream: `${UPSTREAM_ROOT}/model/tiny_face_detector_model.bin`,
    type: "application/octet-stream",
  },
  "model/face_landmark_68_model-weights_manifest.json": {
    upstream: `${UPSTREAM_ROOT}/model/face_landmark_68_model-weights_manifest.json`,
    type: "application/json; charset=utf-8",
  },
  "model/face_landmark_68_model.bin": {
    upstream: `${UPSTREAM_ROOT}/model/face_landmark_68_model.bin`,
    type: "application/octet-stream",
  },
  "model/face_recognition_model-weights_manifest.json": {
    upstream: `${UPSTREAM_ROOT}/model/face_recognition_model-weights_manifest.json`,
    type: "application/json; charset=utf-8",
  },
  "model/face_recognition_model.bin": {
    upstream: `${UPSTREAM_ROOT}/model/face_recognition_model.bin`,
    type: "application/octet-stream",
  },
};

export function faceAssetFile(pathname) {
  if (!pathname.startsWith(`${FACE_ASSET_ROOT}/`)) return null;
  const file = pathname.slice(FACE_ASSET_ROOT.length + 1);
  return FACE_ASSET_FILES[file] ? { file, ...FACE_ASSET_FILES[file] } : null;
}

function assetHeaders(type) {
  return {
    "content-type": type,
    "cache-control": "public, max-age=31536000, immutable",
    "x-content-type-options": "nosniff",
  };
}

export async function serveFaceAsset(request, env, pathname, ctx = null) {
  const asset = faceAssetFile(pathname);
  if (!asset) return null;
  const key = `face/${FACE_API_VERSION}/${asset.file}`;
  const cached = env.FILES ? await env.FILES.get(key) : null;
  if (cached) {
    return new Response(request.method === "HEAD" ? null : cached.body, {
      headers: assetHeaders(cached.httpMetadata?.contentType || asset.type),
    });
  }
  const upstream = await fetch(asset.upstream);
  if (!upstream.ok) {
    return new Response("Face model asset unavailable.", { status: 502 });
  }
  const bytes = await upstream.arrayBuffer();
  if (env.FILES) {
    const stored = env.FILES.put(key, bytes, { httpMetadata: { contentType: asset.type } });
    if (ctx?.waitUntil) ctx.waitUntil(stored);
    else await stored;
  }
  return new Response(request.method === "HEAD" ? null : bytes, {
    headers: assetHeaders(asset.type),
  });
}
