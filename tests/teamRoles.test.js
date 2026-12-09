import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MINISTRY_ROLE_OPTIONS,
  classifyMemberGroup,
  deriveInstrumentForRole,
  deriveVocalRangeForRole,
  isVocalRoleTitle
} from '../src/utils/teamRoles.ts';

test('Team Roles: Derives accurate instrument and vocal range for every registration role', () => {
  assert.equal(isVocalRoleTitle('Worship Leader'), true);
  assert.equal(isVocalRoleTitle('Worship Team Vocalist'), true);
  assert.equal(isVocalRoleTitle('Acoustic Guitarist'), false);
  assert.equal(isVocalRoleTitle('Drummer'), false);
  assert.equal(isVocalRoleTitle('Sound & Multimedia'), false);

  // When registering as Acoustic Guitarist while default instrument was still 'Vocals'
  assert.equal(deriveInstrumentForRole('Acoustic Guitarist', 'Vocals'), 'Acoustic Guitar');
  assert.equal(deriveVocalRangeForRole('Acoustic Guitarist'), 'Instrumentalist');

  assert.equal(deriveInstrumentForRole('Keyboardist / Pianist', 'Vocals'), 'Keys / Piano');
  assert.equal(deriveInstrumentForRole('Drummer'), 'Drums');
  assert.equal(deriveInstrumentForRole('Bass Guitarist'), 'Bass Guitar');
  assert.equal(deriveInstrumentForRole('Media', 'Vocals'), 'Media');
  assert.equal(deriveVocalRangeForRole('Media'), 'Instrumentalist');
  assert.equal(deriveInstrumentForRole('Sound & Multimedia'), 'Sound / Tech');

  // Vocal roles preserve selected vocal range
  assert.equal(deriveVocalRangeForRole('Worship Leader', 'Tenor'), 'Tenor');
  assert.equal(deriveInstrumentForRole('Worship Team Vocalist'), 'Vocals');
});

test('Team Roles: Classifies members cleanly into organized aesthetic groups', () => {
  assert.equal(
    classifyMemberGroup({ role_title: 'Worship Leader', vocal_range: 'Alto', instrument: 'Vocals' }),
    'leader'
  );
  assert.equal(
    classifyMemberGroup({ role_title: 'Worship Team Vocalist', vocal_range: 'Soprano', instrument: 'Vocals' }),
    'vocalist'
  );
  assert.equal(
    classifyMemberGroup({ role_title: 'Acoustic Guitarist', vocal_range: 'Instrumentalist', instrument: 'Acoustic Guitar' }),
    'musician'
  );
  assert.equal(
    classifyMemberGroup({ role_title: 'Drummer', vocal_range: 'Instrumentalist', instrument: 'Drums' }),
    'musician'
  );
  assert.equal(
    classifyMemberGroup({ role_title: 'Media', vocal_range: 'Instrumentalist', instrument: 'Media' }),
    'tech'
  );
  assert.equal(
    classifyMemberGroup({ role_title: 'Sound & Multimedia', vocal_range: 'Instrumentalist', instrument: 'Sound / Tech' }),
    'tech'
  );
  assert.ok(MINISTRY_ROLE_OPTIONS.some((o) => o.value === 'Media'));
});

test('Team Roles: All MINISTRY_ROLE_OPTIONS map to non-empty defaults', () => {
  for (const opt of MINISTRY_ROLE_OPTIONS) {
    assert.ok(opt.value.length > 0);
    assert.ok(opt.label.length > 0);
    assert.ok(opt.defaultInstrument.length > 0);
  }
});
