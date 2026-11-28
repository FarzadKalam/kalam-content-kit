"""Deterministic, clean (hiss-free & click-free) 48kHz PCM SFX synthesizer for Kalam Content Kit.

Replaces harsh broadband white-noise textures with band-limited, smooth zero-crossing
synthesized effects so HyperFrames renders stay clear at -18 to -14 LUFS with zero static ('خش').
"""
from pathlib import Path
import math
import struct
import wave

RATE = 48000
ASSETS_DIR = Path(__file__).resolve().parents[1] / "assets" / "sfx"


def _hann_fade(samples: list[float], fade_in_s: float = 0.006, fade_out_s: float = 0.024) -> list[float]:
    n = len(samples)
    fi = min(n // 2, max(1, round(fade_in_s * RATE)))
    fo = min(n // 2, max(1, round(fade_out_s * RATE)))
    out = list(samples)
    for i in range(fi):
        out[i] *= 0.5 * (1.0 - math.cos(math.pi * i / fi))
    for i in range(fo):
        idx = n - 1 - i
        out[idx] *= 0.5 * (1.0 - math.cos(math.pi * i / fo))
    # Remove any tiny DC offset and pin exact zero endpoints
    mean = sum(out) / n if n else 0.0
    for i in range(n):
        w = min(1.0, i / max(1, fi), (n - 1 - i) / max(1, fo))
        out[i] -= mean * w
    if n:
        out[0] = 0.0
        out[-1] = 0.0
    return out


def _lowpass_zero_phase(samples: list[float], passes: int = 3, radius: int = 12) -> list[float]:
    """Smooth moving-average low-pass applied forward/backward (zero phase shift)."""
    buf = list(samples)
    n = len(buf)
    k = 2 * radius + 1
    for _ in range(passes):
        nxt = [0.0] * n
        acc = sum(buf[: min(n, radius + 1)])
        for i in range(n):
            add_idx = i + radius + 1
            rem_idx = i - radius
            if add_idx < n:
                acc += buf[add_idx]
            if rem_idx - 1 >= 0:
                acc -= buf[rem_idx - 1]
            nxt[i] = acc / k
        buf = nxt
    return buf


def _normalize_peak(samples: list[float], target_peak: float) -> list[float]:
    mx = max((abs(x) for x in samples), default=0.0)
    if mx <= 1e-9:
        return samples
    scale = target_peak / mx
    return [max(-0.99, min(0.99, x * scale)) for x in samples]


def _write_wav(path: Path, samples: list[float]) -> None:
    pcm = bytearray()
    for s in samples:
        val = max(-32767, min(32767, round(s * 32767.0)))
        pcm.extend(struct.pack("<h", val))
    with wave.open(str(path), "wb") as wf:
        wf.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
        wf.writeframes(pcm)


def synth_soft_sweep(seconds: float = 0.42) -> list[float]:
    """Silky warm air sweep using smooth detuned low-mid harmonics + filtered low-band breath."""
    n = round(RATE * seconds)
    p1 = p2 = p3 = 0.0
    out = []
    # Smooth deterministic low-passed warm air component (strictly < 900Hz, zero high-freq hiss)
    seed = 1337
    raw_breath = []
    for _ in range(n):
        seed = (1103515245 * seed + 12345) & 0x7FFFFFFF
        raw_breath.append(((seed / 0x7FFFFFFF) * 2.0 - 1.0))
    warm_air = _lowpass_zero_phase(raw_breath, passes=4, radius=24)
    warm_air = _normalize_peak(warm_air, 0.35)

    for i in range(n):
        u = i / max(1, n - 1)
        bell = math.sin(math.pi * u) ** 1.35
        freq = 165.0 + 320.0 * math.sin(math.pi * (u ** 0.85))
        p1 += 2.0 * math.pi * freq / RATE
        p2 += 2.0 * math.pi * (freq * 1.498) / RATE
        p3 += 2.0 * math.pi * (freq * 0.5) / RATE
        tone = 0.58 * math.sin(p1) + 0.24 * math.sin(p2) + 0.28 * math.sin(p3)
        out.append(bell * (0.62 * tone + 0.38 * warm_air[i]))
    return _normalize_peak(_hann_fade(out, 0.014, 0.045), 0.55)


def synth_pop(seconds: float = 0.18) -> list[float]:
    """Round clean kinetic bubble pop with zero click."""
    n = round(RATE * seconds)
    phase = 0.0
    out = []
    for i in range(n):
        t = i / RATE
        freq = 175.0 + 345.0 * math.exp(-t / 0.022)
        phase += 2.0 * math.pi * freq / RATE
        env = (1.0 - math.exp(-t / 0.004)) * math.exp(-t / 0.042)
        out.append(env * (0.86 * math.sin(phase) + 0.14 * math.sin(2.0 * phase)))
    return _normalize_peak(_hann_fade(out, 0.005, 0.028), 0.58)


def synth_paper(seconds: float = 0.24) -> list[float]:
    """Warm soft tactile card-settle / damped muted brush (zero white-noise static)."""
    n = round(RATE * seconds)
    p1 = p2 = 0.0
    seed = 9001
    raw = []
    for _ in range(n):
        seed = (1664525 * seed + 1013904223) & 0xFFFFFFFF
        raw.append(((seed / 0xFFFFFFFF) * 2.0 - 1.0))
    warm_tex = _lowpass_zero_phase(raw, passes=4, radius=28)
    warm_tex = _normalize_peak(warm_tex, 0.32)

    out = []
    for i in range(n):
        t = i / RATE
        u = i / max(1, n - 1)
        f1 = 115.0 + 95.0 * math.exp(-t / 0.032)
        f2 = 240.0 + 110.0 * math.exp(-t / 0.025)
        p1 += 2.0 * math.pi * f1 / RATE
        p2 += 2.0 * math.pi * f2 / RATE
        env = math.sin(math.pi * (u ** 0.75)) * math.exp(-t / 0.068)
        body = 0.65 * math.sin(p1) + 0.22 * math.sin(p2) + 0.35 * warm_tex[i]
        out.append(env * body)
    return _normalize_peak(_hann_fade(out, 0.008, 0.035), 0.50)


def synth_stamp_hit(seconds: float = 0.26) -> list[float]:
    """Deep warm editorial sub-impact without harsh high-frequency snap/static."""
    n = round(RATE * seconds)
    p1 = p2 = 0.0
    out = []
    for i in range(n):
        t = i / RATE
        f_sub = 54.0 + 128.0 * math.exp(-t / 0.026)
        f_body = 148.0 + 135.0 * math.exp(-t / 0.016)
        p1 += 2.0 * math.pi * f_sub / RATE
        p2 += 2.0 * math.pi * f_body / RATE
        env_sub = (1.0 - math.exp(-t / 0.003)) * math.exp(-t / 0.075)
        env_body = (1.0 - math.exp(-t / 0.0025)) * math.exp(-t / 0.028)
        out.append(0.75 * env_sub * math.sin(p1) + 0.35 * env_body * math.sin(p2))
    return _normalize_peak(_hann_fade(out, 0.004, 0.035), 0.60)


def synth_scan_ping(seconds: float = 0.26) -> list[float]:
    """Clean glassy harmonic chime."""
    n = round(RATE * seconds)
    p1 = p2 = 0.0
    out = []
    for i in range(n):
        t = i / RATE
        p1 += 2.0 * math.pi * 740.0 / RATE
        p2 += 2.0 * math.pi * 1110.0 / RATE
        env1 = (1.0 - math.exp(-t / 0.006)) * math.exp(-t / 0.072)
        env2 = (1.0 - math.exp(-t / 0.006)) * math.exp(-t / 0.052)
        out.append(0.76 * env1 * math.sin(p1) + 0.24 * env2 * math.sin(p2))
    return _normalize_peak(_hann_fade(out, 0.005, 0.035), 0.48)


def synth_progress_rise(seconds: float = 1.60) -> list[float]:
    """Deterministic additive sine cue for counters/progress bars."""
    n = round(RATE * seconds)
    phase = 0.0
    out = []
    for i in range(n):
        t = i / RATE
        phase += 2.0 * math.pi * (260.0 + 560.0 * (t / seconds) ** 1.4) / RATE
        env = min(1.0, t / 0.06, (seconds - t) / 0.14)
        out.append(env * (0.85 * math.sin(phase) + 0.15 * math.sin(2.0 * phase)))
    return _normalize_peak(_hann_fade(out, 0.04, 0.12), 0.46)


def generate_all(target_dir: Path = ASSETS_DIR) -> None:
    target_dir.mkdir(parents=True, exist_ok=True)
    builders = {
        "soft-sweep.wav": synth_soft_sweep,
        "pop.wav": synth_pop,
        "paper.wav": synth_paper,
        "stamp-hit.wav": synth_stamp_hit,
        "scan-ping.wav": synth_scan_ping,
        "progress-rise.wav": synth_progress_rise,
    }
    for name, fn in builders.items():
        _write_wav(target_dir / name, fn())


if __name__ == "__main__":
    generate_all()
    print(f"Generated clean SFX pack in {ASSETS_DIR}")
