import { isIgnoredPath } from './folder-zip'

type FolderDropErrorCode = 'singleFolder' | 'folderRequired' | 'folderDropUnsupported' | 'folderReadFailed' | 'emptySelection'

export class FolderDropError extends Error {
  constructor(readonly code: FolderDropErrorCode) {
    super(code)
  }
}

/** Read one dropped directory into the same relative-path File[] as the folder picker. */
export async function readDroppedFolder(dataTransfer: Pick<DataTransfer, 'items'>, signal: AbortSignal): Promise<File[]> {
  // Capture the entry synchronously: the drag data store is only readable during drop.
  const items = Array.from(dataTransfer.items).filter(item => item.kind === 'file')
  if (items.length !== 1) throw new FolderDropError('singleFolder')
  const item = items[0] as DataTransferItem & { getAsEntry?: () => FileSystemEntry | null }
  const getEntry = item.getAsEntry ?? item.webkitGetAsEntry
  if (!getEntry) throw new FolderDropError('folderDropUnsupported')

  try {
    const root = getEntry.call(item)
    if (!root) throw new FolderDropError('folderDropUnsupported')
    if (!root.isDirectory) throw new FolderDropError('folderRequired')
    const files: File[] = []

    const visit = async (entry: FileSystemEntry, path: string): Promise<void> => {
      signal.throwIfAborted()
      if (isIgnoredPath(path)) return
      if (entry.isDirectory) {
        const reader = (entry as FileSystemDirectoryEntry).createReader()
        // readEntries may return only part of a directory; an empty batch ends it.
        let batch: FileSystemEntry[]
        do {
          signal.throwIfAborted()
          batch = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject))
          signal.throwIfAborted()
          for (const child of batch) await visit(child, `${path}/${child.name}`)
        } while (batch.length > 0)
      } else if (entry.isFile) {
        const source = await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject))
        signal.throwIfAborted()
        const file = new File([source], source.name, { type: source.type, lastModified: source.lastModified })
        Object.defineProperty(file, 'webkitRelativePath', { value: path })
        files.push(file)
      }
    }

    await visit(root, root.name)
    if (!files.length) throw new FolderDropError('emptySelection')
    return files
  } catch (error) {
    signal.throwIfAborted()
    if (error instanceof FolderDropError) throw error
    throw new FolderDropError('folderReadFailed')
  }
}
