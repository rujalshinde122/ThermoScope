from pathlib import Path
root=Path(__file__).resolve().parent
def get(name):return (root/'ui'/name).read_text()
js='const sample='+get('example.json')+';\n'+'\n'.join(get(n+'.js') for n in ['model','physics','fit','render','app'])
(root/'ThermoScope.html').write_text(get('index.html').replace('/*CSS*/',get('style.css')).replace('/*JS*/',js))
