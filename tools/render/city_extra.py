# skyline panorama and straight-down ground picture, both without our own buildings
import bpy,time,sys,math
bpy.ops.wm.open_mainfile(filepath='/home/claude/ext/city.blend')
sc=bpy.context.scene; sc.cycles.device='CPU'; sc.render.use_persistent_data=False
for o in bpy.data.collections['Хотхон'].objects:
    if o.name!='courtyard': o.hide_render=True
sc.render.image_settings.file_format='JPEG'; sc.render.image_settings.quality=94
q=float(sys.argv[1])
def go(name,w,h,s,nx=2,ny=2):
    """in pieces, so it fits in little memory"""
    from PIL import Image
    r=sc.render; w,h=int(w*q),int(h*q); r.resolution_x,r.resolution_y=w,h; sc.cycles.samples=s
    r.use_border=r.use_crop_to_border=True; full=Image.new('RGB',(w,h)); t=time.time()
    for i in range(nx):
        for j in range(ny):
            r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=i/nx,(i+1)/nx,j/ny,(j+1)/ny
            r.filepath=f'/tmp/{name}_{i}_{j}.jpg'; bpy.ops.render.render(write_still=True)
            im=Image.open(r.filepath); full.paste(im,(round(i*w/nx),h-round((j+1)*h/ny)))
            print('piece',name,i,j,im.size,round(time.time()-t),flush=True)
    full.save(f'/home/claude/ext/{name}.jpg',quality=94); print('TIME',name,time.time()-t,flush=True)
cd=bpy.data.cameras.new('down'); c=bpy.data.objects.new('down',cd); sc.collection.objects.link(c); sc.camera=c
cd.type='ORTHO'; cd.ortho_scale=700; cd.clip_end=5000; c.location=(0,0,300)
air=bpy.data.node_groups['Air']; k=[n for n in air.nodes if n.type=='MATH' and n.operation=='MULTIPLY']
em=air.nodes['air colour']; s0=em.inputs['Strength'].default_value
old=[x.inputs[1].default_value for x in k]
for n in k:
    if not n.inputs[1].is_linked: n.inputs[1].default_value=0
go('ground',2880,2880,16,2,2)
for n in k:
    if not n.inputs[1].is_linked: n.inputs[1].default_value=.93
p=bpy.data.cameras.new('pano'); o=bpy.data.objects.new('pano',p); sc.collection.objects.link(o); sc.camera=o
p.type='PANO'; p.clip_end=40000
try: p.panorama_type='EQUIRECTANGULAR'
except Exception: p.cycles.panorama_type='EQUIRECTANGULAR'
o.location=(0,0,33); o.rotation_euler=(math.pi/2,0,0)
go('pano',4096,2048,16,4,2)
