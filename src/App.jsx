import { useEffect, useMemo, useRef, useState } from 'react'
import './App.css'

function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  const mm = String(minutes).padStart(2, '0')
  const ss = String(seconds).padStart(2, '0')
  return `${mm}:${ss}`
}

function useBeep() {
  const audioContextRef = useRef(null)

  function ensureContext() {
    if (!audioContextRef.current) {
      const context = new (window.AudioContext || window.webkitAudioContext)()
      audioContextRef.current = context
    }
    return audioContextRef.current
  }

  async function beepOnce({ frequency = 880, durationMs = 180, volume = 0.2 } = {}) {
    const ctx = ensureContext()
    // Some browsers require a user gesture to resume context
    if (ctx.state === 'suspended') {
      try { await ctx.resume() } catch {}
    }

    const oscillator = ctx.createOscillator()
    const gain = ctx.createGain()
    oscillator.type = 'sine'
    oscillator.frequency.value = frequency
    gain.gain.value = volume
    oscillator.connect(gain)
    gain.connect(ctx.destination)
    oscillator.start()
    await new Promise((resolve) => setTimeout(resolve, durationMs))
    oscillator.stop()
    oscillator.disconnect()
    gain.disconnect()
  }

  async function beepPattern() {
    // Three short beeps
    for (let i = 0; i < 3; i += 1) {
      await beepOnce({ frequency: 880, durationMs: 160, volume: 0.25 })
      await new Promise((r) => setTimeout(r, 120))
    }
  }

  return { beepPattern }
}

function App() {
  const [workMinutes, setWorkMinutes] = useState(25)
  const [breakMinutes, setBreakMinutes] = useState(5)
  const [phase, setPhase] = useState('work') // 'work' | 'break'
  const [isRunning, setIsRunning] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(workMinutes * 60)
  const [completedPomodoros, setCompletedPomodoros] = useState(0)

  const { beepPattern } = useBeep()

  // Keep secondsLeft in sync when presets change and timer is not running
  useEffect(() => {
    if (!isRunning) {
      setSecondsLeft((phase === 'work' ? workMinutes : breakMinutes) * 60)
    }
  }, [workMinutes, breakMinutes, phase, isRunning])

  // Tick every second while running
  useEffect(() => {
    if (!isRunning) return
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(id)
  }, [isRunning])

  // Handle phase completion
  useEffect(() => {
    if (secondsLeft !== 0) return
    ;(async () => {
      try { await beepPattern() } catch {}
    })()

    if (phase === 'work') {
      setCompletedPomodoros((c) => c + 1)
      setPhase('break')
      setSecondsLeft(breakMinutes * 60)
    } else {
      setPhase('work')
      setSecondsLeft(workMinutes * 60)
    }
  }, [secondsLeft, phase, workMinutes, breakMinutes, beepPattern])

  const percentage = useMemo(() => {
    const total = (phase === 'work' ? workMinutes : breakMinutes) * 60
    if (total === 0) return 0
    return Math.round(((total - secondsLeft) / total) * 100)
  }, [secondsLeft, workMinutes, breakMinutes, phase])

  function start() {
    setIsRunning(true)
  }

  function pause() {
    setIsRunning(false)
  }

  function reset() {
    setIsRunning(false)
    setPhase('work')
    setSecondsLeft(workMinutes * 60)
  }

  function skip() {
    setIsRunning(false)
    if (phase === 'work') {
      setPhase('break')
      setSecondsLeft(breakMinutes * 60)
    } else {
      setPhase('work')
      setSecondsLeft(workMinutes * 60)
    }
  }

  function handleMinutesInput(value, setter) {
    const parsed = Number(value)
    if (Number.isNaN(parsed)) return
    const clamped = Math.max(0, Math.min(180, Math.floor(parsed)))
    setter(clamped)
  }

  return (
    <div className="container">
      <h1 className="title">Pomodoro</h1>

      <div className="presets">
        <div className="preset">
          <label htmlFor="workM">Работа (мин)</label>
          <input
            id="workM"
            type="number"
            min="0"
            max="180"
            value={workMinutes}
            onChange={(e) => handleMinutesInput(e.target.value, setWorkMinutes)}
          />
        </div>
        <div className="preset">
          <label htmlFor="breakM">Отдых (мин)</label>
          <input
            id="breakM"
            type="number"
            min="0"
            max="180"
            value={breakMinutes}
            onChange={(e) => handleMinutesInput(e.target.value, setBreakMinutes)}
          />
        </div>
      </div>

      <div className="timer-card">
        <div className={`phase ${phase}`}>{phase === 'work' ? 'Работа' : 'Отдых'}</div>
        <div className="time">{formatTime(secondsLeft)}</div>
        <div className="progress">
          <div className="progress-bar" style={{ width: `${percentage}%` }} />
        </div>

        <div className="controls">
          {!isRunning ? (
            <button className="primary" onClick={start}>Старт</button>
          ) : (
            <button onClick={pause}>Пауза</button>
          )}
          <button onClick={reset}>Сброс</button>
          <button onClick={skip}>Пропустить</button>
        </div>
      </div>

      <div className="stats">Завершено помодоро: {completedPomodoros}</div>
      <p className="hint">Звук проигрывается по завершению этапа. Убедитесь, что браузер не блокирует звук.</p>
    </div>
  )
}

export default App
