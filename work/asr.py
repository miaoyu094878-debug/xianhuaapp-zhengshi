import json, sys
from faster_whisper import WhisperModel

audio, out = sys.argv[1], sys.argv[2]
model = WhisperModel("small.en", device="cpu", compute_type="int8")
segments, info = model.transcribe(audio, language="en", beam_size=5,
                                  vad_filter=True, condition_on_previous_text=False)
cues = []
for s in segments:
    text = s.text.strip()
    if text:
        cues.append({"start": round(s.start, 2), "end": round(s.end, 2), "en": text})
json.dump(cues, open(out, "w"), ensure_ascii=False, indent=1)
for c in cues:
    print(f"{c['start']:6.2f}-{c['end']:6.2f}  {c['en']}")
print("cues:", len(cues))
