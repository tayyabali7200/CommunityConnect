import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { AppError, toAppError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

const MAX_DIMENSION_PX = 1280;
const JPEG_QUALITY = 0.7;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const POST_PHOTOS_BUCKET = 'post-photos';

function generateUuidV4(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID().toLowerCase();
  }

  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    const value = char === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

export async function pickFromCamera(): Promise<string | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    throw new AppError(
      'CAMERA_PERMISSION_DENIED',
      'Camera permission is required to take a photo. Enable it in your device settings.',
    );
  }

  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    allowsEditing: false,
    exif: false,
    quality: 0.8,
  });

  if (result.canceled || !result.assets[0]?.uri) {
    return null;
  }

  return result.assets[0].uri;
}

export async function pickFromGallery(): Promise<string | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new AppError(
      'MEDIA_PERMISSION_DENIED',
      'Photo library permission is required to pick an image. Enable it in your device settings.',
    );
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: false,
    exif: false,
    quality: 0.8,
  });

  if (result.canceled || !result.assets[0]?.uri) {
    return null;
  }

  return result.assets[0].uri;
}

/**
 * Downsamples the image so its longest side is at most 1280 px and re-encodes a fresh JPEG
 * at quality 0.7 (which strips EXIF/GPS metadata from the original file).
 */
export async function prepareForUpload(uri: string): Promise<string> {
  try {
    const context = ImageManipulator.manipulate(uri, {
      maxWidth: MAX_DIMENSION_PX,
      maxHeight: MAX_DIMENSION_PX,
    });
    const rendered = await context.renderAsync();
    const saved = await rendered.saveAsync({
      compress: JPEG_QUALITY,
      format: SaveFormat.JPEG,
    });
    return saved.uri;
  } catch (error) {
    throw toAppError(error);
  }
}

async function uploadJpegAtPath(storagePath: string, uri: string): Promise<string> {
  const preparedUri = await prepareForUpload(uri);

  try {
    const response = await fetch(preparedUri);
    const buffer = await response.arrayBuffer();

    if (buffer.byteLength > MAX_UPLOAD_BYTES) {
      throw new AppError(
        'PHOTO_TOO_LARGE',
        'Photo is still larger than 5 MB after compression. Try a different image.',
      );
    }

    const { error } = await supabase.storage.from(POST_PHOTOS_BUCKET).upload(storagePath, buffer, {
      contentType: 'image/jpeg',
      upsert: false,
    });

    if (error) {
      throw toAppError(error);
    }

    return storagePath;
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw toAppError(error);
  }
}

/**
 * Prepares and uploads a JPEG post photo to the private post-photos bucket under
 * `<communityId>/posts/<uuid>.jpg`, enforcing a 5 MB max size after compression.
 */
export async function uploadPostPhoto(communityId: string, uri: string): Promise<string> {
  const storagePath = `${communityId}/posts/${generateUuidV4()}.jpg`;
  return uploadJpegAtPath(storagePath, uri);
}

/**
 * Prepares and uploads a JPEG resolution photo (admin-only path) to the private
 * post-photos bucket under `<communityId>/resolutions/<uuid>.jpg`.
 */
export async function uploadResolutionPhoto(communityId: string, uri: string): Promise<string> {
  const storagePath = `${communityId}/resolutions/${generateUuidV4()}.jpg`;
  return uploadJpegAtPath(storagePath, uri);
}

export async function removePostPhotoBestEffort(path: string): Promise<void> {
  try {
    await supabase.storage.from(POST_PHOTOS_BUCKET).remove([path]);
  } catch {
    // Cleanup is best-effort because members have no DELETE storage policy by design.
  }
}
