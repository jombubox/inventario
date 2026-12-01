import "server-only";

// A Worker can stream R2 objects. Native Sharp processing runs on Vercel or
// through the backfill CLI because the Workers runtime cannot load libvips.
export const nativePhotoProcessing = () => false;

export const inspectImage: typeof import("./optimize-image").inspectImage = async () => {
  throw new Error("La optimización de fotos no está disponible en este entorno.");
};

export const optimizeImage: typeof import("./optimize-image").optimizeImage = async () => {
  throw new Error("La optimización de fotos no está disponible en este entorno.");
};
