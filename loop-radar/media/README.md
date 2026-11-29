# Reproduce the guide and animated walkthrough

These optional tools do not change the dependency-free browser application.
The script is in `scenes.json`; each scene has a truthful current/proposed label.
The video is an animated demonstration using synthetic data, not a screen recording.

Use Python 3.12 and install `requirements.txt` in an isolated environment.
The renderer uses `/System/Library/Fonts/Supplemental/Arial.ttf`, Arial Bold and
Courier New Bold on macOS. Change these font constants for another operating system.
`imageio-ffmpeg` supplies the local encoder.

```sh
python3.12 -m venv /tmp/loop-radar-media
/tmp/loop-radar-media/bin/pip install -r media/requirements.txt
mkdir -p /path/to/deliverables/models
```

Download the MIT-licensed official Whisper checkpoints, keeping their names:

```sh
curl -L --fail -o /path/to/deliverables/models/whisper-tiny.en.pt \
  https://openaipublic.azureedge.net/main/whisper/models/d3dd57d32accea0b295c96e26691aa14d8822fac7d9d27d5dc00b4ca2826dd03/tiny.en.pt
curl -L --fail -o /path/to/deliverables/models/whisper-base.en.pt \
  https://openaipublic.azureedge.net/main/whisper/models/25a8566e1d0c1e2231d1c762132cd20e0f96a85d16145c3a00adf5d1ac670ead/base.en.pt
```

The captions stage checks SHA-256 against the hashes in those URLs before loading.
It runs Tiny on a sample and Base on all narration. Word timestamps are aligned
to the authored script, preserving names and punctuation. Raw recognition and
word-anchor coverage are retained under `qa/`; interpolated words are not claimed
as exact ASR timings. The generated SRT/VTT and burned-in captions use the same cues.

Run from the `loop-radar` directory, substituting your output path:

```sh
/tmp/loop-radar-media/bin/python media/build_media.py --out /path/to/deliverables audio
/tmp/loop-radar-media/bin/python media/build_media.py --out /path/to/deliverables captions
/tmp/loop-radar-media/bin/python media/build_media.py --out /path/to/deliverables video
/tmp/loop-radar-media/bin/python media/build_guide.py --out /path/to/deliverables
/tmp/loop-radar-media/bin/python media/package_delivery.py --out /path/to/deliverables
```

Audio uses `en-IN-NeerjaExpressiveNeural` at -4% rate via edge-tts. This sends only
the authored script to Microsoft's online speech service. The client is open
source; the hosted neural voice model is not an included open-source TTS model.
Whisper performs recognition, not synthesis. TTS availability and service terms
are external dependencies. No project transcripts are needed by this media flow.

Audio is cached per chapter by text/voice hash. If changing narration, regenerate
audio and remove the affected `qa/whisper-base-NN.json` cache files before rerunning
captions. Model files and media are intentionally not stored in Git. Do not reuse
old recognition caches for changed audio.

Outputs: H.264/AAC MP4 (1920x1080, 24 fps), WAV/MP3 narration, SRT/VTT captions,
chapter timestamps, transcript, PDF/HTML/Markdown manual, per-chapter preview
frames and recognition QA. The MP4 contains navigable chapter metadata, captions
burned into the image, animated evidence cards, terminal typing, radar motion,
timeline reveals and scene transitions. No music is used, keeping speech clear.

Verify the complete MP4 decodes, inspect preview frames from every chapter,
review caption timing, inspect all PDF pages and retain the model checksums.

## Short LinkedIn teaser

`linkedin-scenes.json` is a separate short script for a 1080 x 1350, 30 fps
portrait MP4. `build_linkedin.py` generates the Indian English narration,
Whisper-timed captions, original quiet synthesized sound bed, animated video,
thumbnail, suggested post and plain-English product explanation.

```sh
/tmp/loop-radar-media/bin/python media/build_linkedin.py \
  --out /path/to/deliverables/linkedin \
  --models /path/to/deliverables/models all
```

Run `audio`, `captions`, `render` or `package` instead of `all` to rebuild one
stage. The audio stage requires network access; the remaining stages run locally.
Caption caches are checked against each audio file's hash before reuse. Upload
the finished MP4 to LinkedIn with the provided thumbnail; captions are already
visible in the image. The optional SRT is also included. Nothing is posted by
these scripts. The explainer distinguishes the working repository-to-Brain
connection from a proposed live connection between the app and Entire.
