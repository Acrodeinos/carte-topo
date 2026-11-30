import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { isAvailableAsync, shareAsync } from 'expo-sharing';

import { MAX_FILE_CHARS } from '@/lib/geo/transfer-types';

/** Fichiers sur iOS / Android : export par la feuille de partage, import par le sélecteur. */
export async function saveFile(name: string, content: string, mime: string): Promise<void> {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(content);
  if (!(await isAvailableAsync())) throw new Error('Le partage de fichiers est indisponible sur cet appareil.');
  await shareAsync(file.uri, { mimeType: mime, dialogTitle: name });
}

/** null si l'utilisateur annule. */
export async function pickTextFile(): Promise<string | null> {
  const result = await getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  const asset = result.assets?.[0];
  if (result.canceled || !asset) return null;
  if ((asset.size ?? 0) > MAX_FILE_CHARS) throw new Error('Fichier trop volumineux (10 Mo maximum).');
  return new File(asset.uri).text();
}
