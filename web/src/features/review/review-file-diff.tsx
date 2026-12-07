import ReactDiffViewer, { DiffMethod } from 'react-diff-viewer-continued'

const palette = {
  diffViewerBackground: 'hsl(var(--card))',
  diffViewerColor: 'hsl(var(--foreground))',
  gutterBackground: 'hsl(var(--muted))',
  gutterColor: 'hsl(var(--muted-foreground))',
  codeFoldBackground: 'hsl(var(--muted))',
  addedBackground: 'hsl(var(--success) / 0.13)',
  removedBackground: 'hsl(var(--destructive) / 0.13)',
  addedGutterBackground: 'hsl(var(--success) / 0.18)',
  removedGutterBackground: 'hsl(var(--destructive) / 0.18)',
}

export default function ReviewFileDiff({ oldText, newText }: { oldText: string; newText: string }) {
  return <ReactDiffViewer oldValue={oldText} newValue={newText} compareMethod={DiffMethod.LINES}
    disableWordDiff splitView={false} showDiffOnly hideSummary
    styles={{ variables: { light: palette, dark: palette }, line: { fontSize: '12px' } }} />
}
