import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { AppError } from '../../utils/AppError';

const run = promisify(execFile);

export type PickMode = 'folder' | 'file';

/**
 * Opens a native macOS chooser (via osascript) on the machine running the
 * backend and returns the selected POSIX path — or null if the user cancelled.
 * The backend is local, so the dialog appears on the user's own screen.
 */
export async function pickPath(mode: PickMode): Promise<string | null> {
  if (process.platform !== 'darwin') {
    throw AppError.badRequest(
      "Le sélecteur natif n'est disponible que sur macOS. Saisissez le chemin manuellement.",
    );
  }

  const script =
    mode === 'folder'
      ? 'POSIX path of (choose folder with prompt "Choisissez le dossier synchronisé (Dropbox, iCloud…)")'
      : 'POSIX path of (choose file with prompt "Sélectionnez le fichier de base")';

  try {
    const { stdout } = await run('osascript', ['-e', script]);
    return stdout.trim() || null;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    // The user pressed Cancel — not an error.
    if (/User canceled|-128/.test(msg)) {
      return null;
    }
    throw AppError.badRequest("Impossible d'ouvrir le sélecteur de fichiers.");
  }
}
