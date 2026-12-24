/**
 * Unified Multi-Screen Synced KML Timeline (`<TimeStamp>`, `<TimeSpan>`, `<gx:Track>`)
 * & Tour Playlist (`<gx:Tour>`, `<gx:Playlist>`, `<gx:FlyTo>`, `<gx:Wait>`,
 * `<gx:AnimatedUpdate>`, `<gx:SoundCue>`) Playback Engine.
 *
 * Only the authoritative screen advances clocks & broadcasts state/camera updates;
 * all N screens evaluate the exact same timeline moment, progressive track trail,
 * and animated 3D COLLADA model transforms in lockstep!
 */

function computeBearingDeg(lng1, lat1, lng2, lat2) {
  const rad = Math.PI / 180;
  const p1 = lat1 * rad;
  const p2 = lat2 * rad;
  const dl = (lng2 - lng1) * rad;
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function lerpAngleDeg(a, b, f) {
  const diff = ((((b - a) % 360) + 540) % 360) - 180;
  return (a + diff * f + 360) % 360;
}

function sampleTrackAt(track, currentMs) {
  const pts = track.points || [];
  if (!pts.length) return null;

  const t = Number.isFinite(currentMs) ? currentMs : pts[pts.length - 1].t;
  if (t < pts[0].t) return null;

  // Build trail coordinates up to `t`
  const trail = [];
  let head = pts[0];
  let heading = pts[0].heading ?? (pts.length > 1 ? computeBearingDeg(pts[0].lng, pts[0].lat, pts[1].lng, pts[1].lat) : 0);
  let tilt = pts[0].tilt ?? 0;
  let roll = pts[0].roll ?? 0;

  if (t >= pts[pts.length - 1].t) {
    for (const p of pts) trail.push([p.lng, p.lat, p.alt || 0]);
    head = pts[pts.length - 1];
    const prev = pts[Math.max(0, pts.length - 2)];
    heading =
      head.heading ?? (pts.length > 1 ? computeBearingDeg(prev.lng, prev.lat, head.lng, head.lat) : 0);
    tilt = head.tilt ?? 0;
    roll = head.roll ?? 0;
    return { trail, head, heading, tilt, roll };
  }

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    trail.push([a.lng, a.lat, a.alt || 0]);
    if (t >= a.t && t <= b.t) {
      const dt = b.t - a.t;
      const f = dt > 0 ? (t - a.t) / dt : 0;
      const lng = a.lng + (b.lng - a.lng) * f;
      const lat = a.lat + (b.lat - a.lat) * f;
      const alt = (a.alt || 0) + ((b.alt || 0) - (a.alt || 0)) * f;
      head = { t, lng, lat, alt };
      trail.push([lng, lat, alt]);

      const segBearing = computeBearingDeg(a.lng, a.lat, b.lng, b.lat);
      const h0 = a.heading ?? segBearing;
      const h1 = b.heading ?? segBearing;
      heading = lerpAngleDeg(h0, h1, f);
      tilt = (a.tilt ?? 0) + ((b.tilt ?? 0) - (a.tilt ?? 0)) * f;
      roll = (a.roll ?? 0) + ((b.roll ?? 0) - (a.roll ?? 0)) * f;
      break;
    }
  }

  return { trail, head, heading, tilt, roll };
}

function isTimeVisible(startMs, endMs, currentMs, totalSpanMs) {
  if (!Number.isFinite(currentMs)) return true;
  const hasStart = Number.isFinite(startMs);
  const hasEnd = Number.isFinite(endMs);
  if (!hasStart && !hasEnd) return true;
  if (hasStart && hasEnd && startMs === endMs) {
    // Timestamp point-in-time: visible from startMs across a comfortable trailing window
    const windowMs = Math.max(totalSpanMs * 0.22, 1000);
    return currentMs >= startMs && currentMs <= startMs + windowMs;
  }
  if (hasStart && currentMs < startMs) return false;
  if (hasEnd && currentMs > endMs) return false;
  return true;
}

/**
 * Computes union timeline bounds across all visible time-enabled KML docs.
 */
export function computeKmlTimeBounds(docs = []) {
  let minMs = Infinity;
  let maxMs = -Infinity;
  for (const d of docs) {
    if (!d?.visible || !d.timeRange) continue;
    if (Number.isFinite(d.timeRange.minMs) && d.timeRange.minMs < minMs) minMs = d.timeRange.minMs;
    if (Number.isFinite(d.timeRange.maxMs) && d.timeRange.maxMs > maxMs) maxMs = d.timeRange.maxMs;
  }
  if (!Number.isFinite(minMs) || !Number.isFinite(maxMs) || maxMs <= minMs) return null;
  return { minMs, maxMs };
}

/**
 * Evaluates all visible KML docs at the current timeline cursor & tour `<gx:AnimatedUpdate>`
 * overrides, returning synchronized GeoJSON features, active 3D COLLADA models, and GroundOverlays.
 */
export function evaluateKmlFrame(docs = [], timeline = null, overrides = null) {
  const visibleDocs = docs.filter((d) => d?.visible);
  const useTime = Boolean(timeline?.active && Number.isFinite(timeline.currentMs));
  const currentMs = useTime ? timeline.currentMs : null;
  const spanMs = useTime ? Math.max(1000, (timeline.maxMs || 0) - (timeline.minMs || 0)) : 0;

  const modelOverrides = overrides?.models || {};
  const hiddenPlacemarks = overrides?.hiddenPlacemarks || {};
  const pointOverrides = overrides?.points || {};

  const features = [];
  const models = [];
  const groundOverlays = [];

  for (const doc of visibleDocs) {
    const assets = doc.assets || {};

    // 1. Standard GeoJSON features (Points, Lines, Polygons, 3D Extruded Polygons)
    for (const f of doc.geojson?.features || []) {
      const p = f.properties || {};
      if (p.kmlId && hiddenPlacemarks[p.kmlId]) continue;
      if (!isTimeVisible(p.startMs, p.endMs, currentMs, spanMs)) continue;

      let geom = f.geometry;
      const ptOverride =
        (p.pointKmlId && pointOverrides[p.pointKmlId]) ||
        (p.kmlId && pointOverrides[p.kmlId]);
      if (ptOverride && geom?.type === 'Point') {
        geom = { type: 'Point', coordinates: ptOverride };
      }

      features.push(geom === f.geometry ? f : { ...f, geometry: geom });
    }

    // 2. Static & Tour-Animated 3D COLLADA `<Model>` instances
    for (const m of doc.models || []) {
      if (m.placemarkId && hiddenPlacemarks[m.placemarkId]) continue;
      if (!isTimeVisible(m.startMs, m.endMs, currentMs, spanMs)) continue;

      // Apply `<gx:AnimatedUpdate>` overrides targeting Model id, Location id, Orientation id, or Scale id
      const ov =
        (m.kmlId && modelOverrides[m.kmlId]) ||
        (m.locationId && modelOverrides[m.locationId]) ||
        (m.orientationId && modelOverrides[m.orientationId]) ||
        (m.scaleId && modelOverrides[m.scaleId]) ||
        modelOverrides[m.id] ||
        null;

      const resolved = ov ? { ...m, ...ov, docId: doc.id, assets } : { ...m, docId: doc.id, assets };
      models.push(resolved);
    }

    // 3. Time-Animated `<gx:Track>` (progressive glowing path + moving head OR moving 3D Model!)
    for (const tr of doc.tracks || []) {
      if (tr.placemarkId && hiddenPlacemarks[tr.placemarkId]) continue;
      const sample = sampleTrackAt(tr, currentMs);
      if (!sample) continue;

      if (sample.trail.length >= 2) {
        features.push({
          type: 'Feature',
          id: `${tr.id}:trail`,
          properties: {
            id: tr.id,
            kmlId: tr.kmlId,
            name: tr.name,
            description: tr.description,
            geomType: 'LineString',
            stroke: tr.color || '#38bdf8',
            strokeOpacity: 0.96,
            strokeWidth: tr.strokeWidth || 3.4,
            fill: tr.color || '#38bdf8',
            fillOpacity: 0.25,
            pointColor: tr.color || '#38bdf8',
          },
          geometry: { type: 'LineString', coordinates: sample.trail },
        });
      }

      if (tr.model) {
        models.push({
          ...tr.model,
          docId: doc.id,
          lng: sample.head.lng,
          lat: sample.head.lat,
          altitude: sample.head.alt || tr.model.altitude || 0,
          heading: sample.heading + (tr.model.heading || 0),
          tilt: sample.tilt + (tr.model.tilt || 0),
          roll: sample.roll + (tr.model.roll || 0),
          assets,
        });
      } else if (sample.head) {
        features.push({
          type: 'Feature',
          id: `${tr.id}:head`,
          properties: {
            id: tr.id,
            kmlId: tr.kmlId,
            name: tr.name,
            description: tr.description,
            geomType: 'Point',
            pointColor: tr.color || '#fbbc04',
          },
          geometry: { type: 'Point', coordinates: [sample.head.lng, sample.head.lat, sample.head.alt || 0] },
        });
      }
    }

    // 4. `<GroundOverlay>` images
    for (const ov of doc.groundOverlays || []) {
      if (!isTimeVisible(ov.startMs, ov.endMs, currentMs, spanMs)) continue;
      groundOverlays.push({ ...ov, assets });
    }
  }

  return {
    geojson: { type: 'FeatureCollection', features },
    models,
    groundOverlays,
  };
}

/**
 * Formats a KML timeline timestamp nicely based on total timeline duration.
 */
export function formatKmlTime(ms, spanMs = 0) {
  if (!Number.isFinite(ms)) return '';
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return '';
  const dayMs = 86_400_000;
  if (spanMs > 400 * dayMs) {
    return d.toISOString().slice(0, 7); // YYYY-MM
  }
  if (spanMs > 3 * dayMs) {
    return d.toISOString().slice(0, 10); // YYYY-MM-DD
  }
  return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 19)} UTC`;
}

/**
 * Creates the synced KML Timeline & `<gx:Tour>` Playlist playback controller.
 */
export function createKmlPlayer({ sync, isAuthoritative, onSelectPlacemark, onToast }) {
  // Active concurrent <gx:AnimatedUpdate> model interpolations on authoritative tab
  const activeTweens = [];
  let activeAudio = null;
  let stepElapsed = 0;
  let stepStarted = false;
  let lastTimelineSyncAt = 0;
  let lastOverrideSyncAt = 0;

  function findDocAndTour(docId, tourId) {
    const docs = sync.state.kmlDocs || [];
    const doc = docs.find((d) => d.id === docId) || docs.find((d) => (d.tours || []).some((t) => t.id === tourId));
    const tour = doc?.tours?.find((t) => t.id === tourId) || doc?.tours?.[0] || null;
    return { doc, tour };
  }

  function findModelByTargetId(doc, targetId) {
    for (const m of doc?.models || []) {
      if (
        m.kmlId === targetId ||
        m.locationId === targetId ||
        m.orientationId === targetId ||
        m.scaleId === targetId ||
        m.id === targetId
      ) {
        return m;
      }
    }
    return null;
  }

  function findPlacemarkByTargetId(doc, targetId) {
    return (doc?.placemarks || []).find((pm) => pm.kmlId === targetId || pm.id === targetId) || null;
  }

  /**
   * Synchronizes `kmlTimeline` whenever loaded KML docs change.
   */
  function syncTimelineBoundsFromDocs() {
    const bounds = computeKmlTimeBounds(sync.state.kmlDocs || []);
    const cur = sync.state.kmlTimeline;
    if (!bounds) {
      if (cur?.active) {
        sync.updateState({ kmlTimeline: null });
      }
      return;
    }

    const sameBounds = cur && cur.minMs === bounds.minMs && cur.maxMs === bounds.maxMs;
    if (sameBounds && cur.active) return;

    sync.updateState({
      kmlTimeline: {
        active: true,
        playing: true,
        minMs: bounds.minMs,
        maxMs: bounds.maxMs,
        currentMs: bounds.minMs,
        speed: cur?.speed || 1,
        loop: cur?.loop ?? true,
      },
    });
  }

  function toggleTimelinePlay() {
    const tl = sync.state.kmlTimeline;
    if (!tl?.active) return;
    const atEnd = !tl.playing && tl.currentMs >= tl.maxMs;
    sync.updateState({
      kmlTimeline: {
        ...tl,
        playing: !tl.playing,
        currentMs: atEnd ? tl.minMs : tl.currentMs,
      },
    });
  }

  function seekTimeline(ms) {
    const tl = sync.state.kmlTimeline;
    if (!tl?.active) return;
    const clamped = Math.max(tl.minMs, Math.min(tl.maxMs, Number(ms)));
    sync.updateState({
      kmlTimeline: { ...tl, currentMs: clamped },
    });
  }

  function setTimelineSpeed(speed) {
    const tl = sync.state.kmlTimeline;
    if (!tl?.active) return;
    sync.updateState({ kmlTimeline: { ...tl, speed: Number(speed) || 1 } });
  }

  function toggleTimelineLoop() {
    const tl = sync.state.kmlTimeline;
    if (!tl?.active) return;
    sync.updateState({ kmlTimeline: { ...tl, loop: !tl.loop } });
  }

  // ---- `<gx:Tour>` Playlist Controls ----

  function startTour(docId, tourId, { stepIndex = 0 } = {}) {
    const { doc, tour } = findDocAndTour(docId, tourId);
    if (!doc || !tour || !tour.steps?.length) return;

    activeTweens.length = 0;
    if (activeAudio) {
      try {
        activeAudio.pause();
      } catch {
        // Ignore
      }
      activeAudio = null;
    }
    stepElapsed = 0;
    stepStarted = false;

    const clampedStep = Math.max(0, Math.min(tour.steps.length - 1, stepIndex));
    sync.updateState({
      rigOrbit: { active: false, target: null, label: null, sourceId: null },
      kmlOverrides: { models: {}, hiddenPlacemarks: {}, points: {} },
      kmlTour: {
        active: true,
        playing: true,
        docId: doc.id,
        tourId: tour.id,
        tourName: tour.name,
        stepIndex: clampedStep,
        totalSteps: tour.steps.length,
        stepLabel: describeTourStep(tour.steps[clampedStep], clampedStep),
        loop: false,
      },
    });
    onToast?.(`Playing KML Tour: ${tour.name}`, 'ok');
  }

  function toggleTourPlay() {
    const t = sync.state.kmlTour;
    if (!t?.active) return;
    sync.updateState({ kmlTour: { ...t, playing: !t.playing } });
  }

  function stepTour(delta) {
    const t = sync.state.kmlTour;
    if (!t?.active) return;
    const { tour } = findDocAndTour(t.docId, t.tourId);
    if (!tour) return;
    const nextIdx = Math.max(0, Math.min(tour.steps.length - 1, t.stepIndex + delta));
    stepElapsed = 0;
    stepStarted = false;
    sync.updateState({
      kmlTour: {
        ...t,
        stepIndex: nextIdx,
        stepLabel: describeTourStep(tour.steps[nextIdx], nextIdx),
      },
    });
  }

  function stopTour(silent = false) {
    activeTweens.length = 0;
    if (activeAudio) {
      try {
        activeAudio.pause();
      } catch {
        // Ignore
      }
      activeAudio = null;
    }
    stepElapsed = 0;
    stepStarted = false;
    if (sync.state.kmlTour?.active) {
      const name = sync.state.kmlTour.tourName;
      sync.updateState({ kmlTour: null, kmlOverrides: null });
      if (!silent) onToast?.(`Stopped KML Tour (${name})`, 'info');
    }
  }

  function describeTourStep(step, idx) {
    if (!step) return `Step ${idx + 1}`;
    if (step.type === 'FlyTo') return `FlyTo · ${step.duration.toFixed(1)}s`;
    if (step.type === 'Wait') return `Wait · ${step.duration.toFixed(1)}s`;
    if (step.type === 'AnimatedUpdate') return `Animate · ${step.duration.toFixed(1)}s`;
    if (step.type === 'SoundCue') return 'Audio Cue';
    return `Step ${idx + 1}`;
  }

  function launchAnimatedUpdate(doc, step) {
    const curOv = structuredClone(
      sync.state.kmlOverrides || { models: {}, hiddenPlacemarks: {}, points: {} }
    );
    let immediatePatch = false;

    for (const ch of step.changes || []) {
      if (ch.kind === 'placemark') {
        if (ch.balloonVisibility === true) {
          const pm = findPlacemarkByTargetId(doc, ch.targetId);
          if (pm) {
            onSelectPlacemark?.({
              ...pm,
              name: ch.name || pm.name,
              description: ch.description || pm.description,
              docId: doc.id,
              skipFly: true,
            });
          }
        } else if (ch.balloonVisibility === false) {
          sync.updateState({ selectedFeature: null, rigBalloon: null });
        }
        if (ch.visibility !== null && ch.visibility !== undefined) {
          curOv.hiddenPlacemarks[ch.targetId] = !ch.visibility;
          immediatePatch = true;
        }
        if (ch.coordinates) {
          curOv.points[ch.targetId] = ch.coordinates;
          immediatePatch = true;
        }
      } else if (ch.kind === 'point' && ch.coordinates) {
        curOv.points[ch.targetId] = ch.coordinates;
        immediatePatch = true;
      } else if (ch.kind === 'model') {
        const baseModel = findModelByTargetId(doc, ch.targetId);
        const prev = curOv.models[ch.targetId] || {};
        const from = {
          lng: prev.lng ?? baseModel?.lng ?? 0,
          lat: prev.lat ?? baseModel?.lat ?? 0,
          altitude: prev.altitude ?? baseModel?.altitude ?? 0,
          heading: prev.heading ?? baseModel?.heading ?? 0,
          tilt: prev.tilt ?? baseModel?.tilt ?? 0,
          roll: prev.roll ?? baseModel?.roll ?? 0,
          scaleX: prev.scaleX ?? baseModel?.scaleX ?? 1,
          scaleY: prev.scaleY ?? baseModel?.scaleY ?? 1,
          scaleZ: prev.scaleZ ?? baseModel?.scaleZ ?? 1,
        };
        const to = { ...from, ...ch.patch };

        if ((step.duration || 0) <= 0.05 && (step.delayedStart || 0) <= 0.05) {
          curOv.models[ch.targetId] = to;
          immediatePatch = true;
        } else {
          activeTweens.push({
            targetId: ch.targetId,
            from,
            to,
            delay: step.delayedStart || 0,
            duration: Math.max(0.05, step.duration || 0.05),
            elapsed: 0,
          });
        }
      }
    }

    if (immediatePatch) {
      sync.updateState({ kmlOverrides: curOv });
    }
  }

  /**
   * Called every animation frame (`requestAnimationFrame`) in `main.js`.
   * Returns `true` if KML overlays / 3D models changed and need a repaint!
   */
  function tick(dtSec) {
    let dirty = false;
    const auth = isAuthoritative();
    const now = performance.now();

    // 1. Advance Timeline clock on authoritative screen
    const tl = sync.state.kmlTimeline;
    if (auth && tl?.active && tl.playing) {
      const span = Math.max(1000, tl.maxMs - tl.minMs);
      // Base speed: full timeline traverses in 20 seconds at 1x
      const msPerSec = (span / 20) * (tl.speed || 1);
      let nextMs = tl.currentMs + msPerSec * dtSec;
      let stillPlaying = true;
      if (nextMs >= tl.maxMs) {
        if (tl.loop) {
          nextMs = tl.minMs;
        } else {
          nextMs = tl.maxMs;
          stillPlaying = false;
        }
      }
      sync.state.kmlTimeline = { ...tl, currentMs: nextMs, playing: stillPlaying };
      dirty = true;

      // Broadcast timeline cursor cleanly at ~12 Hz to keep all N screens in lockstep
      if (!stillPlaying || now - lastTimelineSyncAt >= 80) {
        lastTimelineSyncAt = now;
        sync.updateState({ kmlTimeline: sync.state.kmlTimeline });
      }
    }

    // 2. Advance `<gx:Tour>` Playlist & Concurrent `<gx:AnimatedUpdate>` Tweens
    const tourState = sync.state.kmlTour;
    if (auth && tourState?.active && tourState.playing) {
      const { doc, tour } = findDocAndTour(tourState.docId, tourState.tourId);
      if (!doc || !tour) {
        stopTour(true);
        return dirty;
      }

      // Advance concurrent model tweens
      if (activeTweens.length) {
        const curOv = sync.state.kmlOverrides || { models: {}, hiddenPlacemarks: {}, points: {} };
        const nextModels = { ...(curOv.models || {}) };
        for (let i = activeTweens.length - 1; i >= 0; i--) {
          const tw = activeTweens[i];
          tw.elapsed += dtSec;
          if (tw.elapsed < tw.delay) continue;
          const tRaw = Math.min(1, (tw.elapsed - tw.delay) / tw.duration);
          // Smoothstep ease-in-out
          const f = tRaw * tRaw * (3 - 2 * tRaw);
          nextModels[tw.targetId] = {
            lng: tw.from.lng + (tw.to.lng - tw.from.lng) * f,
            lat: tw.from.lat + (tw.to.lat - tw.from.lat) * f,
            altitude: tw.from.altitude + (tw.to.altitude - tw.from.altitude) * f,
            heading: lerpAngleDeg(tw.from.heading, tw.to.heading, f),
            tilt: tw.from.tilt + (tw.to.tilt - tw.from.tilt) * f,
            roll: tw.from.roll + (tw.to.roll - tw.from.roll) * f,
            scaleX: tw.from.scaleX + (tw.to.scaleX - tw.from.scaleX) * f,
            scaleY: tw.from.scaleY + (tw.to.scaleY - tw.from.scaleY) * f,
            scaleZ: tw.from.scaleZ + (tw.to.scaleZ - tw.from.scaleZ) * f,
          };
          if (tRaw >= 1) activeTweens.splice(i, 1);
          dirty = true;
        }
        sync.state.kmlOverrides = { ...curOv, models: nextModels };
        if (now - lastOverrideSyncAt >= 65 || activeTweens.length === 0) {
          lastOverrideSyncAt = now;
          sync.updateState({ kmlOverrides: sync.state.kmlOverrides });
        }
      }

      // Execute current playlist step
      let stepIdx = tourState.stepIndex;
      let step = tour.steps[stepIdx];

      // Process instantaneous / concurrent steps (`AnimatedUpdate`, `SoundCue`) immediately and move on
      while (step && (step.type === 'AnimatedUpdate' || step.type === 'SoundCue')) {
        if (step.type === 'AnimatedUpdate') {
          launchAnimatedUpdate(doc, step);
        } else if (step.type === 'SoundCue' && step.href) {
          const src = (doc.assets && doc.assets[step.href]) || step.href;
          try {
            activeAudio = new Audio(src);
            activeAudio.play().catch(() => {});
          } catch {
            // Ignore autoplay restriction
          }
        }
        stepIdx++;
        stepElapsed = 0;
        stepStarted = false;
        step = tour.steps[stepIdx];
        if (!step) break;
        sync.updateState({
          kmlTour: {
            ...tourState,
            stepIndex: stepIdx,
            stepLabel: describeTourStep(step, stepIdx),
          },
        });
      }

      if (!step) {
        // Wait for any remaining AnimatedUpdate tweens to complete before ending tour
        if (activeTweens.length > 0) return dirty;
        if (tourState.loop) {
          startTour(doc.id, tour.id, { stepIndex: 0 });
        } else {
          stopTour(true);
          onToast?.(`Finished KML Tour: ${tour.name}`, 'ok');
        }
        return dirty;
      }

      if (!stepStarted) {
        stepStarted = true;
        stepElapsed = 0;
        if (step.type === 'FlyTo' && step.lookAt) {
          sync.broadcastFlyTo({
            ...step.lookAt,
            duration: Math.round(step.duration * 1000),
            smooth: step.flyToMode === 'smooth',
          });
          if (step.time && sync.state.kmlTimeline?.active) {
            const targetMs = step.time.startMs ?? step.time.endMs;
            if (Number.isFinite(targetMs)) {
              seekTimeline(targetMs);
            }
          }
        }
      }

      stepElapsed += dtSec;
      if (stepElapsed >= (step.duration || 0.5)) {
        const nextIdx = stepIdx + 1;
        stepElapsed = 0;
        stepStarted = false;
        if (nextIdx >= tour.steps.length) {
          if (activeTweens.length === 0) {
            if (tourState.loop) {
              startTour(doc.id, tour.id, { stepIndex: 0 });
            } else {
              stopTour(true);
              onToast?.(`Finished KML Tour: ${tour.name}`, 'ok');
            }
          } else {
            // Advance past end so tweens can drain cleanly
            sync.updateState({
              kmlTour: { ...tourState, stepIndex: nextIdx, stepLabel: 'Finishing animations…' },
            });
          }
        } else {
          sync.updateState({
            kmlTour: {
              ...tourState,
              stepIndex: nextIdx,
              stepLabel: describeTourStep(tour.steps[nextIdx], nextIdx),
            },
          });
        }
      }
    }

    return dirty;
  }

  return {
    syncTimelineBoundsFromDocs,
    toggleTimelinePlay,
    seekTimeline,
    setTimelineSpeed,
    toggleTimelineLoop,
    startTour,
    toggleTourPlay,
    stepTour,
    stopTour,
    tick,
  };
}
