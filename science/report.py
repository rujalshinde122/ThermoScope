"""Embed only measured output in a standalone offline review."""
import base64
import csv
import json
import sys
from pathlib import Path

import numpy as np

root = Path(__file__).resolve().parent
run = root / "runs" / sys.argv[1]


def read(name):
    return json.loads((run/f"{name}.json").read_text())


def table(name):
    with (run/f"{name}.csv").open() as f:
        return list(csv.DictReader(f))


with np.load(run/"fields.npz") as data:
    fields = {key:base64.b64encode((data[key]-25).astype("<f4").tobytes()).decode()
              for key in ("pinn_C","reference_C","saved_C","refined_C")}
data = dict(fields=fields, metrics=read("validation"), train=read("training"), device=read("device"),
            energy=table("pinn_energy"), loss=table("plate_loss"), frames=table("frames"))
markup = (root/"review.html.in").read_text().replace("__RESULTS__",json.dumps(data).replace("<","\\u003c"))
(run/"review.html").write_text(markup)
