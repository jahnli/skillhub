import { describe, expect, it, vi } from 'vitest'
import { readDroppedFolder } from './folder-drop'
import { collectFolderEntries, packageFolderAsZip } from './folder-zip'

function fileEntry(name: string, content = name): FileSystemEntry {
  return { name, isDirectory: false, isFile: true, file: (resolve: FileCallback) => resolve(new File([content], name)) } as FileSystemFileEntry
}

function directory(name: string, batches: FileSystemEntry[][]): FileSystemDirectoryEntry {
  return {
    name, isDirectory: true, isFile: false,
    createReader: () => {
      let index = 0
      return { readEntries: (resolve: FileSystemEntriesCallback) => resolve(batches[index++] ?? []) }
    },
  } as FileSystemDirectoryEntry
}

function transfer(...entries: (FileSystemEntry | null)[]): Pick<DataTransfer, 'items'> {
  return { items: entries.map(entry => ({ kind: 'file', webkitGetAsEntry: () => entry })) as unknown as DataTransferItemList }
}

describe('readDroppedFolder', () => {
  it('retains root and nested paths and feeds the existing ZIP/filtering flow', async () => {
    const root = directory('meeting', [[
      fileEntry('SKILL.md', 'skill bytes'),
      directory('scripts', [[fileEntry('run.sh', 'echo hello')]]),
      directory('.asset', [[fileEntry('metadata.json', 'private')]]),
      directory('docs', [[directory('.asset', [[fileEntry('metadata.json', 'public')]])]]),
    ]])
    const files = await readDroppedFolder(transfer(root), new AbortController().signal)
    expect(files.map(file => file.webkitRelativePath)).toEqual([
      'meeting/SKILL.md', 'meeting/scripts/run.sh', 'meeting/.asset/metadata.json', 'meeting/docs/.asset/metadata.json',
    ])
    const entries = await collectFolderEntries(files)
    expect(entries.map(entry => entry.path)).toEqual(['meeting/SKILL.md', 'meeting/docs/.asset/metadata.json', 'meeting/scripts/run.sh'])
    expect(new TextDecoder().decode(entries[0].data)).toBe('skill bytes')
    expect((await packageFolderAsZip(files)).name).toBe('meeting.zip')
  })

  it('continues reading all directory batches, including beyond 100 entries', async () => {
    const first = Array.from({ length: 100 }, (_, i) => fileEntry(`${i}.md`))
    const root = directory('large', [first, [fileEntry('last.md')]])
    const files = await readDroppedFolder(transfer(root), new AbortController().signal)
    expect(files).toHaveLength(101)
    expect(files[100].webkitRelativePath).toBe('large/last.md')
  })

  it('skips ignored directory subtrees without opening them', async () => {
    const ignored = directory('node_modules', [])
    const read = vi.spyOn(ignored, 'createReader')
    const root = directory('skill', [[fileEntry('SKILL.md'), ignored, fileEntry('.DS_Store')]])
    const files = await readDroppedFolder(transfer(root), new AbortController().signal)
    expect(files.map(file => file.name)).toEqual(['SKILL.md'])
    expect(read).not.toHaveBeenCalled()
  })

  it.each(['another folder', 'a loose file'])('rejects a folder mixed with %s before traversal', async kind => {
    const root = directory('skill', [])
    const read = vi.spyOn(root, 'createReader')
    const other = kind === 'another folder' ? directory('other', []) : fileEntry('loose.txt')
    await expect(readDroppedFolder(transfer(root, other), new AbortController().signal)).rejects.toMatchObject({ code: 'singleFolder' })
    expect(read).not.toHaveBeenCalled()
  })

  it('rejects loose files and empty folders', async () => {
    await expect(readDroppedFolder(transfer(fileEntry('file.zip')), new AbortController().signal)).rejects.toMatchObject({ code: 'folderRequired' })
    await expect(readDroppedFolder(transfer(directory('empty', [])), new AbortController().signal)).rejects.toMatchObject({ code: 'emptySelection' })
  })

  it('reports unsupported directory access and supports the unprefixed entry API', async () => {
    const unavailable = { items: [{ kind: 'file' }] as unknown as DataTransferItemList }
    await expect(readDroppedFolder(unavailable, new AbortController().signal)).rejects.toMatchObject({ code: 'folderDropUnsupported' })
    await expect(readDroppedFolder(transfer(null), new AbortController().signal)).rejects.toMatchObject({ code: 'folderDropUnsupported' })
    const root = directory('skill', [[fileEntry('SKILL.md')]])
    const unprefixed = { items: [{ kind: 'file', getAsEntry: () => root }] as unknown as DataTransferItemList }
    expect(await readDroppedFolder(unprefixed, new AbortController().signal)).toHaveLength(1)
  })

  it('fails the entire selection when a child cannot be read', async () => {
    const broken = { name: 'broken.md', isFile: true, isDirectory: false, file: (_resolve: FileCallback, reject: ErrorCallback) => reject(new DOMException('denied')) } as FileSystemFileEntry
    const root = directory('skill', [[fileEntry('SKILL.md'), broken]])
    await expect(readDroppedFolder(transfer(root), new AbortController().signal)).rejects.toMatchObject({ code: 'folderReadFailed' })
  })

  it('reports directory enumeration failures', async () => {
    const root = directory('skill', [])
    vi.spyOn(root, 'createReader').mockReturnValue({ readEntries: (_resolve: FileSystemEntriesCallback, reject?: ErrorCallback) => reject?.(new DOMException('denied')) })
    await expect(readDroppedFolder(transfer(root), new AbortController().signal)).rejects.toMatchObject({ code: 'folderReadFailed' })
  })

  it('stops traversal when an in-flight directory read is aborted', async () => {
    const controller = new AbortController()
    let finish!: FileSystemEntriesCallback
    const root = directory('skill', [])
    vi.spyOn(root, 'createReader').mockReturnValue({ readEntries: resolve => { finish = resolve } })
    const next = fileEntry('SKILL.md') as FileSystemFileEntry
    const read = vi.spyOn(next, 'file')
    const pending = readDroppedFolder(transfer(root), controller.signal)
    controller.abort()
    finish([next])
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
    expect(read).not.toHaveBeenCalled()
  })
})
