import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  SpellZones3DManager,
  computeZoneChoreography,
  generateOrganicOffsets
} from './spellZones3d';

test('generateOrganicOffsets distributes points organically inside radius without forming a single ring', () => {
  const pts = generateOrganicOffsets(101, 16, 0.08, 0.88, 0.14);
  assert.equal(pts.length, 16);

  const radii = pts.map((p) => Math.hypot(p.x, p.z));
  const minR = Math.min(...radii);
  const maxR = Math.max(...radii);

  assert.ok(minR >= 0.079 && maxR <= 0.89, `expected radii in [0.08, 0.88], got [${minR}, ${maxR}]`);
  assert.ok(maxR - minR > 0.35, `expected varied radial spread rather than a circle, got spread=${maxR - minR}`);

  // Deterministic output for identical seed
  const ptsAgain = generateOrganicOffsets(101, 16, 0.08, 0.88, 0.14);
  assert.deepEqual(ptsAgain, pts);
});

test('computeZoneChoreography transitions cleanly from activation to active to disappearing', () => {
  const act = computeZoneChoreography('freeze', 0.15, 4.0);
  assert.equal(act.phase, 'activation');
  assert.ok(act.activationProgress > 0 && act.activationProgress < 1);
  assert.equal(act.crackProgress, 0);

  const mid = computeZoneChoreography('rage', 2.0, 4.5);
  assert.equal(mid.phase, 'active');
  assert.equal(mid.activeFade, 1);
  assert.equal(mid.crackProgress, 0);

  const dis = computeZoneChoreography('poison', 7.75, 8.0);
  assert.equal(dis.phase, 'disappearing');
  assert.ok(dis.crackProgress > 0.5 && dis.crackProgress <= 1);
  assert.ok(dis.fadeOut < 0.5);
});

test('SpellZones3DManager handles simultaneous Freeze, Rage, and Poison lifecycles without leaks', () => {
  const scene = new THREE.Scene();
  const mgr = new SpellZones3DManager(true);
  mgr.attachToScene(scene, true);

  // Only the 4 shared InstancedMeshes should be in the scene initially
  assert.equal(scene.children.length, 4);
  assert.equal(mgr.getActiveZoneCount(), 0);
  assert.equal(mgr.hasActive(), false);

  // Activation frame with all 3 buff types overlapping
  mgr.sync(
    [
      { id: 1, kind: 'freeze', team: 'blue', x: 140, y: 280, radius: 75, elapsed: 0.05, duration: 4.0 },
      { id: 2, kind: 'rage', team: 'blue', x: 180, y: 310, radius: 75, elapsed: 0.05, duration: 5.5 },
      { id: 3, kind: 'poison', team: 'red', x: 210, y: 260, radius: 82, elapsed: 0.05, duration: 8.0 }
    ],
    0.05,
    1.0
  );

  assert.equal(mgr.getActiveZoneCount(), 3);
  assert.equal(mgr.hasActive(), true);
  assert.equal(scene.children.length, 7); // 4 InstancedMeshes + 3 zone Groups

  // Active phase steps generate particles (bubbles, shards, sparkles, vapors)
  for (let s = 0; s < 10; s++) {
    mgr.sync(
      [
        { id: 1, kind: 'freeze', team: 'blue', x: 140, y: 280, radius: 75, elapsed: 0.6 + s * 0.1, duration: 4.0 },
        { id: 2, kind: 'rage', team: 'blue', x: 180, y: 310, radius: 75, elapsed: 0.6 + s * 0.1, duration: 5.5 },
        { id: 3, kind: 'poison', team: 'red', x: 210, y: 260, radius: 82, elapsed: 0.6 + s * 0.1, duration: 8.0 }
      ],
      0.1,
      1.5 + s * 0.1
    );
  }
  const counts = mgr.getActiveParticleCounts();
  assert.ok(counts.shards > 0, 'expected pooled shards (freeze snow / rage motes)');
  assert.ok(counts.bubbles > 0, 'expected pooled poison bubbles');
  assert.ok(counts.sparkles > 0, 'expected pooled sparkles');
  assert.ok(counts.vapors > 0, 'expected pooled vapors');

  // Disappearing phase triggers crystal shattering & gradual dissolution
  mgr.sync(
    [
      { id: 1, kind: 'freeze', team: 'blue', x: 140, y: 280, radius: 75, elapsed: 3.78, duration: 4.0 },
      { id: 2, kind: 'rage', team: 'blue', x: 180, y: 310, radius: 75, elapsed: 5.3, duration: 5.5 },
      { id: 3, kind: 'poison', team: 'red', x: 210, y: 260, radius: 82, elapsed: 7.75, duration: 8.0 }
    ],
    0.05,
    4.5
  );
  assert.equal(mgr.getActiveZoneCount(), 3);

  // Zones expire from sim.zones -> removed from scene cleanly
  mgr.sync([], 0.05, 5.0);
  assert.equal(mgr.getActiveZoneCount(), 0);
  assert.equal(scene.children.length, 4);

  // Advance time so all pooled particles drain cleanly (including bubble pop droplets)
  for (let i = 0; i < 40; i++) {
    mgr.sync([], 0.08, 5.1 + i * 0.08);
  }
  assert.equal(mgr.hasActive(), false);

  // Repeated spawn/expire cycles leave zero leaked objects
  for (let cycle = 0; cycle < 6; cycle++) {
    mgr.sync(
      [{ id: 100 + cycle, kind: 'freeze', team: 'blue', x: 180, y: 320, radius: 75, elapsed: 0.2, duration: 4.0 }],
      0.05,
      10 + cycle
    );
    mgr.sync([], 0.05, 10.5 + cycle);
  }
  assert.equal(mgr.getActiveZoneCount(), 0);
  assert.equal(scene.children.length, 4);

  // Unit Rage empowerment particles work and decay cleanly
  mgr.emitUnitRageParticles(180, 0, 320, 0, -1, 24, true);
  assert.equal(mgr.hasActive(), true);
  for (let i = 0; i < 15; i++) {
    mgr.sync([], 0.08, 20 + i * 0.08);
  }
  assert.equal(mgr.hasActive(), false);

  mgr.dispose();
  assert.equal(scene.children.length, 0);
});
