"""
Stickman Elevator Spy - Procedural SFX Synthesizer
Generates 29 mono 44.1kHz 16-bit WAV files in sfx/ and sfx/volumes.json.
Uses only numpy and Python standard library.
"""

import json
import os
import sys
import wave
import zlib
import numpy as np

# ==============================================================================
# GLOBAL AUDIO SETTINGS
# ==============================================================================
SAMPLE_RATE = 44100
PEAK_DBFS = -3.0
RANDOM_SEED = 20261127
OUTPUT_DIR = "public/sfx"

# ==============================================================================
# PER-SOUND PARAMETERS (Duration, Recommended Volume, Frequencies)
# Edit values here to tune individual sounds easily.
# Core frequencies are kept >= 200 Hz for mobile phone speaker clarity.
# ==============================================================================
SFX_CONFIG = {
    "elev_move_loop": {
        "duration": 1.0,
        "volume": 0.28,
        "base_freq": 210.0,
        "harmonic_freq": 315.0,
        "whir_band": (260.0, 520.0),
        "lfo_hz": 4.0,
    },
    "elev_stop": {
        "duration": 0.2,
        "volume": 0.65,
        "clunk_f1": 340.0,
        "clunk_f2": 230.0,
        "latch_freq": 780.0,
    },
    "elev_ding": {
        "duration": 0.6,
        "volume": 0.72,
        "freqs": (1046.5, 1318.5, 2637.0),
    },
    "elev_door": {
        "duration": 0.4,
        "volume": 0.50,
        "slide_band": (320.0, 1400.0),
        "motor_freq": 260.0,
    },
    "call_ok": {
        "duration": 0.15,
        "volume": 0.65,
        "freqs": (660.0, 990.0),
    },
    "call_denied": {
        "duration": 0.25,
        "volume": 0.68,
        "freqs": (250.0, 215.0),
    },
    "step_1": {
        "duration": 0.09,
        "volume": 0.09,
        "f_start": 165.0,
        "f_end": 95.0,
        "noise_band": (120.0, 360.0),
    },
    "step_2": {
        "duration": 0.09,
        "volume": 0.09,
        "f_start": 150.0,
        "f_end": 88.0,
        "noise_band": (110.0, 330.0),
    },
    "jump": {
        "duration": 0.2,
        "volume": 0.16,
        "f_start": 180.0,
        "f_end": 110.0,
        "air_band": (130.0, 380.0),
    },
    "land": {
        "duration": 0.12,
        "volume": 0.52,
        "f_start": 270.0,
        "f_end": 200.0,
        "noise_band": (250.0, 900.0),
    },
    "shot_player": {
        "duration": 0.15,
        "volume": 0.42,
        "f_start": 680.0,
        "f_end": 230.0,
        "puff_band": (700.0, 2400.0),
    },
    "shot_enemy": {
        "duration": 0.18,
        "volume": 0.45,
        "f_start": 440.0,
        "f_end": 205.0,
        "puff_band": (400.0, 1500.0),
    },
    "enemy_aim": {
        "duration": 0.25,
        "volume": 0.65,
        "freqs": (880.0, 1244.5),
    },
    "shield_block": {
        "duration": 0.25,
        "volume": 0.72,
        "freqs": (1180.0, 1890.0, 2740.0),
    },
    "kick_hit": {
        "duration": 0.2,
        "volume": 0.75,
        "f_start": 520.0,
        "f_end": 205.0,
        "snap_band": (600.0, 2200.0),
    },
    "shatter": {
        "duration": 0.5,
        "volume": 0.68,
        "min_freq": 420.0,
        "max_freq": 1650.0,
        "num_blocks": 11,
    },
    "lamp_break": {
        "duration": 0.6,
        "volume": 0.70,
        "glass_range": (1600.0, 4200.0),
        "thud_start": 280.0,
        "thud_end": 205.0,
    },
    "lights_out": {
        "duration": 0.5,
        "volume": 0.68,
        "f_start": 640.0,
        "f_end": 205.0,
        "click_freq": 920.0,
    },
    "secret_reveal": {
        "duration": 0.8,
        "volume": 0.75,
        "freqs": (392.0, 493.88, 587.33, 739.99, 987.77),
    },
    "door_seal": {
        "duration": 0.5,
        "volume": 0.68,
        "clunk_freq": 280.0,
        "beep_freq": 1100.0,
    },
    "door_enter": {
        "duration": 0.3,
        "volume": 0.55,
        "creak_start": 340.0,
        "creak_end": 460.0,
        "latch_freq": 620.0,
    },
    "doc_get": {
        "duration": 0.5,
        "volume": 0.78,
        "freqs": (587.33, 783.99, 1174.66),
    },
    "item_get": {
        "duration": 0.4,
        "volume": 0.75,
        "f_start": 330.0,
        "f_end": 880.0,
        "chime_freq": 1318.5,
    },
    "shield_warning": {
        "duration": 0.3,
        "volume": 0.70,
        "freqs": (987.77, 740.0),
    },
    "player_down": {
        "duration": 0.9,
        "volume": 0.78,
        "freqs": (659.25, 587.33, 493.88, 392.0),
    },
    "ui_tap": {
        "duration": 0.06,
        "volume": 0.55,
        "freq": 1250.0,
    },
    "stage_clear": {
        "duration": 1.8,
        "volume": 0.82,
        "freqs": (523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5),
    },
    "escape_car": {
        "duration": 2.0,
        "volume": 0.75,
        "idle_freq": 220.0,
        "rev_peak": 460.0,
        "away_end": 235.0,
    },
    "game_fail": {
        "duration": 1.2,
        "volume": 0.78,
        "freqs": (440.0, 415.30, 349.23, 293.66),
    },
}


# ==============================================================================
# DSP UTILITIES
# ==============================================================================
def make_time(duration: float) -> np.ndarray:
    n = int(round(duration * SAMPLE_RATE))
    return np.arange(n, dtype=np.float64) / SAMPLE_RATE


def phase_sweep(t: np.ndarray, f0: float, f1: float, exp_curve: bool = True) -> np.ndarray:
    if len(t) == 0:
        return np.array([], dtype=np.float64)
    u = np.linspace(0.0, 1.0, len(t), endpoint=False)
    if exp_curve:
        freqs = f0 * ((f1 / f0) ** u)
    else:
        freqs = f0 + (f1 - f0) * u
    phase = 2.0 * np.pi * np.cumsum(freqs) / SAMPLE_RATE
    return phase


def fft_bandpass(sig: np.ndarray, low_hz: float | None, high_hz: float | None) -> np.ndarray:
    n = len(sig)
    spec = np.fft.rfft(sig)
    freqs = np.fft.rfftfreq(n, d=1.0 / SAMPLE_RATE)
    mask = np.ones_like(freqs)
    if low_hz is not None and low_hz > 0:
        # Smooth 4th-order-like roll-off in frequency domain
        mask *= 1.0 / (1.0 + (low_hz / np.maximum(freqs, 1e-6)) ** 6)
        mask[0] = 0.0
    if high_hz is not None and high_hz > 0:
        mask *= 1.0 / (1.0 + (freqs / high_hz) ** 6)
    return np.fft.irfft(spec * mask, n=n)


def periodic_filtered_noise(n: int, low_hz: float, high_hz: float, rng: np.random.Generator) -> np.ndarray:
    # Synthesizing in rfft domain guarantees exact periodicity over n samples
    freqs = np.fft.rfftfreq(n, d=1.0 / SAMPLE_RATE)
    mag = np.ones_like(freqs)
    mag *= 1.0 / (1.0 + (low_hz / np.maximum(freqs, 1e-6)) ** 6)
    mag *= 1.0 / (1.0 + (freqs / high_hz) ** 6)
    mag[0] = 0.0
    phases = rng.uniform(0.0, 2.0 * np.pi, size=len(freqs))
    phases[0] = 0.0
    if n % 2 == 0:
        phases[-1] = 0.0
    spec = mag * np.exp(1j * phases)
    out = np.fft.irfft(spec, n=n)
    peak = np.max(np.abs(out))
    if peak > 0:
        out /= peak
    return out


def apply_edge_fades(sig: np.ndarray, fade_in_ms: float = 2.5, fade_out_ms: float = 8.0) -> np.ndarray:
    out = sig.copy()
    n = len(out)
    fi = min(int(SAMPLE_RATE * fade_in_ms / 1000.0), n // 3)
    fo = min(int(SAMPLE_RATE * fade_out_ms / 1000.0), n // 3)
    if fi > 0:
        out[:fi] *= 0.5 * (1.0 - np.cos(np.pi * np.arange(fi) / fi))
    if fo > 0:
        out[-fo:] *= 0.5 * (1.0 + np.cos(np.pi * np.arange(fo) / fo))
    return out


def normalize_peak(sig: np.ndarray, target_dbfs: float = PEAK_DBFS) -> np.ndarray:
    sig = sig - np.mean(sig)
    peak = np.max(np.abs(sig))
    if peak < 1e-12:
        return sig
    target_amp = 10.0 ** (target_dbfs / 20.0)
    return sig * (target_amp / peak)


def write_wav(filename: str, sig: np.ndarray) -> None:
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    path = os.path.join(OUTPUT_DIR, f"{filename}.wav")
    clipped = np.clip(sig, -0.9999, 0.9999)
    pcm = np.round(clipped * 32767.0).astype(np.int16)
    with wave.open(path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(pcm.tobytes())


# ==============================================================================
# SOUND SYNTHESIS FUNCTIONS
# ==============================================================================
def synth_elev_move_loop(cfg: dict, rng: np.random.Generator) -> np.ndarray:
    t = make_time(cfg["duration"])
    n = len(t)
    # Integer cycles per 1.0s for seamless looping
    f1 = round(cfg["base_freq"])
    f2 = round(cfg["harmonic_freq"])
    lfo_hz = round(cfg["lfo_hz"])
    lfo = 1.0 + 0.08 * np.sin(2.0 * np.pi * lfo_hz * t)
    hum = (
        0.55 * np.sin(2.0 * np.pi * f1 * t)
        + 0.25 * np.sin(2.0 * np.pi * f2 * t + 0.4)
        + 0.12 * np.sin(2.0 * np.pi * (f1 * 2.0) * t + 1.1)
    ) * lfo
    whir = periodic_filtered_noise(n, cfg["whir_band"][0], cfg["whir_band"][1], rng)
    sig = 0.70 * hum + 0.22 * whir
    # No edge fade on loop; periodic synthesis is already seamless
    return sig


def synth_elev_stop(cfg: dict, rng: np.random.Generator) -> np.ndarray:
    t = make_time(cfg["duration"])
    n = len(t)
    # Two-part mechanical "clunk-click"
    p1 = np.exp(-t * 42.0) * np.sin(2.0 * np.pi * cfg["clunk_f1"] * t)
    t2 = np.maximum(0.0, t - 0.038)
    mask2 = (t >= 0.038).astype(np.float64)
    p2 = mask2 * np.exp(-t2 * 36.0) * (
        0.7 * np.sin(2.0 * np.pi * cfg["clunk_f2"] * t2)
        + 0.35 * np.sin(2.0 * np.pi * cfg["latch_freq"] * t2)
    )
    noise = fft_bandpass(rng.standard_normal(n), 350.0, 2200.0) * np.exp(-t * 50.0)
    sig = 0.65 * p1 + 0.75 * p2 + 0.25 * noise
    return apply_edge_fades(sig, fade_in_ms=1.5, fade_out_ms=10.0)


def synth_elev_ding(cfg: dict, rng: np.random.Generator) -> np.ndarray:
    t = make_time(cfg["duration"])
    f1, f2, f3 = cfg["freqs"]
    bell = (
        0.70 * np.sin(2.0 * np.pi * f1 * t) * np.exp(-t * 5.2)
        + 0.35 * np.sin(2.0 * np.pi * f2 * t) * np.exp(-t * 7.5)
        + 0.18 * np.sin(2.0 * np.pi * f3 * t) * np.exp(-t * 14.0)
    )
    # Subtle second harmonic shimmer
    shimmer = 0.15 * np.sin(2.0 * np.pi * (f1 * 2.0) * t) * np.exp(-t * 11.0)
    sig = bell + shimmer
    return apply_edge_fades(sig, fade_in_ms=2.0, fade_out_ms=15.0)


def synth_elev_door(cfg: dict, rng: np.random.Generator) -> np.ndarray:
    t = make_time(cfg["duration"])
    n = len(t)
    # Smooth pneumatic slide with bell-shaped envelope
    env = np.sin(np.pi * (t / cfg["duration"])) ** 0.8
    raw = rng.standard_normal(n)
    slide = fft_bandpass(raw, cfg["slide_band"][0], cfg["slide_band"][1])
    slide /= np.max(np.abs(slide)) + 1e-12
    motor = np.sin(phase_sweep(t, cfg["motor_freq"], cfg["motor_freq"] * 1.15)) * 0.28
    # Soft end-stop tap
    t_end = np.maximum(0.0, t - 0.32)
    stop_tap = (t >= 0.32) * np.exp(-t_end * 55.0) * np.sin(2.0 * np.pi * 310.0 * t_end) * 0.45
    sig = (0.70 * slide + motor) * env + stop_tap
    return apply_edge_fades(sig, fade_in_ms=4.0, fade_out_ms=10.0)


def synth_call_ok(cfg: dict, rng: np.random.Generator) -> np.ndarray:
    t = make_time(cfg["duration"])
    f1, f2 = cfg["freqs"]
    split = 0.055
    s1 = (t < split) * np.sin(2.0 * np.pi * f1 * t) * np.exp(-t * 18.0)
    t2 = np.maximum(0.0, t - split)
    s2 = (t >= split) * np.sin(2.0 * np.pi * f2 * t2) * np.exp(-t2 * 16.0)
    sig = 0.8 * s1 + s2
    return apply_edge_fades(sig, fade_in_ms=2.0, fade_out_ms=8.0)


def synth_call_denied(cfg: dict, rng: np.random.Generator) -> np.ndarray:
    t = make_time(cfg["duration"])
    f1, f2 = cfg["freqs"]
    # Two short low buzzes
    def buzz(freq, local_t):
        return (
            0.7 * np.sin(2.0 * np.pi * freq * local_t)
            + 0.28 * np.sin(2.0 * np.pi * freq * 2.0 * local_t)
            + 0.14 * np.sin(2.0 * np.pi * freq * 3.0 * local_t)
        )

    b1 = (t < 0.095) * buzz(f1, t) * np.exp(-t * 12.0)
    t2 = np.maximum(0.0, t - 0.12)
    b2 = (t >= 0.12) * buzz(f2, t2) * np.exp(-t2 * 11.0)
    sig = b1 + b2
    return apply_edge_fades(sig, fade_in_ms=2.0, fade_out_ms=10.0)


def _synth_step(cfg: dict, rng: np.random.Generator) -> np.ndarray:
    t = make_time(cfg["duration"])
    n = len(t)
    # Heavy, muffled low-mid sole thud with minimal dark contact (no hiss or pop)
    thud = np.sin(phase_sweep(t, cfg["f_start"], cfg["f_end"])) * np.exp(-t * 46.0)
    contact = fft_bandpass(rng.standard_normal(n), cfg["noise_band"][0], cfg["noise_band"][1])
    contact = contact / (np.max(np.abs(contact)) + 1e-12) * np.exp(-t * 52.0)
    sig = 0.80 * thud + 0.20 * contact
    return apply_edge_fades(sig, fade_in_ms=5.0, fade_out_ms=12.0)


def synth_step_1(cfg: dict, rng: np.random.Generator) -> np.ndarray:
    return _synth_step(cfg, rng)


def synth_step_2(cfg: dict, rng: np.random.Generator) -> np.ndarray:
    return _synth_step(cfg, rng)


def synth_jump(cfg: dict, rng: np.random.Generator) -> np.ndarray:
    t = make_time(cfg["duration"])
    n = len(t)
    u = t / cfg["duration"]
    # Heavy, quiet burglar push-off thump + dark low-frequency cloth/air motion
    push = np.sin(phase_sweep(t, cfg["f_start"], cfg["f_end"])) * np.exp(-t * 28.0)
    air = fft_bandpass(rng.standard_normal(n), cfg["air_band"][0], cfg["air_band"][1])
    air /= np.max(np.abs(air)) + 1e-12
    air_env = (np.sin(np.pi * u) ** 1.1) * np.exp(-t * 9.0)
    sig = 0.55 * push + 0.45 * air * air_env
    return apply_edge_fades(sig, fade_in_ms=6.0, fade_out_ms=18.0)


def synth_land(cfg: dict, rng: np.random.Generator) -> np.ndarray:
    t = make_time(cfg["duration"])
    n = len(t)
    thud = np.sin(phase_sweep(t, cfg["f_start"], cfg["f_end"])) * np.exp(-t * 34.0)
    puff = fft_bandpass(rng.standard_normal(n), cfg["noise_band"][0], cfg["noise_band"][1])
    puff = puff / (np.max(np.abs(puff)) + 1e-12) * np.exp(-t * 42.0)
    sig = 0.72 * thud + 0.28 * puff
    return apply_edge_fades(sig, fade_in_ms=1.5, fade_out_ms=8.0)


def synth_shot_player(cfg: dict, rng: np.random.Generator) -> np.ndarray:
    t = make_time(cfg["duration"])
    n = len(t)
    # Silenced spy pistol: tight damped "thwip" + soft air puff
    thwip = np.sin(phase_sweep(t, cfg["f_start"], cfg["f_end"])) * np.exp(-t * 44.0)
    puff = fft_bandpass(rng.standard_normal(n), cfg["puff_band"][0], cfg["puff_band"][1])
    puff = puff / (np.max(np.abs(puff)) + 1e-12) * np.exp(-t * 36.0)
    sig = 0.62 * thwip + 0.42 * puff
    return apply_edge_fades(sig, fade_in_ms=1.2, fade_out_ms=10.0)


def synth_shot_enemy(cfg: dict, rng: np.random.Generator) -> np.ndarray:
    t = make_time(cfg["duration"])
    n = len(t)
    # Distinct lower-pitched enemy shot with subtle brassy overtone
    ph = phase_sweep(t, cfg["f_start"], cfg["f_end"])
    body = (0.75 * np.sin(ph) + 0.30 * np.sin(2.0 * ph)) * np.exp(-t * 28.0)
    puff = fft_bandpass(rng.standard_normal(n), cfg["puff_band"][0], cfg["puff_band"][1])
    puff = puff / (np.max(np.abs(puff)) + 1e-12) * np.exp(-t * 32.0)
    sig = 0.72 * body + 0.32 * puff
    return apply_edge_fades(sig, fade_in_ms=1.5, fade_out_ms=10.0)


def synth_enemy_aim(cfg: dict, rng: np.random.Generator) -> np.ndarray:
    t = make_time(cfg["duration"])
    f1, f2 = cfg["freqs"]
    # Quick spy-radar alert double-blip
    p1 = (t < 0.08) * np.sin(2.0 * np.pi * f1 * t) * np.exp(-t * 20.0)
    t2 = np.maximum(0.0, t - 0.095)
    p2 = (t >= 0.095) * np.sin(2.0 * np.pi * f2 * t2) * np.exp(-t2 * 16.0)
    sig = 0.75 * p1 + p2
    return apply_edge_fades(sig, fade_in_ms=2.0, fade_out_ms=10.0)


def synth_shield_block(cfg: dict, rng: np.random.Generator) -> np.ndarray:
    t = make_time(cfg["duration"])
    f1, f2, f3 = cfg["freqs"]
    # Metallic ricochet "ting" with slight upward pitch shimmer
    p1 = np.sin(phase_sweep(t, f1, f1 * 1.03)) * np.exp(-t * 14.0)
    p2 = 0.55 * np.sin(phase_sweep(t, f2, f2 * 0.98)) * np.exp(-t * 19.0)
    p3 = 0.30 * np.sin(2.0 * np.pi * f3 * t) * np.exp(-t * 26.0)
    sig = p1 + p2 + p3
    return apply_edge_fades(sig, fade_in_ms=1.5, fade_out_ms=12.0)


def synth_kick_hit(cfg: dict, rng: np.random.Generator) -> np.ndarray:
    t = make_time(cfg["duration"])
    n = len(t)
    # Cartoonish "puck/bonk" without harshness
    bonk = np.sin(phase_sweep(t, cfg["f_start"], cfg["f_end"])) * np.exp(-t * 26.0)
    snap = fft_bandpass(rng.standard_normal(n), cfg["snap_band"][0], cfg["snap_band"][1])
    snap = snap / (np.max(np.abs(snap)) + 1e-12) * np.exp(-t * 48.0)
    sig = 0.76 * bonk + 0.34 * snap
    return apply_edge_fades(sig, fade_in_ms=1.5, fade_out_ms=10.0)


def synth_shatter(cfg: dict, rng: np.random.Generator) -> np.ndarray:
    t = make_time(cfg["duration"])
    n = len(t)
    sig = np.zeros(n, dtype=np.float64)
    # Cascading light toy-block clacks
    times = np.sort(rng.uniform(0.0, 0.34, size=cfg["num_blocks"]))
    times[0] = 0.0  # Ensure no leading silence
    for idx, t0 in enumerate(times):
        start = int(t0 * SAMPLE_RATE)
        dur = min(int(0.075 * SAMPLE_RATE), n - start)
        if dur <= 10:
            continue
        lt = np.arange(dur, dtype=np.float64) / SAMPLE_RATE
        freq = rng.uniform(cfg["min_freq"], cfg["max_freq"])
        amp = (0.95 - 0.45 * (idx / cfg["num_blocks"])) * rng.uniform(0.7, 1.0)
        clack = (
            np.sin(2.0 * np.pi * freq * lt)
            + 0.35 * np.sin(2.0 * np.pi * freq * 1.52 * lt)
        ) * np.exp(-lt * 65.0)
        sig[start : start + dur] += amp * clack
    return apply_edge_fades(sig, fade_in_ms=1.5, fade_out_ms=15.0)


def synth_lamp_break(cfg: dict, rng: np.random.Generator) -> np.ndarray:
    t = make_time(cfg["duration"])
    n = len(t)
    sig = np.zeros(n, dtype=np.float64)
    # Sparkling glass shards in first 0.28s
    for i in range(9):
        t0 = 0.0 if i == 0 else rng.uniform(0.01, 0.26)
        start = int(t0 * SAMPLE_RATE)
        dur = min(int(0.11 * SAMPLE_RATE), n - start)
        if dur <= 10:
            continue
        lt = np.arange(dur, dtype=np.float64) / SAMPLE_RATE
        freq = rng.uniform(cfg["glass_range"][0], cfg["glass_range"][1])
        shard = np.sin(2.0 * np.pi * freq * lt) * np.exp(-lt * 42.0)
        sig[start : start + dur] += 0.45 * shard
    # Cartoon thud at 0.30s
    t0_thud = 0.30
    mask = t >= t0_thud
    lt_thud = np.maximum(0.0, t - t0_thud)
    thud = mask * np.sin(phase_sweep(lt_thud, cfg["thud_start"], cfg["thud_end"])) * np.exp(-lt_thud * 22.0)
    sig += 0.85 * thud
    return apply_edge_fades(sig, fade_in_ms=1.5, fade_out_ms=15.0)


def synth_lights_out(cfg: dict, rng: np.random.Generator) -> np.ndarray:
    t = make_time(cfg["duration"])
    # Initial relay switch click
    click = np.sin(2.0 * np.pi * cfg["click_freq"] * t) * np.exp(-t * 95.0) * 0.55
    # Power-down descending hum
    ph = phase_sweep(t, cfg["f_start"], cfg["f_end"], exp_curve=True)
    hum = (0.75 * np.sin(ph) + 0.25 * np.sin(2.0 * ph)) * np.exp(-t * 4.8)
    sig = click + hum
    return apply_edge_fades(sig, fade_in_ms=2.0, fade_out_ms=18.0)


def synth_secret_reveal(cfg: dict, rng: np.random.Generator) -> np.ndarray:
    t = make_time(cfg["duration"])
    n = len(t)
    sig = np.zeros(n, dtype=np.float64)
    freqs = cfg["freqs"]
    step = 0.11
    for i, f in enumerate(freqs):
        t0 = i * step
        start = int(t0 * SAMPLE_RATE)
        lt = np.arange(n - start, dtype=np.float64) / SAMPLE_RATE
        tone = (
            0.70 * np.sin(2.0 * np.pi * f * lt)
            + 0.30 * np.sin(2.0 * np.pi * f * 2.0 * lt)
        ) * np.exp(-lt * 5.5)
        sig[start:] += tone * (0.7 + 0.08 * i)
    return apply_edge_fades(sig, fade_in_ms=3.0, fade_out_ms=25.0)


def synth_door_seal(cfg: dict, rng: np.random.Generator) -> np.ndarray:
    t = make_time(cfg["duration"])
    n = len(t)
    # Mechanical bolt clunk ("cheol-keok")
    c1 = np.sin(2.0 * np.pi * cfg["clunk_freq"] * t) * np.exp(-t * 45.0)
    t_b = np.maximum(0.0, t - 0.06)
    c2 = (t >= 0.06) * np.sin(2.0 * np.pi * (cfg["clunk_freq"] * 0.82) * t_b) * np.exp(-t_b * 38.0)
    noise = fft_bandpass(rng.standard_normal(n), 400.0, 2000.0)
    noise = noise / (np.max(np.abs(noise)) + 1e-12) * np.exp(-t * 30.0) * 0.25
    # Electronic lock beep ("ppik") at 0.24s
    t_beep = np.maximum(0.0, t - 0.24)
    beep = (t >= 0.24) * (t < 0.42) * np.sin(2.0 * np.pi * cfg["beep_freq"] * t_beep) * np.exp(-t_beep * 12.0)
    sig = 0.7 * c1 + 0.75 * c2 + noise + 0.85 * beep
    return apply_edge_fades(sig, fade_in_ms=2.0, fade_out_ms=12.0)


def synth_door_enter(cfg: dict, rng: np.random.Generator) -> np.ndarray:
    t = make_time(cfg["duration"])
    n = len(t)
    # Latch + brief swing whoosh
    latch = np.sin(2.0 * np.pi * cfg["latch_freq"] * t) * np.exp(-t * 55.0) * 0.6
    swing_env = np.sin(np.pi * np.clip((t - 0.03) / 0.25, 0.0, 1.0))
    swing = np.sin(phase_sweep(t, cfg["creak_start"], cfg["creak_end"])) * swing_env * 0.45
    air = fft_bandpass(rng.standard_normal(n), 300.0, 1500.0)
    air = air / (np.max(np.abs(air)) + 1e-12) * swing_env * 0.35
    sig = latch + swing + air
    return apply_edge_fades(sig, fade_in_ms=2.0, fade_out_ms=12.0)


def synth_doc_get(cfg: dict, rng: np.random.Generator) -> np.ndarray:
    t = make_time(cfg["duration"])
    n = len(t)
    sig = np.zeros(n, dtype=np.float64)
    note_starts = [0.0, 0.09, 0.18]
    for i, (t0, f) in enumerate(zip(note_starts, cfg["freqs"])):
        start = int(t0 * SAMPLE_RATE)
        lt = np.arange(n - start, dtype=np.float64) / SAMPLE_RATE
        # Bright retro triangle-like tone
        tone = (
            0.75 * np.sin(2.0 * np.pi * f * lt)
            + 0.22 * np.sin(2.0 * np.pi * f * 2.0 * lt)
            + 0.10 * np.sin(2.0 * np.pi * f * 3.0 * lt)
        ) * np.exp(-lt * (12.0 if i < 2 else 6.5))
        sig[start:] += tone
    return apply_edge_fades(sig, fade_in_ms=2.0, fade_out_ms=15.0)


def synth_item_get(cfg: dict, rng: np.random.Generator) -> np.ndarray:
    t = make_time(cfg["duration"])
    # Rising protective shield hum + bright activation chime
    ph = phase_sweep(t, cfg["f_start"], cfg["f_end"], exp_curve=True)
    shield_hum = (0.65 * np.sin(ph) + 0.30 * np.sin(1.5 * ph)) * np.exp(-t * 4.5)
    t_chime = np.maximum(0.0, t - 0.14)
    chime = (t >= 0.14) * np.sin(2.0 * np.pi * cfg["chime_freq"] * t_chime) * np.exp(-t_chime * 9.0) * 0.75
    sig = shield_hum + chime
    return apply_edge_fades(sig, fade_in_ms=3.0, fade_out_ms=15.0)


def synth_shield_warning(cfg: dict, rng: np.random.Generator) -> np.ndarray:
    t = make_time(cfg["duration"])
    f1, f2 = cfg["freqs"]
    b1 = (t < 0.09) * np.sin(2.0 * np.pi * f1 * t) * np.exp(-t * 16.0)
    t2 = np.maximum(0.0, t - 0.14)
    b2 = (t >= 0.14) * np.sin(2.0 * np.pi * f2 * t2) * np.exp(-t2 * 14.0)
    sig = b1 + b2
    return apply_edge_fades(sig, fade_in_ms=2.0, fade_out_ms=10.0)


def synth_player_down(cfg: dict, rng: np.random.Generator) -> np.ndarray:
    t = make_time(cfg["duration"])
    n = len(t)
    sig = np.zeros(n, dtype=np.float64)
    starts = [0.0, 0.18, 0.36, 0.54]
    for i, (t0, f) in enumerate(zip(starts, cfg["freqs"])):
        start = int(t0 * SAMPLE_RATE)
        dur = n - start if i == 3 else int(0.17 * SAMPLE_RATE)
        lt = np.arange(dur, dtype=np.float64) / SAMPLE_RATE
        # Slight cartoon pitch droop on the final note
        if i == 3:
            ph = phase_sweep(lt, f, f * 0.82)
        else:
            ph = 2.0 * np.pi * f * lt
        tone = (0.75 * np.sin(ph) + 0.25 * np.sin(2.0 * ph)) * np.exp(-lt * (7.0 if i < 3 else 4.2))
        sig[start : start + dur] += tone
    return apply_edge_fades(sig, fade_in_ms=2.5, fade_out_ms=20.0)


def synth_ui_tap(cfg: dict, rng: np.random.Generator) -> np.ndarray:
    t = make_time(cfg["duration"])
    sig = np.sin(2.0 * np.pi * cfg["freq"] * t) * np.exp(-t * 95.0)
    return apply_edge_fades(sig, fade_in_ms=1.0, fade_out_ms=6.0)


def synth_stage_clear(cfg: dict, rng: np.random.Generator) -> np.ndarray:
    t = make_time(cfg["duration"])
    n = len(t)
    sig = np.zeros(n, dtype=np.float64)
    # Original upbeat spy-jazz victory fanfare
    notes = [
        (0.00, 0.14, cfg["freqs"][0]),
        (0.15, 0.14, cfg["freqs"][1]),
        (0.30, 0.14, cfg["freqs"][2]),
        (0.46, 0.26, cfg["freqs"][3]),
        (0.74, 0.16, cfg["freqs"][4]),
        (0.92, 0.85, cfg["freqs"][5]),
    ]
    for t0, dur_s, f in notes:
        start = int(t0 * SAMPLE_RATE)
        dur = min(int(dur_s * SAMPLE_RATE), n - start)
        lt = np.arange(dur, dtype=np.float64) / SAMPLE_RATE
        vib = 1.0 + (0.006 * np.sin(2.0 * np.pi * 6.0 * lt) if dur_s > 0.4 else 0.0)
        ph = 2.0 * np.pi * np.cumsum(np.full(dur, f) * vib) / SAMPLE_RATE
        tone = (
            0.68 * np.sin(ph)
            + 0.28 * np.sin(2.0 * ph)
            + 0.12 * np.sin(3.0 * ph)
        ) * np.exp(-lt * (5.5 if dur_s < 0.4 else 2.4))
        sig[start : start + dur] += tone
    # Supporting fifth harmony on final chord
    start_f = int(0.92 * SAMPLE_RATE)
    lt_f = np.arange(n - start_f, dtype=np.float64) / SAMPLE_RATE
    sig[start_f:] += 0.35 * np.sin(2.0 * np.pi * 783.99 * lt_f) * np.exp(-lt_f * 2.6)
    return apply_edge_fades(sig, fade_in_ms=3.0, fade_out_ms=30.0)


def synth_escape_car(cfg: dict, rng: np.random.Generator) -> np.ndarray:
    t = make_time(cfg["duration"])
    n = len(t)
    # Segment 1 (0.0-0.45s): starter crank pulses
    # Segment 2 (0.45-1.15s): engine rev up
    # Segment 3 (1.15-2.00s): driving away (Doppler pitch drop + fade)
    freq_curve = np.empty(n, dtype=np.float64)
    amp_curve = np.ones(n, dtype=np.float64)
    for i, ti in enumerate(t):
        if ti < 0.45:
            freq_curve[i] = cfg["idle_freq"] * (1.0 + 0.18 * np.sin(2.0 * np.pi * 9.0 * ti))
            amp_curve[i] = 0.55 + 0.35 * np.sin(2.0 * np.pi * 9.0 * ti)
        elif ti < 1.10:
            u = (ti - 0.45) / 0.65
            freq_curve[i] = cfg["idle_freq"] + (cfg["rev_peak"] - cfg["idle_freq"]) * (u ** 0.8)
            amp_curve[i] = 0.75 + 0.25 * u
        else:
            u = (ti - 1.10) / 0.90
            freq_curve[i] = cfg["rev_peak"] - (cfg["rev_peak"] - cfg["away_end"]) * (u ** 0.7)
            amp_curve[i] = (1.0 - u) ** 1.35

    ph = 2.0 * np.pi * np.cumsum(freq_curve) / SAMPLE_RATE
    engine = (
        0.60 * np.sin(ph)
        + 0.30 * np.sin(1.5 * ph)
        + 0.18 * np.sin(2.0 * ph)
    )
    road_noise = fft_bandpass(rng.standard_normal(n), 240.0, 1200.0)
    road_noise /= np.max(np.abs(road_noise)) + 1e-12
    sig = (engine + 0.22 * road_noise) * amp_curve
    return apply_edge_fades(sig, fade_in_ms=3.0, fade_out_ms=35.0)


def synth_game_fail(cfg: dict, rng: np.random.Generator) -> np.ndarray:
    t = make_time(cfg["duration"])
    n = len(t)
    sig = np.zeros(n, dtype=np.float64)
    notes = [
        (0.00, 0.24, cfg["freqs"][0]),
        (0.24, 0.24, cfg["freqs"][1]),
        (0.48, 0.24, cfg["freqs"][2]),
        (0.72, 0.48, cfg["freqs"][3]),
    ]
    for i, (t0, dur_s, f) in enumerate(notes):
        start = int(t0 * SAMPLE_RATE)
        dur = min(int(dur_s * SAMPLE_RATE), n - start)
        lt = np.arange(dur, dtype=np.float64) / SAMPLE_RATE
        if i == 3:
            ph = phase_sweep(lt, f, f * 0.88)
        else:
            ph = 2.0 * np.pi * f * lt
        tone = (0.72 * np.sin(ph) + 0.25 * np.sin(2.0 * ph)) * np.exp(-lt * (4.5 if i < 3 else 3.2))
        sig[start : start + dur] += tone
    return apply_edge_fades(sig, fade_in_ms=3.0, fade_out_ms=25.0)


SYNTH_MAP = {
    "elev_move_loop": synth_elev_move_loop,
    "elev_stop": synth_elev_stop,
    "elev_ding": synth_elev_ding,
    "elev_door": synth_elev_door,
    "call_ok": synth_call_ok,
    "call_denied": synth_call_denied,
    "step_1": synth_step_1,
    "step_2": synth_step_2,
    "jump": synth_jump,
    "land": synth_land,
    "shot_player": synth_shot_player,
    "shot_enemy": synth_shot_enemy,
    "enemy_aim": synth_enemy_aim,
    "shield_block": synth_shield_block,
    "kick_hit": synth_kick_hit,
    "shatter": synth_shatter,
    "lamp_break": synth_lamp_break,
    "lights_out": synth_lights_out,
    "secret_reveal": synth_secret_reveal,
    "door_seal": synth_door_seal,
    "door_enter": synth_door_enter,
    "doc_get": synth_doc_get,
    "item_get": synth_item_get,
    "shield_warning": synth_shield_warning,
    "player_down": synth_player_down,
    "ui_tap": synth_ui_tap,
    "stage_clear": synth_stage_clear,
    "escape_car": synth_escape_car,
    "game_fail": synth_game_fail,
}


def main() -> None:
    args = sys.argv[1:]
    force = "--force" in args
    targets = [a for a in args if a != "--force"]
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    volumes = {}
    generated = 0
    skipped = 0

    for name, cfg in SFX_CONFIG.items():
        volumes[name] = cfg["volume"]
        if targets and name not in targets:
            continue
        out_path = os.path.join(OUTPUT_DIR, f"{name}.wav")
        if not targets and not force and os.path.exists(out_path):
            skipped += 1
            continue
        rng = np.random.default_rng(RANDOM_SEED ^ zlib.crc32(name.encode("utf-8")))
        synth_fn = SYNTH_MAP[name]
        raw_sig = synth_fn(cfg, rng)
        norm_sig = normalize_peak(raw_sig, PEAK_DBFS)
        write_wav(name, norm_sig)
        generated += 1

    volumes_path = os.path.join(OUTPUT_DIR, "volumes.json")
    with open(volumes_path, "w", encoding="utf-8") as vf:
        json.dump(volumes, vf, indent=2, ensure_ascii=False)
        vf.write("\n")

    print(f"Generated {generated} WAV files (skipped {skipped} existing) and {volumes_path} in '{OUTPUT_DIR}/'.")


if __name__ == "__main__":
    main()
