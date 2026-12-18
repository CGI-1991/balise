"""One-off small OSM extract, attributed ODbL. Not a scheduled scraper."""
import json,urllib.request,concurrent.futures,datetime,pathlib,math
ROOT=pathlib.Path(__file__).resolve().parents[1]
BASE='https://hiking.waymarkedtrails.org/api/v1'
center=[4.449,50.611]
dy=10/111.195;dx=dy/math.cos(center[1]*math.pi/180)
def project(lon,lat):return [lon*math.pi/180*6378137,math.log(math.tan(math.pi/4+lat*math.pi/360))*6378137]
bbox=project(center[0]-dx,center[1]-dy)+project(center[0]+dx,center[1]+dy)
url=BASE+'/list/by_area?bbox='+','.join(str(round(x,2)) for x in bbox)+'&limit=100&locale=fr'
with urllib.request.urlopen(url,timeout=25) as response: listing=json.load(response)
summaries=[x for x in listing['results'] if x.get('group') not in ('INT','NAT')]
def get(s):
    try:
        req=urllib.request.Request(BASE+'/details/relation/'+str(s['id']),headers={'User-Agent':'Balise/1.0 personal route explorer'})
        with urllib.request.urlopen(req,timeout=22) as r: detail=json.load(r)
        return {'summary':s,'detail':detail}
    except Exception as e:
        print('unavailable',s['id'],str(e),flush=True);return None
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
    data=[x for x in pool.map(get,summaries) if x]
out={'center':center,'radius':10,'rawCount':len(listing['results']),'coverage':'Genappe et communes voisines','retrievedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'source':'OpenStreetMap via Waymarked Trails','license':'ODbL-1.0','sourceURL':'https://hiking.waymarkedtrails.org','routes':data}
(ROOT/'dist/data/genappe.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')))
print('Saved',len(data),'routes',flush=True)
