// Where a save comes from. Chromium-based browsers can hand the page a handle
// to the file itself, which reads the file as it is now, so the page can
// refresh after a new save. Other browsers only give a snapshot taken when
// the file was chosen; the page then offers no refresh at all.

/** Reads the loaded save again, as it is on disk now. */
export type Reread = () => Promise<File>;

/** What the page loads: the file as chosen, and a way to read it again where the browser allows one. */
export interface SaveSource {
  readonly file: File;
  readonly reread: Reread | null;
}

// The File System Access parts TypeScript's DOM types leave out (Chromium only).
interface FilePickerWindow {
  showOpenFilePicker: (options: object) => Promise<FileSystemFileHandle[]>;
}
interface HandleItem {
  getAsFileSystemHandle: () => Promise<FileSystemHandle | null>;
}

const hasFilePicker = (scope: object): scope is FilePickerWindow => "showOpenFilePicker" in scope;
const hasHandle = (item: DataTransferItem): item is DataTransferItem & HandleItem => "getAsFileSystemHandle" in item;
const isFileHandle = (handle: FileSystemHandle | null | undefined): handle is FileSystemFileHandle => handle?.kind === "file";

// The window, as a plain object, so the check above can narrow it.
const page: object = globalThis;

/** True where the page can read a chosen file again: there, its own picker replaces the file input. */
export const canReread = hasFilePicker(page);

async function fromHandle(handle: FileSystemFileHandle): Promise<SaveSource> {
  return { file: await handle.getFile(), reread: () => handle.getFile() };
}

/**
 * Opens the browser's own file picker. Undefined when it is closed without a
 * choice. The "id" makes the picker reopen in the folder used last time.
 */
export async function pickSave(): Promise<SaveSource | undefined> {
  if (!hasFilePicker(page)) return undefined;
  try {
    const [handle] = await page.showOpenFilePicker({
      id: "ff7r-save",
      types: [{ description: "FINAL FANTASY VII REMAKE save", accept: { "application/octet-stream": [".sav"] } }],
    });
    return handle ? await fromHandle(handle) : undefined;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return undefined;
    throw error;
  }
}

/**
 * The save in a drop. Call it inside the drop event: the browser hands out
 * the item's handle only then (before this function's first await). Without
 * a handle, the dropped file is a snapshot.
 */
export async function droppedSave(transfer: DataTransfer | null): Promise<SaveSource | undefined> {
  const item = transfer?.items[0];
  const file = transfer?.files[0];
  if (!file) return undefined;
  const handle = item && hasHandle(item) ? await item.getAsFileSystemHandle() : null;
  return isFileHandle(handle) ? fromHandle(handle) : { file, reread: null };
}
