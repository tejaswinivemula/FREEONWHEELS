import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPipelineStages,
  FEATURE_PILLAR_GROUPS,
  HACKATHON_DEMO_STEPS,
  MATCHING_WEIGHTS,
  ROLE_DIRECTORY,
} from './architecture';

test('MATCHING_WEIGHTS sum to exactly 100%', () => {
  const sum = MATCHING_WEIGHTS.reduce((acc, item) => acc + item.weightPct, 0);
  assert.equal(sum, 100);
});

test('FEATURE_PILLAR_GROUPS cover matching, safety, and impact pillars with 9 complete feature entries', () => {
  assert.equal(FEATURE_PILLAR_GROUPS.length, 3);
  const totalFeatures = FEATURE_PILLAR_GROUPS.reduce((acc, group) => acc + group.features.length, 0);
  assert.equal(totalFeatures, 9);
  for (const group of FEATURE_PILLAR_GROUPS) {
    for (const feat of group.features) {
      assert.ok(feat.imageUrl.startsWith('/src/assets/images/'));
      assert.ok(feat.title.length > 0 && feat.description.length > 0);
    }
  }
});

test('ROLE_DIRECTORY covers 4 core role consoles and 3 dedicated feature dashboards', () => {
  assert.deepEqual(
    ROLE_DIRECTORY.filter((r) => r.group === 'core').map((r) => r.view),
    ['donor', 'rider', 'ngo', 'admin']
  );
  assert.deepEqual(
    ROLE_DIRECTORY.filter((r) => r.group === 'feature').map((r) => r.view),
    ['safety', 'takeaway', 'impact']
  );
  assert.equal(HACKATHON_DEMO_STEPS.length, 5);
  assert.equal(HACKATHON_DEMO_STEPS[0].targetView, 'donor');
  assert.equal(HACKATHON_DEMO_STEPS[1].targetView, 'takeaway');
  assert.equal(HACKATHON_DEMO_STEPS[2].targetView, 'safety');
  assert.equal(HACKATHON_DEMO_STEPS[4].targetView, 'impact');
});

test('buildPipelineStages formats live counts across all 7 dashboards', () => {
  const stages = buildPipelineStages({
    activeDonationsCount: 3,
    pendingOffersCount: 2,
    acceptingSheltersCount: 4,
    deliveredDonationsCount: 5,
    openQualityGapsCount: 1,
    takeawayFormatsCount: 4,
    compostPartnersCount: 2,
  });
  assert.equal(stages.length, 7);
  assert.equal(stages[0].metricText, '3 active');
  assert.equal(stages[1].metricText, '2 pings');
  assert.equal(stages[2].metricText, '4 open');
  assert.equal(stages[3].metricText, '5 done');
  assert.equal(stages[4].metricText, '1 open');
  assert.equal(stages[5].metricText, '4 ranked');
  assert.equal(stages[6].metricText, '2 hubs');
});
