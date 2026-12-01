"""Rebuild local terrain assets. Requires Python 3 and Pillow. Sources in docs/LAND.md."""

import concurrent.futures
import hashlib
import io
import json
import math
import pathlib
import tempfile
import urllib.parse
import urllib.request

from PIL import Image, ImageEnhance

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / "public/assets/land"
CACHE = pathlib.Path(tempfile.gettempdir()) / "forgotten-valley-source-images"
HEADERS = {"User-Agent": "TheForgottenValley/1.0 terrain preparation"}


def fetch(url, cache_name):
    CACHE.mkdir(exist_ok=True)
    target = CACHE / cache_name
    if not target.exists():
        request = urllib.request.Request(url, headers=HEADERS)
        with urllib.request.urlopen(request, timeout=100) as response:
            target.write_bytes(response.read())
    return target.read_bytes()


def prepare_surface(spec):
    asset, name, tint = spec
    data = json.loads(fetch(f"https://api.polyhaven.com/files/{asset}", f"{asset}.json"))
    def channel(key):
        source = data[key]["1k"]["jpg"]["url"]
        return Image.open(io.BytesIO(fetch(source, source.split("/")[-1]))).convert("RGB")
    color = ImageEnhance.Color(channel("Diffuse")).enhance(0.52)
    color = Image.merge("RGB", tuple(ch.point(lambda c, k=k: round(c*k)) for ch, k in zip(color.split(), tint)))
    color.save(OUT / f"{name}-color.webp", quality=86, method=5)
    if name in ("moor", "litter"):
        return
    nx, ny, _ = channel("nor_gl").split()
    rough = channel("Rough").getchannel("R")
    Image.merge("RGB", (nx, ny, rough)).resize((512,512), Image.Resampling.LANCZOS).save(
        OUT / f"{name}-surface.webp", quality=89, method=5)


def terrestrial_cliffs():
    name = "20190725_Oeschinensee-Panorama,_Kandersteg_(06540-42_stitch).jpg"
    checksum = hashlib.md5(name.encode()).hexdigest()
    url = f"https://upload.wikimedia.org/wikipedia/commons/{checksum[0]}/{checksum[:2]}/{urllib.parse.quote(name)}"
    photo = Image.open(io.BytesIO(fetch(url,"swiss-photo-1.jpg"))).convert("RGB")
    # Two surveyed polylines, measured on a 1200 px proof. The strip consists
    # only of the mountain face, between its skyline and the lake's upper edge.
    skyline = [(8,150),(30,143),(53,123),(72,120),(91,131),(105,123),
               (120,104),(130,115),(143,110),(151,121),(167,98),(186,82),(207,67),
               (220,71),(229,86),(241,78),(255,70),(269,73),(284,87),(301,93),
               (312,94),(321,86),(332,90),(351,107),(379,124),(393,129),
               (409,111),(429,107),(443,94),(456,96),(475,114),(498,118),
               (517,128),(531,133),(546,110),(568,86),(588,75),(606,77),
               (625,68),(638,68),(650,61),(667,69),(682,73),(696,77),
               (710,70),(719,70),(737,85),(752,84),(765,82),(780,90),(795,103),
               (811,117),(833,126)]
    bottom = [(8,272),(60,252),(116,291),(185,299),(241,334),(315,345),
              (377,340),(473,340),(557,348),(628,346),(682,267),(728,304),
              (775,290),(833,260)]
    def at(curve,x):
        for (a,y0),(b,y1) in zip(curve,curve[1:]):
            if x<=b:
                return y0+(y1-y0)*(x-a)/(b-a)
        return curve[-1][1]
    width,height = 3072,1024
    scale = photo.width/1200
    proof = photo.resize((1200,round(photo.height/scale)),Image.Resampling.LANCZOS).convert("L")
    profile = []
    for i in range(513):
        x = 8+825*i/512
        estimate = at(skyline,x)
        edge = max(range(round(estimate)-8,round(estimate)+4),
                   key=lambda y: proof.getpixel((round(x),y-2))-proof.getpixel((round(x),y+3))-.9*abs(y-estimate))
        profile.append([edge+3,round(at(bottom,x))])
    (ROOT/"src/world/survey-profile.json").write_text(json.dumps(profile,separators=(",",":"))+"\n",encoding="utf-8")
    quads = []
    for i in range(0,width,4):
        a = 8+825*i/width
        b = 8+825*(i+4)/width
        topA,topB=profile[round(i/width*512)][0],profile[round((i+4)/width*512)][0]
        corners = (a,topA,a,at(bottom,a),b,at(bottom,b),b,topB)
        quads.append(((i,0,i+4,height),tuple(s*scale for s in corners)))
    strip = photo.transform((width,height),Image.Transform.MESH,quads,Image.Resampling.BICUBIC)
    strip = ImageEnhance.Color(strip).enhance(.81)
    strip = Image.merge("RGB",tuple(ch.point(lambda c,k=k:round(c*k)) for ch,k in zip(strip.split(),(1.05,1.,.90))))
    strip.save(OUT/"oeschinen-cliffs.webp",quality=89,method=5)


def mountains():
    # A fictional valley looking geographically east towards the BlĂĽemlisalp massif.
    lon, lat = 7.6785, 46.493
    height_m = 16400
    dy = height_m / 2 / 111160
    dx = height_m / 2 / (111320 * math.cos(math.radians(lat)))
    tile = "Copernicus_DSM_COG_10_N46_00_E007_00_DEM"
    dem = Image.open(io.BytesIO(fetch(f"https://copernicus-dem-30m.s3.amazonaws.com/{tile}/{tile}.tif", tile+".tif")))
    scale = dem.tag_v2[33550]
    origin = dem.tag_v2[33922]
    def pixel(lon,lat):
        return ((lon-origin[3])/scale[0], (origin[4]-lat)/scale[1])
    crop = (*pixel(lon-dx,lat+dy),*pixel(lon+dx,lat-dy))
    side = 225
    heights = dem.transform((side,side), Image.Transform.EXTENT,crop,Image.Resampling.BILINEAR)
    # Capture ridge and gully normals between the distant mesh's samples.
    # Red and green are the differences in world-X and world-Z normals.
    fine_side = 560
    fine_image = dem.transform((fine_side,fine_side),Image.Transform.EXTENT,crop,Image.Resampling.BILINEAR)
    fine = fine_image.load()
    broad = heights.resize((fine_side,fine_side),Image.Resampling.BILINEAR).load()
    step = height_m/fine_side
    details = []
    for y in range(fine_side):
        y0,y1 = max(0,y-1),min(fine_side-1,y+1)
        for x in range(fine_side):
            x0,x1 = max(0,x-1),min(fine_side-1,x+1)
            def normal(grid):
                east = (grid[x1,y]-grid[x0,y])/((x1-x0)*step)
                south = (grid[x,y1]-grid[x,y0])/((y1-y0)*step)
                length = math.hypot(south,1/1.22,east)
                return -south/length,east/length
            fx,fz = normal(fine)
            bx,bz = normal(broad)
            curvature = (fine[x,y]-broad[x,y]) / 30
            enc = lambda v:max(0,min(255,round(127.5+v*127.5)))
            details.append((enc(fx-bx),enc(fz-bz),enc(curvature)))
    normal_image = Image.new("RGB",(fine_side,fine_side))
    normal_image.putdata(details)
    normal_image.save(OUT/"ridge-detail.webp",quality=95,method=5)
    zoom = 14
    def tile_pixel(lon,lat):
        scale = 256 * 2**zoom
        return ((lon+180)/360*scale, (1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*scale)
    left,top = tile_pixel(lon-dx,lat+dy)
    right,bottom = tile_pixel(lon+dx,lat-dy)
    x0,y0 = int(left//256),int(top//256)
    x1,y1 = int(right//256),int(bottom//256)
    mosaic = Image.new("RGB", ((x1-x0+1)*256,(y1-y0+1)*256))
    def tile(pos):
        x,y = pos
        url = f"https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/{zoom}/{x}/{y}.jpeg"
        return x,y,Image.open(io.BytesIO(fetch(url,f"swiss-{zoom}-{x}-{y}.jpg")))
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        for x,y,img in pool.map(tile, ((x,y) for x in range(x0,x1+1) for y in range(y0,y1+1))):
            mosaic.paste(img,((x-x0)*256,(y-y0)*256))
    bounds = (left-x0*256,top-y0*256,right-x0*256,bottom-y0*256)
    ortho = mosaic.transform((2048,2048),Image.Transform.EXTENT,bounds,Image.Resampling.BICUBIC)
    ortho = ImageEnhance.Color(ortho).enhance(0.73)
    ortho = ImageEnhance.Contrast(ortho).enhance(0.89)
    ortho.save(OUT / "alpine-ridges.webp",quality=85,method=5)
    # Rows are north to south, columns west to east. Keep metre resolution.
    elevation = [round(v) for v in heights.get_flattened_data()]
    data = {"size":side,"width":height_m,"height":elevation}
    (ROOT / "src/world/ridge-data.json").write_text(json.dumps(data,separators=(",",":"))+"\n", encoding="utf-8")


if __name__ == "__main__":
    OUT.mkdir(parents=True,exist_ok=True)
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        jobs = [pool.submit(prepare_surface,s) for s in (
            ("leafy_grass","sward",(0.81,1.04,0.73)),
            ("forest_floor","litter",(0.82,0.86,0.82)),
            ("aerial_grass_rock","moor",(0.91,1.01,0.86)),
            ("gravel_ground_01","gravel",(0.98,0.97,0.93)),
            ("rock_face_03","limestone",(0.87,0.98,1.04)))]
        jobs.append(pool.submit(mountains))
        jobs.append(pool.submit(terrestrial_cliffs))
        for job in jobs:
            job.result()
