import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Settings, X } from 'lucide-react';

type ClockFormat = '12h' | '24h';
type ThemeMode = 'light' | 'dark';
type Preferences = { focusMinutes: number; clockFormat: ClockFormat; theme: ThemeMode };

const PREFERENCES_KEY = 'baby-santa-clock-preferences';
const DEFAULT_PREFERENCES: Preferences = { focusMinutes: 25, clockFormat: '24h', theme: 'light' };

function readPreferences(): Preferences {
  try {
    const saved = localStorage.getItem(PREFERENCES_KEY);
    if (!saved) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(saved) as Partial<Preferences>;
    return {
      focusMinutes: [15, 25, 45, 60, 90].includes(Number(parsed.focusMinutes))
        ? Number(parsed.focusMinutes)
        : 25,
      clockFormat: parsed.clockFormat === '12h' ? '12h' : '24h',
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

function getClockParts(timestamp: number, format: ClockFormat) {
  const parts = new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: format === '12h',
  }).formatToParts(new Date(timestamp));
  return {
    hour: parts.find((part) => part.type === 'hour')?.value ?? '00',
    minute: parts.find((part) => part.type === 'minute')?.value ?? '00',
    second: parts.find((part) => part.type === 'second')?.value ?? '00',
    period: parts.find((part) => part.type === 'dayPeriod')?.value,
  };
}

function formatCountdown(milliseconds: number): string {
  const totalSeconds = Math.ceil(Math.max(0, milliseconds) / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function playFinishChime(context: AudioContext | null) {
  if (!context || context.state === 'closed') return;

  [659.25, 783.99, 987.77].forEach((frequency, index) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const startAt = context.currentTime + index * 0.16;
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency, startAt);
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(0.09, startAt + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.34);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(startAt);
    oscillator.stop(startAt + 0.35);
  });
}

export default function SimpleApp() {
  const [now, setNow] = useState(() => Date.now());
  const [preferences, setPreferences] = useState(readPreferences);
  const [endAt, setEndAt] = useState<number | null>(null);
  const [pausedMs, setPausedMs] = useState(preferences.focusMinutes * 60_000);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [completionCue, setCompletionCue] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const completionTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    let timeout = 0;
    const tick = () => {
      const current = Date.now();
      setNow(current);
      timeout = window.setTimeout(tick, 1000 - (current % 1000));
    };
    const syncWhenVisible = () => {
      if (!document.hidden) {
        window.clearTimeout(timeout);
        tick();
      }
    };
    tick();
    document.addEventListener('visibilitychange', syncWhenVisible);
    return () => {
      window.clearTimeout(timeout);
      document.removeEventListener('visibilitychange', syncWhenVisible);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
    } catch {
      // Keep the clock and timer usable when browser storage is unavailable.
    }
  }, [preferences]);

  const remainingMs = endAt === null ? pausedMs : Math.max(0, endAt - now);
  const timerDigits = formatCountdown(remainingMs).split(':');
  const clock = getClockParts(now, preferences.clockFormat);
  const complete = endAt !== null && remainingMs === 0;

  useEffect(() => {
    if (complete) {
      setEndAt(null);
      setPausedMs(0);
      setCompletionCue(true);
      playFinishChime(audioContextRef.current);
      if (completionTimeoutRef.current !== null) {
        window.clearTimeout(completionTimeoutRef.current);
      }
      completionTimeoutRef.current = window.setTimeout(() => setCompletionCue(false), 1400);
    }
  }, [complete]);

  useEffect(() => () => {
    if (completionTimeoutRef.current !== null) {
      window.clearTimeout(completionTimeoutRef.current);
    }
  }, []);

  const toggleTimer = () => {
    if (endAt !== null) {
      const remaining = Math.max(0, endAt - Date.now());
      setPausedMs(remaining);
      setEndAt(null);
      setNow(Date.now());
      return;
    }
    try {
      if (!audioContextRef.current && typeof window.AudioContext === 'function') {
        audioContextRef.current = new window.AudioContext();
      }
      if (audioContextRef.current?.state === 'suspended') {
        void audioContextRef.current.resume().catch(() => undefined);
      }
    } catch {
      audioContextRef.current = null;
    }
    const nextDuration = pausedMs > 0 ? pausedMs : preferences.focusMinutes * 60_000;
    const startedAt = Date.now();
    setPausedMs(nextDuration);
    setNow(startedAt);
    setEndAt(startedAt + nextDuration);
  };

  const resetTimer = () => {
    setEndAt(null);
    setPausedMs(preferences.focusMinutes * 60_000);
  };

  const updatePreferences = (next: Preferences) => {
    setPreferences(next);
    if (endAt === null && next.focusMinutes !== preferences.focusMinutes) {
      setPausedMs(next.focusMinutes * 60_000);
    }
  };

  return (
    <div className="clock-app" id="top" data-theme={preferences.theme}>
      <header className="clock-header">
        <a className="clock-brand" href="#top" aria-label="Baby Santa home">
          <span className="brand-words">
            <span className="baby-word">
              <svg className="wordmark-hat" viewBox="0 0 64 64" aria-hidden="true">
                <path d="M13 39c3-12 15-25 29-29 1.8-.5 3 .8 2.2 2.5-3 6.7-2.7 13.2 1.2 19-9 1.1-18.3 3.6-27.9 7.4-2.3.9-5.2-1.6-4.5-3.9Z" fill="#e34449" />
                <path d="M10 40c10-4.8 25-6.8 39-4.8 4 .6 5.2 4.4 1.6 6.8-7 4.6-23.1 6-37.1 3.1-5.3-1.1-7.4-3.3-3.5-5.1Z" fill="#fff8ef" stroke="#d7c9c2" strokeWidth="1.5" />
                <circle cx="45.5" cy="11.5" r="6.5" fill="#fff8ef" stroke="#d7c9c2" strokeWidth="1.2" />
              </svg>
              Baby
            </span>{' '}
            <strong>Santa</strong>
          </span>
        </a>
        <button
          className="settings-trigger"
          type="button"
          aria-label="Open settings"
          title="Settings"
          onClick={() => setSettingsOpen(true)}
        >
          <Settings size={25} strokeWidth={1.8} />
        </button>
      </header>

      <main className="clock-main">
        <div className="clock-face" aria-label={endAt !== null ? 'Pomodoro countdown' : 'Local time'}>
          {endAt !== null ? (
            <time className="digital-clock" role="timer" aria-live="off">
              <span>{timerDigits[0]}</span>
              <span className="clock-colon">:</span>
              <span className="clock-seconds">{timerDigits[1]}</span>
            </time>
          ) : (
            <time className="digital-clock" dateTime={new Date(now).toISOString()}>
              <span>{clock.hour}</span>
              <span className="clock-colon">:</span>
              <span>{clock.minute}</span>
              <span className="clock-colon">:</span>
              <span className="clock-seconds">{clock.second}</span>
              {clock.period && <span className="clock-period">{clock.period}</span>}
            </time>
          )}
          <span className="clock-spark clock-spark-one" aria-hidden="true" />
          <span className="clock-spark clock-spark-two" aria-hidden="true" />
          <span className="clock-spark clock-spark-three" aria-hidden="true" />
        </div>

        <div className={`pomodoro-control${completionCue ? ' is-finished' : ''}`} aria-label="Pomodoro timer">
          <span className="tomato" aria-hidden="true">🍅</span>
          <span className="pomodoro-label">Pomodoro</span>
          <span className="pomodoro-divider" aria-hidden="true" />
          <span className="pomodoro-time" role="timer" aria-live="off">
            {formatCountdown(remainingMs)}
          </span>
          <button
            className="timer-button"
            type="button"
            onClick={toggleTimer}
            aria-label={endAt === null ? 'Start Pomodoro' : 'Pause Pomodoro'}
            title={endAt === null ? 'Start' : 'Pause'}
          >
            {endAt === null ? <Play size={19} fill="currentColor" /> : <Pause size={18} fill="currentColor" />}
          </button>
          {remainingMs === 0 && (
            <button
              className="timer-restart"
              type="button"
              onClick={resetTimer}
              aria-label="Reset Pomodoro"
              title="Reset timer"
            >
              <RotateCcw size={15} />
            </button>
          )}
        </div>
      </main>

      <footer className="creator-credit">
        <span>Created by</span>
        <a
          href="https://github.com/NischalBhusal"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Visit Nischal Bhusal on GitHub (opens in a new tab)"
          title="Nischal on GitHub"
        >
          <img
            src="https://avatars.githubusercontent.com/u/140505665?v=4"
            alt=""
            width="20"
            height="20"
            loading="eager"
          />
        </a>
      </footer>

      <svg className="bottom-wave" viewBox="0 0 1440 150" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 58C116 18 174 124 318 108C432 95 460 72 558 112C662 154 742 130 837 101C945 68 979 92 1058 108C1183 134 1293 27 1440 58V150H0Z" />
      </svg>

      {settingsOpen && (
        <div
          className="settings-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSettingsOpen(false);
          }}
        >
          <section className="settings-dialog" role="dialog" aria-modal="true" aria-labelledby="settings-title">
            <div className="settings-heading">
              <h1 id="settings-title">Settings</h1>
              <button
                className="settings-close"
                type="button"
                aria-label="Close settings"
                onClick={() => setSettingsOpen(false)}
              >
                <X size={20} />
              </button>
            </div>
            <fieldset className="setting-row format-setting">
              <legend>Appearance</legend>
              <div className="format-options">
                {(['light', 'dark'] as const).map((theme) => (
                  <button
                    key={theme}
                    className={preferences.theme === theme ? 'format-option is-selected' : 'format-option'}
                    type="button"
                    aria-pressed={preferences.theme === theme}
                    onClick={() => updatePreferences({ ...preferences, theme })}
                  >
                    {theme === 'light' ? 'Light' : 'Dark'}
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="setting-row" htmlFor="focus-duration">
              <span>Focus duration</span>
              <select
                id="focus-duration"
                value={preferences.focusMinutes}
                onChange={(event) => updatePreferences({ ...preferences, focusMinutes: Number(event.target.value) })}
              >
                {[15, 25, 45, 60, 90].map((minutes) => (
                  <option key={minutes} value={minutes}>{minutes} minutes</option>
                ))}
              </select>
            </label>
            <fieldset className="setting-row format-setting">
              <legend>Clock format</legend>
              <div className="format-options">
                {(['12h', '24h'] as const).map((format) => (
                  <button
                    key={format}
                    className={preferences.clockFormat === format ? 'format-option is-selected' : 'format-option'}
                    type="button"
                    aria-pressed={preferences.clockFormat === format}
                    onClick={() => updatePreferences({ ...preferences, clockFormat: format })}
                  >
                    {format}
                  </button>
                ))}
              </div>
            </fieldset>
          </section>
        </div>
      )}
    </div>
  );
}
