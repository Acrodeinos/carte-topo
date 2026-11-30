import { MAX_FILE_CHARS } from '@/lib/geo/transfer-types';

/** Fichiers sur le Web : export par téléchargement (Blob), import par `<input type="file">`. */
export async function saveFile(name: string, content: string, mime: string): Promise<void> {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

/** null si l'utilisateur annule. */
export function pickTextFile(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.gpx,.kml,.geojson,.json';
    input.style.display = 'none';
    const done = () => input.remove();
    input.addEventListener('cancel', () => { done(); resolve(null); });
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      done();
      if (!file) return resolve(null);
      if (file.size > MAX_FILE_CHARS) return reject(new Error('Fichier trop volumineux (10 Mo maximum).'));
      file.text().then(resolve, reject);
    });
    document.body.append(input);
    input.click();
  });
}
