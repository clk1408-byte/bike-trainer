#!/usr/bin/env python3
"""One command from a .gpx to a finished package for a ride in Canada, or in the United States after usa/fetch_convert.py.

  python make_package.py rides/champlain.json DATA_FOLDER OUT_FOLDER [--from STAGE] [--only STAGE]

The line starts from line.file beside the settings (the app's own line) when it exists, otherwise from line.gpx.
DATA_FOLDER holds that .gpx and what the download scripts fetched:
  map/*.osm  scan1m/*.tif  mid4m_ground.tif mid4m_surface.tif far20m_ground.tif far20m_surface.tif
  satellite_summer.tif satellite_bare-trees.tif crops.tif
OUT_FOLDER gets RIDE-scan.zip, RIDE-additions.zip, RIDE-streams-crossings.zip, RIDE-roads-2km.json, RIDE-course.gpx and RIDE-report.txt.
Stops at the first stage that fails. Nothing is downloaded and nothing outside OUT_FOLDER is written.
Needs: numpy scipy shapely rasterio pyproj scikit-image. Exit code 0 = no faults left, 1 = built with faults to look at, 2 = not built."""
import sys,os,json,subprocess,time,zipfile,argparse,glob
H=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,H)
STAGES=[('line','the course: roads, asphalt middle, heights, bridges'),('tiles','ground, buildings and trees'),('pack','far hills, water, index'),('extra1','roads beside the course, road edges, tree kinds'),('extra2','lean of the road, water levels, crops'),('extra3','streams, crossings, roundabouts'),('extra4','roads out to 2 km')]
NEED=['scan1m','mid4m_ground.tif','mid4m_surface.tif','far20m_ground.tif','far20m_surface.tif','satellite_summer.tif','satellite_bare-trees.tif','crops.tif','map']
def main():
  a=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter);a.add_argument('ride');a.add_argument('data');a.add_argument('out');a.add_argument('--from',dest='start',choices=[s for s,_ in STAGES]+['check']);a.add_argument('--only',choices=[s for s,_ in STAGES]);a=a.parse_args()
  import ride_settings
  S=ride_settings.load(a.ride);bad=ride_settings.problems(S)
  if (S.get('sources') or {}).get('country') not in('Canada','USA'):bad.append('sources.country is not Canada or USA: this script reads scan, crop and height files in the Canadian layout only (usa/fetch_convert.py makes them for the United States)')
  bad+=[f'missing in the data folder: {n}' for n in NEED+([] if S['line'].get('file') and os.path.isfile(os.path.join(os.path.dirname(os.path.abspath(a.ride)),S['line']['file'])) else [S['line']['gpx']]) if not os.path.exists(os.path.join(a.data,n))]
  if bad:print('Not started:\n  '+'\n  '.join(bad));return 2
  r=S['ride'];out=os.path.abspath(a.out);work=os.path.join(out,'work');os.makedirs(work,exist_ok=True)
  env=dict(os.environ,RIDE_JSON=os.path.abspath(a.ride),RIDE_DATA=os.path.abspath(a.data),RIDE_WORK=work,RIDE_OUT=out,PYTHONIOENCODING='utf-8');names=[s for s,_ in STAGES]
  todo=[a.only] if a.only else [] if a.start=='check' else names[names.index(a.start):] if a.start else names;log=open(os.path.join(work,'log.txt'),'a',encoding='utf-8')
  for s,w in STAGES:
    if s not in todo:continue
    t=time.time();print(f'{s}: {w} ...',flush=True);p=subprocess.run([sys.executable,os.path.join(H,'canada',s+'.py')],env=env,cwd=os.path.join(H,'canada'),stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8',errors='replace');log.write(f'== {s}\n{p.stdout}\n');log.flush()
    if p.returncode:print('\n'.join(p.stdout.splitlines()[-15:]));print(f'Stopped at {s}. Everything it said is in {log.name}');return 2
    if s=='line':print('  '+'\n  '.join(p.stdout.splitlines()))
    print(f'  done in {time.time()-t:.0f} s',flush=True)
  if a.only:return 0
  parts={'scan':f'{out}/scan/{r}','additions':f'{out}/additions/{r}','streams-crossings':f'{out}/streams-crossings/{r}'}
  rep=os.path.join(out,f'{r}-report.txt');c=[sys.executable,os.path.join(H,'check_course.py'),*parts.values(),'--ride',os.path.abspath(a.ride),'--osm',os.path.join(os.path.abspath(a.data),'map')]
  p=subprocess.run(c,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8',env=env);open(rep,'w',encoding='utf-8').write(p.stdout);print(p.stdout)
  idx=json.load(open(parts['scan']+'/index.json',encoding='utf-8'))
  for k,f in parts.items():
    open(f+'/README.md','w',encoding='utf-8').write(f"# {S['name']}: {k}\n\nBuilt by make_package.py from settings version {S['version']}. {idx['length_km']} km. Layout: GPX Ride World scan data, version {idx['version']}.\nCredits: {'; '.join(idx['credits'])}\n")
    with zipfile.ZipFile(os.path.join(out,f'{r}-{k}.zip'),'w',zipfile.ZIP_DEFLATED) as z:
      for q in sorted(glob.glob(f+'/**',recursive=True)):
        if os.path.isfile(q):z.write(q,r+'/'+os.path.relpath(q,f).replace(os.sep,'/'))
  sys.path.insert(0,H);import check_course as K
  g=K.Geo(idx);P=json.load(open(parts['scan']+'/course.json',encoding='utf-8'))['points']
  with open(os.path.join(out,f'{r}-course.gpx'),'w',encoding='utf-8') as f:
    f.write(f'<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="make_package.py" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>{S["name"].replace("&","and")}</name><trkseg>\n')
    for x,z,h in P:la,lo=g.ll(x,z);f.write(f'<trkpt lat="{float(la):.7f}" lon="{float(lo):.7f}"><ele>{h:.2f}</ele></trkpt>\n')
    f.write('</trkseg></trk></gpx>\n')
  print('Package in',out);return 1 if p.returncode else 0
if __name__=='__main__':sys.exit(main())
