import { File } from "expo-file-system";
import * as ImageManipulator from "expo-image-manipulator";

const MAX_BYTES = 500 * 1024;

const save = async (uri, width, compress) => {
  const photo = await ImageManipulator.manipulateAsync(uri, [{ resize: { width } }], { compress, format: ImageManipulator.SaveFormat.JPEG, base64: true });
  // Remove the unencrypted copy.
  try {
    new File(photo.uri).delete();
  } catch {}
  return photo.base64;
};

export const receiptPhoto = async (uri) => {
  let quality = 0.9;
  let photo = await save(uri, 1024, quality);
  while (photo.length * 0.75 > MAX_BYTES && quality > 0.1) {
    quality -= 0.1;
    photo = await save(uri, Math.floor(1024 * quality), quality);
  }
  return `data:image/jpeg;base64,${photo}`;
};
