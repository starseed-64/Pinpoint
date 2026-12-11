import argparse
import io
import json
import sys

from faster_whisper import WhisperModel
from faster_whisper.utils import download_model

parser = argparse.ArgumentParser()
parser.add_argument("--model", required=True)
parser.add_argument("--setup", action="store_true")
args = parser.parse_args()

if args.setup:
    download_model("base", output_dir=args.model)
    # Check that the downloaded model loads without fetching anything else.
    WhisperModel(args.model, device="cpu", compute_type="int8", local_files_only=True)
    print("Local multilingual voice model is ready.")
else:
    audio = sys.stdin.buffer.read(1_920_045)
    if len(audio) > 1_920_044:
        raise ValueError("Recording exceeds 60 seconds.")
    model = WhisperModel(
        args.model, device="cpu", compute_type="int8", local_files_only=True,
        cpu_threads=4, num_workers=1,
    )
    segments, _ = model.transcribe(
        io.BytesIO(audio), beam_size=1, vad_filter=False, condition_on_previous_text=False,
    )
    print(json.dumps({"text": " ".join(segment.text.strip() for segment in segments).strip()}))
