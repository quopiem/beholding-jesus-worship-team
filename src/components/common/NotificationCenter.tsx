import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  CalendarDays,
  CheckCheck,
  ChevronRight,
  ListMusic,
  Music2,
  Settings,
  Smartphone,
  X,
} from 'lucide-react';
import { useWorship } from '../../context/WorshipContext';
import type { NotificationItem } from '../../types';
import { noticeDate, noticeTime, noticeMessage } from '../../utils/notifications';
import { Verified } from './RoleIdentity';
import './notifications.css';

const categories = {
  lineup: { icon: ListMusic, module: 'lineups' },
  song: { icon: Music2, module: 'songs' },
  rehearsal: { icon: CalendarDays, module: 'rehearsals' },
} as const;

type Props = { onClose: () => void; onOpenSettings: () => void };

export function NotificationCenter({ onClose, onOpenSettings }: Props) {
  const panel = useRef<HTMLDialogElement>(null);
  const [unread, setUnread] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const {
    notifications,
    unreadNotifCount,
    markNotifRead,
    markAllNotifsRead,
    setActiveModule,
    setNotificationTarget,
    songs,
    lineups,
    rehearsals,
  } = useWorship();

  useEffect(() => {
    const dialog = panel.current!;
    const place = () => {
      const anchor = dialog.previousElementSibling?.getBoundingClientRect();
      if (anchor) {
        dialog.style.setProperty('--bell-right', Math.max(14, window.innerWidth - anchor.right) + 'px');
        dialog.style.setProperty('--bell-top', anchor.bottom + 12 + 'px');
      }
    };
    place();
    dialog.showModal();
    dialog.querySelector('h2')?.focus({ preventScroll: true });
    const refresh = () => setNow(new Date());
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener('focus', refresh);
    window.addEventListener('resize', place);
    return () => {
      dialog.close();
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('resize', place);
    };
  }, []);

  function open(item: NotificationItem) {
    const records = { song: songs, lineup: lineups, rehearsal: rehearsals }[item.type];
    const target = records.find((record) =>
      item.target_id
        ? record.id === item.target_id
        : item.type === 'lineup' && item.id.startsWith('lineup-' + record.id + '-pub-'),
    );
    if (!item.is_read) markNotifRead(item.id);
    setNotificationTarget(target?.id);
    setActiveModule(categories[item.type].module);
    onClose();
  }

  const groups = new Map<string, { item: NotificationItem; label: string; full: string }[]>();
  for (const item of notifications) {
    if (unread && item.is_read) continue;
    const { group, label, full } = noticeDate(noticeTime(item), now);
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group)!.push({ item, label, full });
  }

  return (
    <dialog
      className="bell-panel"
      ref={panel}
      aria-labelledby="bell-title"
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bell-content">
        <div className="bell-head">
          <h2 id="bell-title" tabIndex={-1} style={{ outline: 'none' }}>
            Notifications
          </h2>
          <button aria-label="Close notifications" onClick={onClose}>
            <X size={19} />
          </button>
        </div>
        <div className="bell-tools">
          <div role="group" aria-label="Filter notifications">
            <button aria-pressed={!unread} onClick={() => setUnread(false)}>
              All
            </button>
            <button aria-pressed={unread} onClick={() => setUnread(true)}>
              Unread <span>{unreadNotifCount}</span>
            </button>
          </div>
          {unreadNotifCount > 0 && (
            <button className="bell-read" onClick={markAllNotifsRead}>
              <CheckCheck size={16} /> Mark all read
            </button>
          )}
        </div>
        <div className="bell-list" key={String(unread)}>
          {!groups.size && (
            <div className="bell-empty" role="status">
              {unread ? <CheckCheck size={25} /> : <Bell size={24} />}
              <strong>{unread ? 'You’re all caught up' : 'No notifications yet'}</strong>
              <p>
                {unread
                  ? 'Switch to All to see past updates.'
                  : 'Updates about lineups, songs and rehearsals will appear here.'}
              </p>
            </div>
          )}
          {[...groups].map(([group, rows]) => (
            <section key={group}>
              <h3>{group}</h3>
              {rows.map(({ item, label, full }) => {
                const Icon = categories[item.type].icon;
                return (
                  <button
                    key={item.id}
                    className="bell-row"
                    data-unread={!item.is_read}
                    onClick={() => open(item)}
                  >
                    <span className={'bell-icon bell-' + item.type}>
                      <Icon size={18} />
                    </span>
                    <span className="bell-copy">
                      <span className="bell-title">
                        <strong>
                          {item.title} <Verified id={item.actor_id} />
                        </strong>
                        {!item.is_read && <span className="bell-dot" role="img" aria-label="Unread" />}
                      </span>
                      <span>{noticeMessage(item)}</span>
                      {label && (
                        <time
                          title={full}
                          aria-label={full}
                          dateTime={new Date(noticeTime(item)).toISOString()}
                        >
                          {label}
                        </time>
                      )}
                    </span>
                    <ChevronRight size={15} />
                  </button>
                );
              })}
            </section>
          ))}
        </div>
        <button className="bell-settings" onClick={onOpenSettings}>
          <Smartphone size={17} /> Phone alert settings <Settings size={16} />
        </button>
      </div>
    </dialog>
  );
}
