import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowDownRight,
  ArrowRight,
  AudioLines,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  DoorOpen,
  EyeOff,
  Footprints,
  Map,
  MapPin,
  Menu,
  Mountain,
  Settings2,
  SlidersHorizontal,
  Sun,
  UsersRound,
  Volume2,
  VolumeX,
  Wheat,
  X,
} from 'lucide-react';
import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/cormorant-garamond/latin-500-italic.css';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-600.css';
import './style.css';
import { views, trailhead, fieldsView, type View } from './engine/camera';
import { Valley, barnLandmark, farmhouseLandmark, landmarks, millLandmark } from './engine/valley';
import type { VisitMode, VisitPlace } from './engine/building-visit';
import { ValleyMap } from './valley-map';
import { RiverSound } from './engine/sound';
import { readSettings, saveSettings, qualityNames, lightNames } from './engine/settings';
import type { Settings } from './engine/settings';
import { BuildTray, FarmLedger } from './farm-panel';
import type { FarmProgress } from './world/farm-economy';
import { surveyedSites } from './world/field-sites';
import type { Survey } from './world/granary-placement';

type Panel = 'settings' | 'guide' | 'pause' | 'map' | 'settlement' | 'resident' | 'farm' | null;
type Nearby = NonNullable<ReturnType<Valley['settlement']['nearby']>>;
const panelTitles = {
  settings: 'Settings',
  guide: 'Field guide',
  pause: 'Valley paused',
  map: 'Valley map',
  settlement: 'The first settlers',
  resident: 'Field note',
  farm: 'Farm ledger',
};
declare global {
  interface Window {
    valleyReview?: {
      stats: () => ReturnType<Valley['stats']>;
      view: (i: number) => void;
      pose: (view: View) => void;
      freeze: (t: number | undefined) => void;
      settlementHour: (hour: number | undefined) => void;
      advanceFarm: (seconds: number) => void;
    };
  }
}
const pages = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
const review = new URLSearchParams(location.search);
const cameraHints = [
  ['W A S D / arrows', 'Move'],
  ['Drag', 'Pan'],
  ['Right drag', 'Rotate & tilt'],
  ['Q / E', 'Turn'],
  ['Scroll', 'Zoom'],
  ['R', 'Reset view'],
  ['M', 'Open valley map'],
  ['F', 'Explore on foot'],
  ['J', 'Open settlement journal'],
  ['B', 'Open Farm ledger'],
  ['H', 'Hide interface'],
  ['Esc', 'Pause / return'],
];
const farmhouseHints = [
  ['W A S D / arrows', 'Walk'],
  ['Drag', 'Look around'],
  ['Q / E', 'Turn'],
  ['H', 'Hide interface'],
  ['Esc', 'Pause'],
];
function Seal() {
  return (
    <svg className="seal" viewBox="0 0 64 64" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeLinejoin="round">
        <circle cx="32" cy="32" r="28" />
        <circle cx="32" cy="32" r="24.8" strokeDasharray="1 3" />
        <path d="M11 41 27 17l9 15 5-9 13 18ZM19 30l6 3 4-5 5 5M34 40l8-10 4 5M21 45h23" />
        <path d="M32 1v6M32 57v6M1 32h6M57 32h6" />
      </g>
    </svg>
  );
}
function App() {
  const [settings, setSettings] = useState(readSettings);
  const [playing, setPlaying] = useState(false),
    [panel, setPanel] = useState<Panel>(null);
  const [ready, setReady] = useState(false),
    [status, setStatus] = useState('Opening the valley…'),
    [warning, setWarning] = useState('');
  const [hidden, setHidden] = useState(false),
    [spot, setSpot] = useState(-1),
    [selected, select] = useState<number | null>(null);
  const [{ place: visitPlace, mode: visitMode }, setVisit] = useState<{ place: VisitPlace; mode: VisitMode }>(
    {
      place: 'farmhouse',
      mode: 'strategy',
    },
  );
  const atMill = visitPlace === 'watermill';
  const onFoot = visitPlace === 'valley';
  const [roster, setRoster] = useState<ReturnType<Valley['settlement']['stats']>>();
  const [nearby, setNearby] = useState<Nearby>();
  const [resident, setResident] = useState<Nearby>();
  const [farm, setFarm] = useState<FarmProgress>();
  const [candidate, setCandidate] = useState<Survey | null>(null);
  const [farmNotice, setFarmNotice] = useState('');
  const dialogTitle =
    panel === 'resident'
      ? (resident?.name ?? panelTitles.resident)
      : panel
        ? panelTitles[panel]
        : panelTitles.settings;
  const [showMarkers, setShowMarkers] = useState(true),
    [performanceOpen, setPerformanceOpen] = useState(false),
    [stats, setStats] = useState('');
  const [small, setSmall] = useState(
    () => matchMedia('(max-width: 700px), (pointer:coarse) and (max-width: 1050px)').matches,
  );
  const canvas = useRef<HTMLCanvasElement>(null),
    engine = useRef<Valley | null>(null),
    sound = useRef<RiverSound | null>(null);
  const pins = useRef<(HTMLButtonElement | null)[]>([]),
    dialog = useRef<HTMLDialogElement>(null);
  const latest = useRef(settings);
  latest.current = settings;
  const activeFocus = useRef<HTMLElement | null>(null);
  const muted = !settings.sound;
  useEffect(() => {
    const mq = matchMedia('(max-width: 700px), (pointer:coarse) and (max-width: 1050px)');
    const changed = () => {
      if (mq.matches) {
        setPlaying(false);
        setPanel(null);
        setHidden(false);
        setSpot(-1);
        select(null);
        setCandidate(null);
        setVisit({ place: 'farmhouse', mode: 'strategy' });
      }
      setSmall(mq.matches);
    };
    mq.addEventListener('change', changed);
    return () => mq.removeEventListener('change', changed);
  }, []);
  useEffect(() => {
    if (!canvas.current || small) return;
    let active = true;
    setReady(false);
    setStatus('Opening the valley…');
    const audio = new RiverSound();
    sound.current = audio;
    const timer = window.setTimeout(() => {
      if (!canvas.current || !active) return;
      try {
        const world = new Valley(
          canvas.current,
          {
            ready: () => {
              if (active) {
                setReady(true);
                setStatus('');
              }
            },
            status: setStatus,
            warning: setWarning,
            inspect: select,
            farmChanged: setFarm,
            surveyChanged: setCandidate,
            visitMode: (place, mode) => setVisit({ place, mode }),
            marker(i, x, y, visible) {
              const el = pins.current[i];
              if (el) {
                el.style.left = x + 'px';
                el.style.top = y + 'px';
                el.style.visibility = visible ? 'visible' : 'hidden';
              }
            },
          },
          latest.current,
          1873,
        );
        engine.current = world;
        if (review.has('review')) {
          world.fixedTime = 2;
          window.valleyReview = {
            stats: () => world.stats(),
            view: (i) => {
              world.camera.goto(i, true);
              world.resetViewCaches();
              setSpot(i);
            },
            pose: (v) => {
              world.camera.frame(v, true);
              world.resetViewCaches();
            },
            freeze: (t) => {
              world.fixedTime = t;
            },
            settlementHour: (hour) => world.settlement.setHour(hour),
            advanceFarm: (seconds) => world.farm.advance(seconds, true),
          };
        }
      } catch (error) {
        setStatus('WebGL could not open the valley. Enable graphics acceleration and reload.');
        console.error(error);
      }
    }, 35);
    return () => {
      active = false;
      clearTimeout(timer);
      engine.current?.dispose();
      engine.current = null;
      audio.dispose();
      delete window.valleyReview;
    };
  }, [small]);
  useEffect(() => {
    saveSettings(settings);
  }, [settings]);
  useEffect(() => {
    if (ready) engine.current?.applyQuality(settings.quality);
  }, [settings.quality, ready]);
  useEffect(() => {
    if (ready) engine.current?.applyLight(settings.light);
  }, [settings.light, ready]);
  useEffect(() => {
    if (!engine.current) return;
    engine.current.setInput(playing && !panel);
    engine.current.paused = panel === 'pause';
    engine.current.farm.active = playing;
    engine.current.markers = playing && !panel && !candidate && !hidden && showMarkers;
  }, [playing, panel, ready, hidden, showMarkers, candidate]);
  useEffect(() => {
    if (!performanceOpen) return;
    const t = setInterval(() => {
      const s = engine.current?.stats();
      if (s) setStats(Math.round(s.fps) + ' FPS · ' + Math.round(s.p95) + ' ms p95 · ' + s.calls + ' calls');
    }, 750);
    return () => clearInterval(t);
  }, [performanceOpen]);
  useEffect(() => {
    const walking = playing && onFoot && visitMode === 'inside' && !panel && !hidden;
    const world = engine.current;
    if (!world || (!walking && panel !== 'settlement')) return;
    function refresh() {
      if (!world) return;
      if (walking) setNearby(world.settlement.nearby(world.visit.lens));
      if (panel === 'settlement') setRoster(world.settlement.stats());
    }
    refresh();
    const id = window.setInterval(refresh, panel === 'settlement' ? 700 : 290);
    return () => window.clearInterval(id);
  }, [playing, onFoot, visitMode, panel, hidden]);
  useEffect(() => {
    if (panel) {
      if (!dialog.current?.open) {
        activeFocus.current = document.activeElement as HTMLElement;
        dialog.current?.showModal();
      }
    } else if (dialog.current?.open) {
      dialog.current.close();
      activeFocus.current?.focus();
    }
  }, [panel]);
  function change<K extends keyof Settings>(key: K, value: Settings[K]) {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }
  function toggleSound() {
    const enabled = !settings.sound;
    change('sound', enabled);
    void sound.current?.set(enabled).catch(() => {
      change('sound', false);
      setWarning('Sound could not start on this device.');
    });
  }
  function enter() {
    if (spot === -1) {
      engine.current?.camera.goto(0, true);
      setSpot(0);
    }
    setPlaying(true);
    setPanel(null);
    select(null);
    if (settings.sound) void sound.current?.set(true).catch(() => change('sound', false));
    canvas.current?.focus();
  }
  function go(index: number) {
    if (candidate) closeSurvey();
    index = (index + views.length) % views.length;
    select(null);
    setSpot(index);
    engine.current?.camera.goto(
      index,
      matchMedia('(prefers-reduced-motion: reduce)').matches || review.has('review'),
    );
    if (index === 5) change('light', 'golden');
  }
  function closeSurvey() {
    engine.current?.farm.cancelSurvey();
    setCandidate(null);
    setFarmNotice('');
  }
  function farmView() {
    engine.current?.visit.restore();
    go(fieldsView);
    setPanel(null);
  }
  function openSurvey() {
    const world = engine.current;
    if (!world) return;
    farmView();
    setFarmNotice('');
    const { x, z } = surveyedSites[0];
    setCandidate(world.farm.survey(x, z));
  }
  function openLedger() {
    closeSurvey();
    setPanel('farm');
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || !playing || panel) return;
      if (e.code === 'Escape') {
        e.preventDefault();
        if (candidate) closeSurvey();
        else if (hidden) setHidden(false);
        else if (selected !== null) select(null);
        else setPanel('pause');
      } else if (e.code === 'KeyB') openLedger();
      else if (candidate) return;
      else if (e.code === 'KeyM' && (visitMode === 'strategy' || onFoot)) setPanel('map');
      else if (e.code === 'KeyF') {
        if (visitMode === 'strategy') enterBuilding('valley');
        else if (onFoot) leaveBuilding();
      } else if (e.code === 'KeyJ') setPanel('settlement');
      else if (e.code === 'KeyI' && onFoot && visitMode === 'inside') openResident();
      else if (e.code === 'KeyH') setHidden(!hidden);
      else if (e.code === 'KeyR' && visitMode === 'strategy') {
        setSpot(0);
        engine.current?.camera.goto(0);
        select(null);
      }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [playing, hidden, selected, panel, visitMode, onFoot, candidate]);
  function enterBuilding(place: VisitPlace, forceYard = false) {
    closeSurvey();
    select(null);
    engine.current?.visit.enter(place, matchMedia('(prefers-reduced-motion: reduce)').matches, forceYard);
    canvas.current?.focus();
  }
  function leaveBuilding() {
    engine.current?.visit.leave(matchMedia('(prefers-reduced-motion: reduce)').matches);
    canvas.current?.focus();
  }
  function openResident() {
    const world = engine.current;
    const actor = world?.settlement.nearby(world.visit.lens);
    if (actor) {
      setResident(actor);
      setPanel('resident');
    }
  }
  const leave = () => {
    closeSurvey();
    setPlaying(false);
    setPanel(null);
    setHidden(false);
    select(null);
    setSpot(-1);
    engine.current?.visit.restore();
    engine.current?.camera.frame(trailhead, true);
    void sound.current?.set(false);
  };
  const viewSelector = (
    <div className="view-select">
      <span className="view-glyph">
        <Mountain size={21} />
      </span>
      <div>
        <span className="micro">
          {spot < 0 ? 'Trailhead' : 'Viewpoint ' + pages[spot] + ' / ' + pages.at(-1)}
        </span>
        <strong>{(views[spot] ?? trailhead).name}</strong>
      </div>
      <div className="arrows">
        <button
          title="Previous viewpoint"
          aria-label="Previous viewpoint"
          onClick={() => go(spot < 0 ? views.length - 1 : spot - 1)}
        >
          <ChevronLeft />
        </button>
        <button title="Next viewpoint" aria-label="Next viewpoint" onClick={() => go(spot + 1)}>
          <ChevronRight />
        </button>
      </div>
    </div>
  );
  if (small)
    return (
      <main className="small">
        <Seal />
        <h1>The Forgotten Valley</h1>
        <p>Open the valley on a desktop or laptop with a mouse and keyboard.</p>
      </main>
    );
  return (
    <main className={playing ? 'game' : 'cover'}>
      <canvas
        ref={canvas}
        className={candidate && !panel ? 'surveying' : undefined}
        tabIndex={0}
        aria-label={
          visitMode === 'inside'
            ? onFoot
              ? 'Interactive valley on foot'
              : atMill
                ? 'Interactive watermill route'
                : 'Interactive farmhouse interior'
            : 'Interactive alpine valley'
        }
      />
      {!playing && <div className="scrim" />}
      {!hidden && (
        <>
          <header>
            <div className="identity">
              <Seal />
              <span>{playing ? 'The Forgotten Valley' : 'The Valley Journal'}</span>
            </div>
            <nav aria-label="Game controls">
              <button
                className="icon-btn"
                onClick={toggleSound}
                title={muted ? 'Enable sound' : 'Mute sound'}
                aria-label={muted ? 'Enable sound' : 'Mute sound'}
              >
                {muted ? <VolumeX /> : <Volume2 />}
              </button>
              <button
                className="icon-btn"
                onClick={() => setPanel('settings')}
                title="Settings"
                aria-label="Settings"
              >
                <SlidersHorizontal />
              </button>
              {playing && (
                <button
                  className="icon-btn"
                  aria-label="Pause"
                  title="Pause (Esc)"
                  onClick={() => setPanel('pause')}
                >
                  <Menu />
                </button>
              )}
            </nav>
          </header>
          {!playing ? (
            <section className="title-block">
              <div className="chapter">
                <span className="rule" />
                <span>Chapter I</span>
                <span className="diamond" />
                <span>The living valley</span>
              </div>
              <h1>
                The Forgotten
                <br />
                <em>Valley</em>
              </h1>
              <p>
                Your grandfather left you a map, a journal,
                <br className="wide" /> and a trail into the mountains.
              </p>
              <button className="primary" disabled={!ready || !!status} onClick={enter}>
                <Compass size={21} />
                <span>Enter valley</span>
                <ArrowRight size={19} />
              </button>
              <button className="guide-link" onClick={() => setPanel('guide')}>
                <BookOpen size={16} /> Field guide <ArrowDownRight size={13} />
              </button>
            </section>
          ) : (
            <>
              {showMarkers && !panel && visitMode === 'strategy' && (
                <div className="pins">
                  {landmarks.map((v, i) => (
                    <button
                      key={v.name}
                      ref={(el) => {
                        pins.current[i] = el;
                      }}
                      className={'pin ' + (selected === i ? 'chosen' : '')}
                      aria-label={'Inspect ' + v.name}
                      onClick={() => select(i)}
                    >
                      <MapPin size={15} />
                      <span>{v.name}</span>
                    </button>
                  ))}
                </div>
              )}
              {candidate && farm && !panel && visitMode === 'strategy' && (
                <BuildTray
                  farm={farm}
                  candidate={candidate}
                  note={farmNotice}
                  select={(x, z) => {
                    const next = engine.current?.farm.survey(x, z);
                    if (next) setCandidate(next);
                  }}
                  build={() => {
                    const issue = engine.current?.farm.order({ type: 'build' });
                    if (issue) setFarmNotice(issue);
                    else {
                      closeSurvey();
                      canvas.current?.focus();
                    }
                  }}
                  close={() => {
                    closeSurvey();
                    canvas.current?.focus();
                  }}
                />
              )}
              {selected !== null && !candidate && !panel && visitMode === 'strategy' && (
                <article className="note">
                  <div className="note-line">
                    <span className="micro">
                      <BookOpen size={13} /> Field note · {landmarks[selected].kind}
                    </span>
                    <button aria-label="Close field note" onClick={() => select(null)}>
                      <X size={16} />
                    </button>
                  </div>
                  <h2>{landmarks[selected].name}</h2>
                  <p>{landmarks[selected].text}</p>
                  {(selected === farmhouseLandmark ||
                    selected === millLandmark ||
                    selected === barnLandmark) && (
                    <button
                      className="primary farmhouse-entry"
                      onClick={() =>
                        enterBuilding(
                          selected === barnLandmark
                            ? 'valley'
                            : selected === millLandmark
                              ? 'watermill'
                              : 'farmhouse',
                          selected === barnLandmark,
                        )
                      }
                    >
                      <DoorOpen size={17} />{' '}
                      {selected === barnLandmark
                        ? 'Walk the farmyard'
                        : selected === millLandmark
                          ? 'Walk to the watermill'
                          : 'Enter farmhouse'}{' '}
                      <ArrowRight size={17} />
                    </button>
                  )}
                </article>
              )}
              {visitMode === 'inside' && !panel && (
                <section
                  className="farmhouse-room"
                  aria-label={
                    onFoot ? 'On-foot controls' : atMill ? 'Watermill controls' : 'Farmhouse controls'
                  }
                >
                  <h2>
                    {onFoot
                      ? 'On foot'
                      : atMill
                        ? landmarks[millLandmark].name
                        : landmarks[farmhouseLandmark].name}
                  </h2>
                  <p>WASD to walk · Drag to look</p>
                  {onFoot && nearby && (
                    <button className="resident-note" onClick={openResident}>
                      {nearby.role === 'Sheep' || nearby.role === 'Pig' ? 'Observe ' : 'Speak to '}
                      {nearby.name}
                      <kbd>I</kbd>
                    </button>
                  )}
                  {atMill && (
                    <p>Follow the open doorway to the millstones. Cross the bridge back to return.</p>
                  )}
                  <button className="primary" onClick={leaveBuilding}>
                    <DoorOpen size={17} />{' '}
                    {onFoot ? 'Return to strategy' : atMill ? 'Leave watermill' : 'Leave farmhouse'}
                  </button>
                </section>
              )}
              {(visitMode === 'entering' || visitMode === 'leaving') && (
                <p className="farmhouse-travel" role="status">
                  {visitMode === 'entering'
                    ? atMill
                      ? 'Approaching the bridge…'
                      : 'Approaching the farmhouse…'
                    : 'Returning to the valley…'}
                </p>
              )}
            </>
          )}
          <footer>
            {playing ? (
              <div className="hud-tools">
                {(visitMode === 'strategy' || onFoot) && (
                  <button onClick={() => setPanel('map')} title="Valley map" aria-label="Valley map">
                    <Map />
                  </button>
                )}
                {visitMode === 'strategy' && (
                  <button
                    onClick={() => enterBuilding('valley')}
                    title="Explore on foot (F)"
                    aria-label="Explore on foot"
                  >
                    <Footprints />
                  </button>
                )}
                <button onClick={() => setPanel('guide')} title="Field guide" aria-label="Field guide">
                  <BookOpen />
                </button>
                <button
                  onClick={() => setPanel('settlement')}
                  title="Settlement journal (J)"
                  aria-label="Settlement journal"
                >
                  <UsersRound />
                </button>
                <button onClick={openLedger} title="Farm ledger (B)" aria-label="Farm ledger">
                  <Wheat />
                </button>
                {visitMode === 'strategy' && (
                  <button
                    aria-pressed={showMarkers}
                    onClick={() => {
                      setShowMarkers(!showMarkers);
                      select(null);
                    }}
                    aria-label="Landmark markers"
                    title="Landmark markers"
                  >
                    <MapPin />
                  </button>
                )}
                <button
                  onClick={() => setHidden(true)}
                  aria-label="Hide interface"
                  title="Hide interface (H)"
                >
                  <EyeOff />
                </button>
              </div>
            ) : (
              <div className="foot-light">
                <Sun size={18} />
                <span>{lightNames[settings.light]}</span>
              </div>
            )}
            {visitMode === 'strategy' && viewSelector}
          </footer>
        </>
      )}
      {performanceOpen && !hidden && <output className="performance">{stats}</output>}
      {(status || warning) && (
        <div className="status" role="status">
          {status || warning}
          {warning && !status && (
            <button onClick={() => setWarning('')} aria-label="Dismiss warning">
              <X size={14} />
            </button>
          )}
        </div>
      )}
      <dialog
        ref={dialog}
        onCancel={(e) => {
          e.preventDefault();
          setPanel(null);
        }}
        aria-label={panel === 'pause' ? 'Paused' : dialogTitle}
      >
        <div className="dialog-top">
          <Seal />
          <button aria-label="Close dialog" onClick={() => setPanel(null)}>
            <X />
          </button>
        </div>
        <span className="micro">The valley journal</span>
        <h2>{dialogTitle}</h2>
        {panel === 'farm' && farm && (
          <FarmLedger
            farm={farm}
            order={(action) => setFarmNotice(engine.current?.farm.order(action) ?? '')}
            survey={openSurvey}
            visit={farmView}
            notice={farmNotice}
          />
        )}
        {panel === 'settlement' && roster && (
          <>
            <output className="settlement-clock" aria-label="Settlement clock">
              Day {roster.day} · {String(Math.floor(roster.hour)).padStart(2, '0')}:
              {String(Math.floor((roster.hour % 1) * 60)).padStart(2, '0')}
            </output>
            <ul className="settlement-roster">
              {roster.people.map((actor) => (
                <li key={actor.id}>
                  <span>
                    <strong>{actor.name}</strong>
                    <small>{actor.role}</small>
                  </span>
                  <span>
                    <strong>{actor.label}</strong>
                    <small>{actor.place}</small>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
        {panel === 'resident' && resident && (
          <>
            <span className="micro">{resident.role}</span>
            <p>{resident.line}</p>
          </>
        )}
        {panel === 'map' && (
          <ValleyMap
            current={
              (onFoot && visitMode === 'inside'
                ? engine.current?.visit.stats()
                : engine.current?.camera.current) ?? trailhead
            }
            visit={(view) => {
              if (onFoot) leaveBuilding();
              go(views.findIndex((v) => v.id === view));
              setPanel(null);
            }}
          />
        )}
        {panel === 'settings' && (
          <>
            <fieldset>
              <legend>
                <Settings2 size={16} /> Graphics quality
              </legend>
              <div className="options">
                {(Object.keys(qualityNames) as (keyof typeof qualityNames)[]).map((q) => (
                  <button key={q} aria-pressed={settings.quality === q} onClick={() => change('quality', q)}>
                    {qualityNames[q]}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>
                <Sun size={16} /> Light
              </legend>
              <div className="options">
                {(Object.keys(lightNames) as (keyof typeof lightNames)[]).map((l) => (
                  <button key={l} aria-pressed={settings.light === l} onClick={() => change('light', l)}>
                    {lightNames[l]}
                  </button>
                ))}
              </div>
            </fieldset>
            <button className="switch" aria-pressed={settings.sound} onClick={toggleSound}>
              <span>
                <AudioLines size={17} /> River ambience
              </span>
              <i>{settings.sound && <Check size={12} />}</i>
            </button>
            <button
              className="switch"
              aria-pressed={performanceOpen}
              onClick={() => setPerformanceOpen(!performanceOpen)}
            >
              <span>Performance overlay</span>
              <i>{performanceOpen && <Check size={12} />}</i>
            </button>
            <a href="/terrain-credits.txt" target="_blank" rel="noreferrer">
              Terrain credits
            </a>
          </>
        )}
        {panel === 'guide' && (
          <>
            <p>
              {visitMode === 'inside'
                ? onFoot
                  ? 'Walk the trails and enter buildings through their doors. Press I near a resident and F to return to the strategy view.'
                  : atMill
                    ? 'Cross the bridge to visit the watermill. Return across it or choose Leave watermill.'
                    : 'Walk through the open door or choose Leave farmhouse to return.'
                : 'Follow the river and inspect the map pins to read your grandfather’s field notes. Visit the farmhouse interior or walk across the bridge to the watermill.'}
            </p>
            <dl>
              {(visitMode === 'inside' ? farmhouseHints : cameraHints).map(([key, act]) => (
                <div key={act}>
                  <dt>{act}</dt>
                  <dd>{key}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
        {panel === 'pause' && (
          <div className="pause-choices">
            <button className="primary" onClick={() => setPanel(null)}>
              Resume <ArrowRight size={17} />
            </button>
            <button onClick={() => setPanel('settings')}>Settings</button>
            <button onClick={leave}>Return to title</button>
          </div>
        )}
      </dialog>
    </main>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
