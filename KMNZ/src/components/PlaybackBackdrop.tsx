import type { MusicEntry } from '../data/music'
import { getMusicMetadata } from '../data/musicMetadata'
import MusicCover from './MusicCover'

export default function PlaybackBackdrop({ entry }: { entry: MusicEntry | null }) {
  if (!entry || entry.platform === 'youtube') return null
  return <div className={'playback-backdrop playback-backdrop-' + entry.platform} aria-hidden="true">
    <div className="playback-backdrop-art" key={entry.id}>
      <MusicCover entry={entry} metadata={getMusicMetadata(entry)} />
    </div>
  </div>
}
