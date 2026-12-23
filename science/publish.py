"""Bundle measured results into Studio. Run after successful independent checks."""
import json
import hashlib
from pathlib import Path
from shutil import copyfile

root=Path(__file__).resolve().parent
src=root/'release'
dest=root.parent/'studio/src/evidence'
dest.mkdir(exist_ok=True)
read=lambda n:json.loads((src/(n+'.json')).read_text())
model=read('model')
assert model['plan']==read('plan')
assert hashlib.sha256((src/'plan.json').read_bytes()).hexdigest()==(src/'frozen.sha256').read_text().split()[0]
validation=read('validation')
assert [r['case'] for r in validation]==model['plan']['heldOut']
assert all(r['passed'] for r in validation)
for n in ['validation','model','investigations','devices-Darwin']:
    (dest/(n+'.json')).write_text(json.dumps(read(n),separators=(',',':')))
rows=read('adaptive')
for row in rows:
    for stage in row['evolution']:
        stage['points']=[[round(a,4),round(b,4),round(t,2)] for a,b,t in stage['points']]
(dest/'adaptive.json').write_text(json.dumps(rows,separators=(',',':')))
copyfile(root/'runs/run01/review.html',root.parent/'studio/public/stage3.html')
for suffix in ['coverage','polished']:
    rows=read('adaptive-'+suffix)
    for row in rows:
        if suffix=='polished':
            row.pop('evolution')
        else:
            for stage in row['evolution']:
                stage['points']=[[round(a,4),round(b,4),round(t,2)] for a,b,t in stage['points']]
    (dest/('adaptive-'+suffix+'.json')).write_text(json.dumps(rows,separators=(',',':')))
