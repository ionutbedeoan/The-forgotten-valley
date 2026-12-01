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
  Map,
  MapPin,
  Menu,
  Mountain,
  Settings2,
  SlidersHorizontal,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/cormorant-garamond/latin-500-italic.css';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-600.css';
import './style.css';
import { views, trailhead, type View } from './engine/camera';
import { Valley, farmhouseLandmark, landmarks } from './engine/valley';
import type { FarmMode } from './engine/farm-visit';
import { ValleyMap } from './valley-map';
import { RiverSound } from './engine/sound';
import { readSettings, saveSettings, qualityNames, lightNames } from './engine/settings';
import type { Settings } from './engine/settings';

type Panel = 'settings' | 'guide' | 'pause' | 'map' | null;
declare global {
  interface Window {
    valleyReview?: {
      stats: () => ReturnType<Valley['stats']>;
      view: (i: number) => void;
      pose: (view: View) => void;
      freeze: (t: number | undefined) => void;
    };
  }
}
const pages = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
const review = new URLSearchParams(location.search);
const cameraHints = [
  ['W A S D / arrows', 'Move'],
  ['Drag', 'Pan'],
  ['Right drag', 'Rotate & tilt'],
  ['Q / E', 'Turn'],
  ['Scroll', 'Zoom'],
  ['R', 'Reset view'],
  ['M', 'Open valley map'],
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
  const [farmMode, setFarmMode] = useState<FarmMode>('strategy');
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
        setFarmMode('strategy');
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
            farmMode: setFarmMode,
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
    engine.current.markers = playing && !panel && !hidden && showMarkers;
  }, [playing, panel, ready, hidden, showMarkers]);
  useEffect(() => {
    if (!performanceOpen) return;
    const t = setInterval(() => {
      const s = engine.current?.stats();
      if (s) setStats(Math.round(s.fps) + ' FPS · ' + Math.round(s.p95) + ' ms p95 · ' + s.calls + ' calls');
    }, 750);
    return () => clearInterval(t);
  }, [performanceOpen]);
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
    index = (index + views.length) % views.length;
    select(null);
    setSpot(index);
    engine.current?.camera.goto(
      index,
      matchMedia('(prefers-reduced-motion: reduce)').matches || review.has('review'),
    );
    if (index === 5) change('light', 'golden');
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || !playing || panel) return;
      if (e.code === 'Escape') {
        e.preventDefault();
        if (hidden) setHidden(false);
        else if (selected !== null) select(null);
        else setPanel('pause');
      } else if (e.code === 'KeyM' && farmMode === 'strategy') setPanel('map');
      else if (e.code === 'KeyH') setHidden(!hidden);
      else if (e.code === 'KeyR' && farmMode === 'strategy') {
        setSpot(0);
        engine.current?.camera.goto(0);
        select(null);
      }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [playing, hidden, selected, panel, farmMode]);
  function visitFarmhouse() {
    select(null);
    engine.current?.farm.enter(matchMedia('(prefers-reduced-motion: reduce)').matches);
    canvas.current?.focus();
  }
  function leaveFarmhouse() {
    engine.current?.farm.leave(matchMedia('(prefers-reduced-motion: reduce)').matches);
    canvas.current?.focus();
  }
  const leave = () => {
    setPlaying(false);
    setPanel(null);
    setHidden(false);
    select(null);
    setSpot(-1);
    engine.current?.farm.restore();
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
        tabIndex={0}
        aria-label={farmMode === 'inside' ? 'Interactive farmhouse interior' : 'Interactive alpine valley'}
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
              {showMarkers && !panel && farmMode === 'strategy' && (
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
              {selected !== null && !panel && farmMode === 'strategy' && (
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
                  {selected === farmhouseLandmark && (
                    <button className="primary farmhouse-entry" onClick={visitFarmhouse}>
                      <DoorOpen size={17} /> Enter farmhouse <ArrowRight size={17} />
                    </button>
                  )}
                </article>
              )}
              {farmMode === 'inside' && !panel && (
                <section className="farmhouse-room" aria-label="Farmhouse controls">
                  <h2>The forgotten farmhouse</h2>
                  <p>WASD to walk · Drag to look</p>
                  <button className="primary" onClick={leaveFarmhouse}>
                    <DoorOpen size={17} /> Leave farmhouse
                  </button>
                </section>
              )}
              {(farmMode === 'entering' || farmMode === 'leaving') && (
                <p className="farmhouse-travel" role="status">
                  {farmMode === 'entering' ? 'Approaching the farmhouse…' : 'Returning to the valley…'}
                </p>
              )}
            </>
          )}
          <footer>
            {playing ? (
              <div className="hud-tools">
                {farmMode === 'strategy' && (
                  <button onClick={() => setPanel('map')} title="Valley map" aria-label="Valley map">
                    <Map />
                  </button>
                )}
                <button onClick={() => setPanel('guide')} title="Field guide" aria-label="Field guide">
                  <BookOpen />
                </button>
                {farmMode === 'strategy' && (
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
            {farmMode === 'strategy' && viewSelector}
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
        aria-label={
          panel === 'guide'
            ? 'Field guide'
            : panel === 'pause'
              ? 'Paused'
              : panel === 'map'
                ? 'Valley map'
                : 'Settings'
        }
      >
        <div className="dialog-top">
          <Seal />
          <button aria-label="Close dialog" onClick={() => setPanel(null)}>
            <X />
          </button>
        </div>
        <span className="micro">The valley journal</span>
        <h2>
          {panel === 'guide'
            ? 'Field guide'
            : panel === 'pause'
              ? 'Valley paused'
              : panel === 'map'
                ? 'Valley map'
                : 'Settings'}
        </h2>
        {panel === 'map' && (
          <ValleyMap
            current={engine.current?.camera.current ?? trailhead}
            visit={(view) => {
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
              {farmMode === 'inside'
                ? 'Walk through the open door or choose Leave farmhouse to return.'
                : 'Follow the river and inspect the map pins to read your grandfather’s field notes. Select the farmhouse to visit its interior.'}
            </p>
            <dl>
              {(farmMode === 'inside' ? farmhouseHints : cameraHints).map(([key, act]) => (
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
