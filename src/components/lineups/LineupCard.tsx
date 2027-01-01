import { notify } from '../common/ToastRegion';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Plus,
  Radio,
  Headphones,
  CalendarDays,
  Crown,
  Copy,
  Printer,
  Pencil,
  Trash2,
  CheckCircle2,
  Share2,
  Ban,
  RotateCcw,
  Ellipsis,
  Play,
  Sun,
  Moon,
  Music2,
  X,
  FileMusic,
} from 'lucide-react';
import { useWorship } from '../../context/WorshipContext';
import type { ServiceLineup } from '../../types';
import { LeaderNames, SongLead } from '../common/RoleIdentity';
import type { getLineupSchedule } from '../../utils/serviceSchedule';
import { formatDisplayTime } from '../../utils/timeFormat';
import { songSections, youtubeThumbnailUrl, youtubeVideoId } from '../../utils/lineupCard';
import './lineup-cards.css';

function TrackPlayButton({
  title,
  videoId,
  onPlay,
}: {
  title: string;
  videoId: string;
  onPlay: () => void;
}) {
  const thumbUrl = youtubeThumbnailUrl('https://www.youtube.com/watch?v=' + videoId);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [videoId]);

  if (!thumbUrl || failed) {
    return (
      <button
        className="set-play"
        aria-label={'Play ' + title + ' on YouTube'}
        onClick={onPlay}
      >
        <Play fill="currentColor" aria-hidden="true" /> Play
      </button>
    );
  }

  return (
    <button
      className="set-play set-thumb"
      aria-label={'Play ' + title + ' on YouTube'}
      title={'Play ' + title + ' on YouTube'}
      onClick={onPlay}
    >
      <img
        src={thumbUrl}
        alt=""
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
      />
      <span className="set-thumb-play" aria-hidden="true">
        <Play fill="currentColor" />
      </span>
    </button>
  );
}

type Entry = ReturnType<typeof getLineupSchedule>[number];

export function LineupCard({
  entry,
  next,
  onEdit,
  onPrint,
  onShare,
  children,
}: {
  entry: Pick<Entry, 'lineup' | 'status' | 'startDate'>;
  next: boolean;
  onEdit: () => void;
  onPrint?: () => void;
  onShare: (lineup: ServiceLineup) => void;
  children?: ReactNode;
}) {
  const { lineup, status, startDate } = entry;
  const {
    songs,
    playVideo,
    setActiveModule,
    setActiveLineupId,
    setPracticeSongId,
    openChords,
    duplicateLineup,
    deleteLineup,
    cancelLineup,
    completeLineup,
    publishLineup,
  } = useWorship();
  const menu = useRef<HTMLDialogElement>(null);
  const total = lineup.songs?.length || 0;
  const playable = lineup.songs?.find((item) => songs.some((song) => song.id === item.song_id));
  const featured = next || status === 'ongoing';
  const share = () =>
    onShare({
      ...lineup,
      songs: (lineup.songs || []).map((item) => {
        const original = songs.find((s) => s.id === item.song_id);
        return {
          ...item,
          artist: item.artist || original?.artist || '',
          youtube_url: item.youtube_url ?? original?.youtube_url,
        };
      }),
    });
  const action = (callback: () => void) => () => {
    menu.current?.close();
    callback();
  };
  return (
    <article id={'service-' + lineup.id} tabIndex={-1} aria-label={lineup.title}
      className={'set-card' + (featured ? ' is-featured' : '')}>
      <header>
        <div>
          <div className="set-eyebrow">
            <span className={'set-state ' + status}>{next ? 'Next up' : status}</span>
            <span>{total} {total === 1 ? 'song' : 'songs'}</span>
          </div>
          <h2>{lineup.title}</h2>
        </div>
        {onPrint ? (
          <button
            className="set-more"
            aria-label={'Actions for ' + lineup.title}
            aria-haspopup="dialog"
            onClick={() => menu.current?.showModal()}
          >
            <Ellipsis />
          </button>
        ) : (
          <button className="set-edit" onClick={onEdit} aria-label={'Edit ' + lineup.title}>
            <Pencil />
            Edit
          </button>
        )}
      </header>
      <div className="set-meta">
        <CalendarDays />
        <span>
          {lineup.service_date
            ? startDate.toLocaleDateString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })
            : 'Date pending'}
          {lineup.service_time && '  ·  ' + formatDisplayTime(lineup.service_time)}
        </span>
      </div>
      <div className="set-meta set-lead">
        <Crown />
        <span>
          <span className="sr-only">Worship leader </span>
          <LeaderNames lineup={lineup} fallback="Leader pending" />
        </span>
      </div>
      {children}
      {songSections(lineup.songs).map(({ category, songs: items, offset }) => {
        const Icon = category === 'JOYFUL' ? Sun : category === 'SOLEMN' ? Moon : Music2;
        return (
          <section key={offset} className="set-section">
            <h3 className={category === 'SOLEMN' ? 'solemn' : ''}>
              <Icon />
              {category}
            </h3>
            {items.map((item, i) => {
              const original = songs.find((s) => s.id === item.song_id);
              const video = youtubeVideoId(item.youtube_url ?? original?.youtube_url);
              const artist = item.artist || original?.artist;
              const key = item.selected_key || item.original_key || original?.original_key || '—';
              return (
                <div className={'set-track' + (video ? ' has-thumb' : '')} key={item.id || i}>
                  <details>
                    <summary>
                      <span className="set-num">{String(offset + i + 1).padStart(2, '0')}</span>
                      <span className="set-title">
                        {item.title}
                        {artist && <small>{artist}</small>}
                      </span>
                      <span className="set-key">
                        <span className="sr-only">Key </span>
                        {key}
                      </span>
                    </summary>
                    <div className="set-info">
                      <div>
                        Lead · <SongLead song={item} lineup={lineup} />
                      </div>
                      {item.original_key && <div>Original key · {item.original_key}</div>}
                      {original?.tempo_bpm && <div>{original.tempo_bpm} BPM</div>}
                      {item.notes && <p>{item.notes}</p>}
                      {original && (original.chords || original.lyrics) && (
                        <button onClick={() => openChords(original)}>
                          <FileMusic />
                          Lyrics &amp; chords
                        </button>
                      )}
                    </div>
                  </details>
                  {video && (
                    <TrackPlayButton
                      title={item.title}
                      videoId={video}
                      onPlay={() => playVideo(item.title, 'https://www.youtube.com/watch?v=' + video)}
                    />
                  )}
                </div>
              );
            })}
          </section>
        );
      })}
      {!total && (
        <button className="set-empty" onClick={onEdit}>
          <Plus /> Add songs
        </button>
      )}
      <footer>
        {playable && (
          <button
            title={'Practice ' + playable.title}
            onClick={() => {
              setPracticeSongId(playable.song_id);
              setActiveModule('practice');
            }}
          >
            <Headphones />
            Practice
          </button>
        )}
        {total > 0 && (status === 'ongoing' || status === 'upcoming') && (
          <button
            className="set-live"
            onClick={() => {
              setActiveLineupId(lineup.id);
              setActiveModule('live');
            }}
          >
            <Radio />
            Live<span className="sr-only"> Worship</span>
          </button>
        )}
        <button onClick={share}>
          <Share2 /> Share
        </button>
      </footer>
      {onPrint && (
        <dialog
          className="set-menu"
          ref={menu}
          aria-label="Lineup actions"
          onClick={(e) => {
            if (e.target === menu.current) menu.current.close();
          }}
        >
          <div>
            <header>
              <h2>{lineup.title}</h2>
              <button aria-label="Close actions" onClick={() => menu.current?.close()}>
                <X />
              </button>
            </header>
            <button onClick={action(onEdit)}>
              <Pencil />
              Edit lineup
            </button>
            <button
              onClick={action(() => {
                duplicateLineup(lineup.id);
                notify('Copy saved in Drafts.', 'success');
              })}
            >
              <Copy />
              Duplicate
            </button>
            <button onClick={action(share)}>
              <Share2 />
              Share lineup
            </button>
            <button onClick={action(onPrint)}>
              <Printer />
              Print setlist
            </button>
            {status !== 'completed' && status !== 'cancelled' && (
              <button
                onClick={action(() => {
                  if (window.confirm('Mark “' + lineup.title + '” as completed?')) completeLineup(lineup.id);
                })}
              >
                <CheckCircle2 />
                Mark completed
              </button>
            )}
            {status === 'cancelled' ? (
              <button onClick={action(() => publishLineup(lineup.id))}>
                <RotateCcw />
                Re-publish
              </button>
            ) : (
              <button
                onClick={action(() => {
                  if (window.confirm('Cancel “' + lineup.title + '”?')) cancelLineup(lineup.id);
                })}
              >
                <Ban />
                Cancel service
              </button>
            )}
            <button
              className="danger"
              onClick={action(() => {
                if (window.confirm('Delete “' + lineup.title + '”? This cannot be undone.'))
                  deleteLineup(lineup.id);
              })}
            >
              <Trash2 />
              Delete lineup
            </button>
          </div>
        </dialog>
      )}
    </article>
  );
}
