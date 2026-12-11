import test from 'node:test';
import assert from 'node:assert/strict';
import { GURBANI_CORPUS } from '../data/gurbaniCorpus';
import { NITNEM_AND_COLLECTIONS } from '../data/nitnemBaanis';
import { SAMPARDAI_POTHIS } from '../data/sampardaiPothis';
import {
  getDefaultMukhvaakSession,
  getTimeOfDayNitnem,
  hashDateSeed,
} from './dailyMukhvaak';

test('getTimeOfDayNitnem selects Japneesan at Amrit Vela, Rehras Sahib in evening, Kirtan Sohila at night', () => {
  const amritVela = new Date(2026, 5, 10, 5, 30);
  const evening = new Date(2026, 5, 10, 18, 15);
  const night = new Date(2026, 5, 10, 22, 0);
  const lateNight = new Date(2026, 5, 10, 1, 30);

  assert.equal(getTimeOfDayNitnem(amritVela).baaniId, 'japji-sahib');
  assert.equal(getTimeOfDayNitnem(amritVela).nameEnglish, 'Japneesan');
  assert.equal(getTimeOfDayNitnem(amritVela).nameGurmukhi, 'ਜਪੁਨੀਸਾਣੁ');

  assert.equal(getTimeOfDayNitnem(evening).baaniId, 'rehras-sahib');
  assert.equal(getTimeOfDayNitnem(evening).nameEnglish, 'Rehras Sahib');

  assert.equal(getTimeOfDayNitnem(night).baaniId, 'kirtan-sohila');
  assert.equal(getTimeOfDayNitnem(lateNight).baaniId, 'kirtan-sohila');
});

test('getDefaultMukhvaakSession switches cleanly at 16:00 local time', () => {
  assert.equal(getDefaultMukhvaakSession(new Date(2026, 5, 10, 9, 0)), 'morning');
  assert.equal(getDefaultMukhvaakSession(new Date(2026, 5, 10, 16, 0)), 'evening');
  assert.equal(getDefaultMukhvaakSession(new Date(2026, 5, 10, 21, 0)), 'evening');
});

test('hashDateSeed is deterministic per date/session for offline Mukhvaak draw', () => {
  assert.equal(hashDateSeed('2026-06-10', 'mukhvaak:sarbloh:morning'), hashDateSeed('2026-06-10', 'mukhvaak:sarbloh:morning'));
  assert.notEqual(hashDateSeed('2026-06-10', 'mukhvaak:sarbloh:morning'), hashDateSeed('2026-06-11', 'mukhvaak:sarbloh:morning'));
});

test('Corpus enforces 29 Banis, 15 Sampardai Pothis, Japneesan naming, and zero Hukamnama regressions', () => {
  assert.equal(NITNEM_AND_COLLECTIONS.length, 29);
  assert.equal(NITNEM_AND_COLLECTIONS.filter((b) => b.category === 'nitnem').length, 9);
  assert.equal(NITNEM_AND_COLLECTIONS.filter((b) => b.category === 'additional').length, 20);
  assert.equal(SAMPARDAI_POTHIS.length, 15);

  const japneesan = NITNEM_AND_COLLECTIONS.find((b) => b.id === 'japji-sahib');
  assert.ok(japneesan);
  assert.equal(japneesan.nameEnglish, 'Japneesan');
  assert.equal(japneesan.nameGurmukhi, 'ਜਪੁਨੀਸਾਣੁ');

  const serializedData = JSON.stringify({
    corpus: GURBANI_CORPUS,
    baanis: NITNEM_AND_COLLECTIONS,
    pothis: SAMPARDAI_POTHIS,
  });
  assert.equal(/japji\s*sahib/i.test(serializedData), false);
  assert.equal(/hukamn[a]?ma|hukamnana/i.test(serializedData), false);
});
