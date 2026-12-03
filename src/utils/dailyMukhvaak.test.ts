import test from 'node:test';
import assert from 'node:assert/strict';
import { GURBANI_CORPUS } from '../data/gurbaniCorpus';
import { NITNEM_AND_COLLECTIONS } from '../data/nitnemBaanis';
import { SAMPARDAI_POTHIS } from '../data/sampardaiPothis';
import {
  getDefaultMukhvaakSession,
  getTimeOfDayNitnem,
  resolveDailyMukhvaak,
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

test('resolveDailyMukhvaak resolves Hazur Sahib references for SGGSJ/SGDGSJ and offline Draw Mukhvaak for SGSGSJ', () => {
  const sggsMorning = resolveDailyMukhvaak('sggs', 'morning', '2026-06-10', GURBANI_CORPUS);
  assert.equal(sggsMorning.granth, 'sggs');
  assert.equal(sggsMorning.shabad.granth, 'sggs');
  assert.equal(sggsMorning.isHazurSahibReference, true);
  assert.equal(sggsMorning.canDrawOffline, false);
  assert.ok(sggsMorning.sourceLabel.includes('Hazur Sahib'));

  const dasamEvening = resolveDailyMukhvaak('dasam', 'evening', '2026-06-10', GURBANI_CORPUS);
  assert.equal(dasamEvening.granth, 'dasam');
  assert.equal(dasamEvening.shabad.granth, 'dasam');
  assert.equal(dasamEvening.isHazurSahibReference, true);
  assert.ok(dasamEvening.sourceLabel.includes('Evening'));

  const sarblohA = resolveDailyMukhvaak('sarbloh', 'morning', '2026-06-10', GURBANI_CORPUS, 0);
  const sarblohSame = resolveDailyMukhvaak('sarbloh', 'morning', '2026-06-10', GURBANI_CORPUS, 0);
  const sarblohDrawn = resolveDailyMukhvaak('sarbloh', 'morning', '2026-06-10', GURBANI_CORPUS, 1);

  assert.equal(sarblohA.shabad.id, sarblohSame.shabad.id);
  assert.equal(sarblohA.sourceLabel, 'Daily Mukhvaak (Pothi Corpus)');
  assert.equal(sarblohA.isHazurSahibReference, false);
  assert.equal(sarblohA.canDrawOffline, true);
  assert.equal(sarblohA.shabad.granth, 'sarbloh');
  assert.notEqual(sarblohA.shabad.id, sarblohDrawn.shabad.id);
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
