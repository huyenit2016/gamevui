# Nhà thờ Đức Bà cho Sài Gòn Du Ký, từ model của 3DLabTools (Original Content License; file gốc nằm ngoài repo).  python tools/saigon-church.py <file gốc .glb>
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'caulong3d'))
from kit import *
import people
reset(); bpy.ops.import_scene.gltf(filepath=sys.argv[1]); o = [x for x in bpy.context.scene.objects if x.type == 'MESH'][0]; o.data.transform(o.matrix_world); o.parent = None; o.matrix_world = Matrix.Identity(4); o.name = 'church'; people.weld(o)
mod(o, 'DECIMATE', ratio=60000 / len(o.data.polygons)); active(o); bpy.ops.object.shade_smooth_by_angle(angle=.7); p = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../games/saigon3d/assets')); os.makedirs(p, exist_ok=True)
export([o], os.path.join(p, 'nha-tho-duc-ba.glb'), export_animations=False, export_attributes=False, export_image_format='WEBP', export_image_quality=84); people.squeeze(os.path.join(p, 'nha-tho-duc-ba.glb'))
