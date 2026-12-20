import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { AppError, toAppError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

const MAX_DIMENSION_PX = 1280;
const JPEG_QUALITY = 0.7;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const MIN_UPLOAD_BYTES = 100;
const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export const POST_PHOTOS_BUCKET = 'post-photos';

/**
 * Pure JS base64 decoder returning real bytes without relying on Hermes fetch(file://)
 * or global atob, ensuring valid binary JPEG uploads on Android and iOS.
 */
export function decodeBase64ToBytes(input: string): Uint8Array {
  const cleaned = input.replace(/^data:[^;]+;base64,/, '').replace(/[^A-Za-z0-9+/=]/g, '');
  if (cleaned.length === 0) {
    return new Uint8Array(0);
  }

  let padding = 0;
  if (cleaned.endsWith('==')) padding = 2;
  else if (cleaned.endsWith('=')) padding = 1;

  const byteLength = Math.floor((cleaned.length * 3) / 4) - padding;
  const bytes = new Uint8Array(byteLength);

  let out = 0;
  for (let i = 0; i < cleaned.length; i += 4) {
    const c1 = BASE64_ALPHABET.indexOf(cleaned[i]);
    const c2 = BASE64_ALPHABET.indexOf(cleaned[i + 1]);
    const c3 = cleaned[i + 2] === '=' ? -1 : BASE64_ALPHABET.indexOf(cleaned[i + 2]);
    const c4 = cleaned[i + 3] === '=' ? -1 : BASE64_ALPHABET.indexOf(cleaned[i + 3]);

    if (c1 < 0 || c2 < 0) break;

    bytes[out++] = (c1 << 2) | (c2 >> 4);
    if (c3 >= 0 && out < byteLength) {
      bytes[out++] = ((c2 & 0x0f) << 4) | (c3 >> 2);
    }
    if (c4 >= 0 && out < byteLength) {
      bytes[out++] = ((c3 & 0x03) << 6) | c4;
    }
  }

  return bytes;
}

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

export interface PreparedPhoto {
  uri: string;
  base64: string;
}

/**
 * Downsamples the image so its longest side is at most 1280 px and re-encodes a fresh JPEG
 * at quality 0.7 (which strips EXIF/GPS metadata from the original file).
 */
export async function prepareForUpload(uri: string): Promise<PreparedPhoto> {
  try {
    const context = ImageManipulator.manipulate(uri, {
      maxWidth: MAX_DIMENSION_PX,
      maxHeight: MAX_DIMENSION_PX,
    });
    const rendered = await context.renderAsync();
    const saved = await rendered.saveAsync({
      compress: JPEG_QUALITY,
      format: SaveFormat.JPEG,
      base64: true,
    });

    if (!saved.base64) {
      throw new AppError(
        'PHOTO_READ_FAILED',
        'Could not read the selected photo. Try another one.',
      );
    }

    return { uri: saved.uri, base64: saved.base64 };
  } catch (error) {
    throw toAppError(error);
  }
}

async function uploadJpegAtPath(storagePath: string, uri: string): Promise<string> {
  const prepared = await prepareForUpload(uri);

  try {
    const bytes = decodeBase64ToBytes(prepared.base64);

    if (bytes.byteLength < MIN_UPLOAD_BYTES) {
      throw new AppError(
        'PHOTO_READ_FAILED',
        'Could not process the selected photo. Please try a different image.',
      );
    }

    if (bytes.byteLength > MAX_UPLOAD_BYTES) {
      throw new AppError(
        'PHOTO_TOO_LARGE',
        'Photo is still larger than 5 MB after compression. Try a different image.',
      );
    }

    const { error } = await supabase.storage
      .from(POST_PHOTOS_BUCKET)
      .upload(storagePath, bytes.buffer, {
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
