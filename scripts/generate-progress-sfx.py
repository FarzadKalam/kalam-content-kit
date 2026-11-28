"""Reproduce the kit's authored progress cue (delegates to clean SFX synthesizer)."""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import importlib
sfx_mod = importlib.import_module("generate-sfx")

if __name__ == "__main__":
    dest = Path(__file__).resolve().parents[1] / "assets" / "sfx" / "progress-rise.wav"
    dest.parent.mkdir(parents=True, exist_ok=True)
    sfx_mod._write_wav(dest, sfx_mod.synth_progress_rise())
