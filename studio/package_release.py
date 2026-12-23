"""Create an offline review kit with no virtual environment, account data or external URLs."""
import hashlib
import zipfile
from pathlib import Path

studio = Path(__file__).resolve().parent
project = studio.parent
science = project/'science'
release = science/'release'
output = project/'ThermoScope-Offline.zip'
entries = {
    'Studio.html': studio/'dist/Studio.html',
    'stage3.html': studio/'dist/stage3.html',
    'DEMO.md': studio/'DEMO.md',
    'Fallback.html': project/'ThermoScope.html',
    'Scientific-methods.md': science/'RELEASE.md',
}
for filename in ['plan.json','devices-Darwin.json','validation.json','investigations.json',
                 'placement_trials.json','sparse_trials.json','inverse_trials.json','refine.json','addendum.json']:
    entries['release/'+filename] = release/filename
for filename in ['adaptive','adaptive-coverage','adaptive-polished']:
    entries['release/'+filename+'.json']=studio/'src/evidence'/(filename+'.json')
for name in ['studio1440','studioDark1440','probe1440','study0','smallImmersive1','study2','lab1440','energy','hardware','evidence1']:
    entries['Screenshots/'+name+'.png']=studio/'shots'/(name+'.png')
for name in ['react','react-dom','scheduler','three','lucide-react']:
    entries['Licenses/'+name+'.txt']=studio/'node_modules'/name/'LICENSE'
entries['runs/run01/review.html']=studio/'dist/stage3.html'
entries['release/family.pt']=release/'family.pt'
with zipfile.ZipFile(output,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=8) as z:
    sums=[]
    for name,file in entries.items():
        z.write(file,'ThermoScope/'+name)
        sums.append(hashlib.sha256(file.read_bytes()).hexdigest()+'  '+name)
    z.writestr('ThermoScope/SHA256SUMS','\n'.join(sums)+'\n')
    z.writestr('ThermoScope/START.txt','Extract the folder first. Open Studio.html in Chrome. Open DEMO.md for the walkthrough. Fallback.html is the original demo. stage3.html is the earlier validation report. The release folder contains recorded results. Reproduction scripts are in the development project.\n')
with zipfile.ZipFile(output) as z:
    assert z.testzip() is None
    print(output.name,len(z.namelist()),'files verified')
