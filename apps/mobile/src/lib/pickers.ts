import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { UserFacingError } from './errors';
import type { PickedFile } from './storage';

export type FileSource = 'camera' | 'gallery' | 'pdf';

/** Foto pela câmera ou galeria. `square` recorta 1:1 (avatar). */
export async function pickImage(
  source: 'camera' | 'gallery',
  { square = false } = {},
): Promise<PickedFile | null> {
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    allowsEditing: square,
    aspect: square ? [1, 1] : undefined,
    quality: 0.7,
  };
  let result: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new UserFacingError('Permita o acesso à câmera nas configurações do celular.');
    }
    result = await ImagePicker.launchCameraAsync(options);
  } else {
    result = await ImagePicker.launchImageLibraryAsync(options);
  }
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  return {
    uri: asset.uri,
    mimeType: asset.mimeType ?? 'image/jpeg',
    name: asset.fileName ?? 'foto.jpg',
    size: asset.fileSize,
  };
}

export async function pickPdf(): Promise<PickedFile | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: 'application/pdf',
    copyToCacheDirectory: true,
  });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  return {
    uri: asset.uri,
    mimeType: asset.mimeType ?? 'application/pdf',
    name: asset.name,
    size: asset.size,
  };
}

export function pickFrom(source: FileSource, opts?: { square?: boolean }) {
  return source === 'pdf' ? pickPdf() : pickImage(source, opts);
}
