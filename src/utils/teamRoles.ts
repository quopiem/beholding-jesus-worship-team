import type { TeamMember } from '../types';

export type TeamRoleGroup = 'leader' | 'vocalist' | 'musician' | 'tech';

export interface MinistryRoleOption {
  value: string;
  label: string;
  group: TeamRoleGroup;
  defaultInstrument: string;
  isVocalRole: boolean;
}

export const MINISTRY_ROLE_OPTIONS: MinistryRoleOption[] = [
  {
    value: 'Worship Leader',
    label: 'Worship Leader',
    group: 'leader',
    defaultInstrument: 'Vocals',
    isVocalRole: true,
  },
  {
    value: 'Worship Team Vocalist',
    label: 'Vocalist',
    group: 'vocalist',
    defaultInstrument: 'Vocals',
    isVocalRole: true,
  },
  {
    value: 'Acoustic Guitarist',
    label: 'Acoustic Guitar',
    group: 'musician',
    defaultInstrument: 'Acoustic Guitar',
    isVocalRole: false,
  },
  {
    value: 'Keyboardist / Pianist',
    label: 'Keys / Piano',
    group: 'musician',
    defaultInstrument: 'Keys / Piano',
    isVocalRole: false,
  },
  {
    value: 'Electric Guitarist',
    label: 'Electric Guitar',
    group: 'musician',
    defaultInstrument: 'Electric Guitar',
    isVocalRole: false,
  },
  {
    value: 'Bass Guitarist',
    label: 'Bass',
    group: 'musician',
    defaultInstrument: 'Bass Guitar',
    isVocalRole: false,
  },
  {
    value: 'Drummer',
    label: 'Drums',
    group: 'musician',
    defaultInstrument: 'Drums',
    isVocalRole: false,
  },
  {
    value: 'Media',
    label: 'Media',
    group: 'tech',
    defaultInstrument: 'Media',
    isVocalRole: false,
  },
  {
    value: 'Sound & Multimedia',
    label: 'Sound & Multimedia',
    group: 'tech',
    defaultInstrument: 'Sound / Tech',
    isVocalRole: false,
  },
];

export const VOCAL_RANGES: Array<Exclude<TeamMember['vocal_range'], 'Instrumentalist'>> = [
  'Soprano',
  'Mezzo-Soprano',
  'Alto',
  'Tenor',
  'Baritone',
  'Bass',
];

export function isVocalRoleTitle(roleTitle?: string): boolean {
  const norm = (roleTitle || '').trim().toLowerCase();
  if (!norm) return true;
  if (norm === 'worship leader' || norm === 'worship team vocalist' || norm.includes('vocal')) {
    return true;
  }
  const matched = MINISTRY_ROLE_OPTIONS.find((opt) => opt.value.toLowerCase() === norm);
  if (matched) return matched.isVocalRole;
  return norm.includes('leader') || norm.includes('head') || norm.includes('director');
}

export function deriveInstrumentForRole(roleTitle?: string, explicitInstrument?: string): string {
  const trimmed = (explicitInstrument || '').trim();
  const normRole = (roleTitle || '').trim().toLowerCase();
  const matched = MINISTRY_ROLE_OPTIONS.find((opt) => opt.value.toLowerCase() === normRole);

  if (matched) {
    // If registration defaulted instrument to 'Vocals' for a non-vocal instrument role, derive the true instrument
    if (!matched.isVocalRole && (!trimmed || trimmed.toLowerCase() === 'vocals')) {
      return matched.defaultInstrument;
    }
    if (trimmed) return trimmed;
    return matched.defaultInstrument;
  }

  return trimmed || 'Vocals';
}

export function deriveVocalRangeForRole(
  roleTitle?: string,
  requestedRange?: TeamMember['vocal_range']
): TeamMember['vocal_range'] {
  if (!isVocalRoleTitle(roleTitle) && (!requestedRange || requestedRange === 'Instrumentalist')) {
    return 'Instrumentalist';
  }
  if (requestedRange) return requestedRange;
  return isVocalRoleTitle(roleTitle) ? 'Alto' : 'Instrumentalist';
}

export function classifyMemberGroup(member: Pick<TeamMember, 'role_title' | 'vocal_range' | 'instrument'>): TeamRoleGroup {
  const role = (member.role_title || '').toLowerCase();
  const inst = (member.instrument || '').toLowerCase();

  if (
    role.includes('sound') ||
    role.includes('media') ||
    role.includes('tech') ||
    role.includes('audio') ||
    inst.includes('sound') ||
    inst.includes('tech')
  ) {
    return 'tech';
  }

  if (
    role.includes('worship leader') ||
    role.includes('ministry head') ||
    role.includes('music director')
  ) {
    return 'leader';
  }

  if (
    member.vocal_range === 'Instrumentalist' ||
    role.includes('guitar') ||
    role.includes('drum') ||
    role.includes('bass') ||
    role.includes('key') ||
    role.includes('piano') ||
    role.includes('musician') ||
    role.includes('instrument')
  ) {
    return 'musician';
  }

  return 'vocalist';
}

export const TEAM_GROUP_META: Record<
  TeamRoleGroup,
  { title: string; subtitle: string; badgeLabel: string }
> = {
  leader: {
    title: 'Worship Leaders',
    subtitle: 'Leading Sunday worship sets & guiding the team',
    badgeLabel: 'Worship Leader',
  },
  vocalist: {
    title: 'Vocalists',
    subtitle: 'Praise & harmony team across vocal ranges',
    badgeLabel: 'Vocalist',
  },
  musician: {
    title: 'Band & Instrumentalists',
    subtitle: 'Guitars, keys, bass & drums anchoring the worship sound',
    badgeLabel: 'Band',
  },
  tech: {
    title: 'Media & Production',
    subtitle: 'Media, lyrics projection, audio mix & production support',
    badgeLabel: 'Media & Tech',
  },
};
