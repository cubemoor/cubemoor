import os, glob, json, random
from PIL import Image, ImageEnhance, ImageDraw
ROOT='/data/mc'
idx={}
for p in glob.glob(ROOT+'/minetest_game-master/mods/*/textures/*.png')+glob.glob(ROOT+'/3d_armor-master/*/textures/*.png'):
    idx[os.path.basename(p)[:-4]]=p
def L(n): return Image.open(idx[n]).convert('RGBA')
def over(base,n):
    b=L(base); b.alpha_composite(L(n)); return b
def ore(n):
    b=L('default_stone'); b.alpha_composite(L(n)); return b
def bright(im,f):
    r,g,b,al=im.split(); rgb=ImageEnhance.Brightness(Image.merge('RGB',(r,g,b))).enhance(f); rgb.putalpha(al); return rgb
def frame0(n): return L(n).crop((0,0,16,16))
def blank(): return Image.new('RGBA',(16,16),(0,0,0,0))
rnd=random.Random(7)

def bedrock():
    im=Image.new('RGBA',(16,16)); px=im.load()
    for y in range(16):
        for x in range(16):
            v=rnd.randint(28,80); px[x,y]=(v,v,v+2,255)
    return im
def table_top():
    im=L('default_wood'); d=ImageDraw.Draw(im)
    for c in (0,15): d.line([(c,0),(c,15)],fill=(70,45,20,255)); d.line([(0,c),(15,c)],fill=(70,45,20,255))
    for c in (5,10): d.line([(c,1),(c,14)],fill=(100,70,35,255)); d.line([(1,c),(14,c)],fill=(100,70,35,255))
    return im
def table_side(front=False):
    im=L('default_wood'); d=ImageDraw.Draw(im)
    d.rectangle([0,0,15,3],fill=(150,110,60,255)); d.line([(0,3),(15,3)],fill=(70,45,20,255))
    d.line([(0,0),(0,15)],fill=(80,55,25,255)); d.line([(15,0),(15,15)],fill=(80,55,25,255))
    if front:
        d.rectangle([3,6,5,13],fill=(140,140,150,255)); d.rectangle([9,6,12,9],fill=(90,90,100,255)); d.line([(10,10),(10,14)],fill=(120,80,40,255))
    else:
        d.rectangle([4,7,11,8],fill=(160,160,170,255)); d.line([(5,9),(5,13)],fill=(120,80,40,255))
    return im
def blob(cols,shape,bone=False):
    im=blank(); d=ImageDraw.Draw(im)
    main,dark,light=cols
    if shape=='meat':
        d.ellipse([2,4,13,13],fill=dark); d.ellipse([3,4,12,11],fill=main); d.ellipse([5,5,9,8],fill=light)
        if bone: d.rectangle([12,10,14,12],fill=(240,235,220,255)); d.point((14,13),fill=(240,235,220,255))
    elif shape=='leg':
        d.ellipse([3,2,11,9],fill=dark); d.ellipse([4,2,10,8],fill=main); d.rectangle([9,8,11,13],fill=(240,235,220,255)); d.rectangle([8,12,12,14],fill=(230,225,205,255)); d.point((6,4),fill=light)
    elif shape=='feather':
        d.line([(3,13),(12,2)],fill=main,width=1)
        for i in range(6): d.line([(3+i,12-i),(6+i,13-i)],fill=light); d.line([(4+i,11-i),(8+i,10-i)],fill=dark)
    elif shape=='leather':
        d.polygon([(3,3),(12,3),(14,7),(11,9),(11,14),(5,14),(5,9),(2,7)],fill=main); d.line([(5,9),(5,14)],fill=dark); d.line([(3,3),(12,3)],fill=light)
    return im
R=lambda a,b,c:( (a,b,c,255) )
tiles={}
def add(n,im): tiles[n]=im
add('grass_top',L('default_grass')); add('grass_side',over('default_dirt','default_grass_side'))
for n,f in [('dirt','default_dirt'),('stone','default_stone'),('cobble','default_cobble'),('sand','default_sand'),('log_side','default_tree'),('log_top','default_tree_top'),('planks','default_wood'),('glass','default_glass'),('brick','default_brick'),('snow','default_snow'),('gravel','default_gravel'),('sandstone','default_sandstone'),('obsidian','default_obsidian'),('clay','default_clay'),('ice','default_ice'),('cactus_side','default_cactus_side'),('cactus_top','default_cactus_top'),('papyrus','default_papyrus'),('stone_brick','default_stone_brick'),('steel_block','default_steel_block'),('gold_block','default_gold_block'),('diamond_block','default_diamond_block'),('coal_block','default_coal_block'),('tnt_side','tnt_side'),('tnt_top','tnt_top'),('tnt_bottom','tnt_bottom'),('furnace_front','default_furnace_front'),('furnace_front_active','default_furnace_front_active'),('furnace_side','default_furnace_side'),('furnace_top','default_furnace_top'),('chest_front','default_chest_front'),('chest_side','default_chest_side'),('chest_top','default_chest_top'),('torch','default_torch_on_floor'),('birch_log','default_aspen_tree'),('birch_top','default_aspen_tree_top'),('spruce_log','default_pine_tree'),('spruce_top','default_pine_tree_top'),('rose','flowers_rose'),('dandelion','flowers_dandelion_yellow'),('tulip','flowers_tulip'),('viola','flowers_viola'),('geranium','flowers_geranium'),('mushroom_red','flowers_mushroom_red'),('mushroom_brown','flowers_mushroom_brown'),('tallgrass','default_grass_5'),('shrub','default_dry_shrub')]:
    add(n,L(f))
add('leaves',bright(L('default_leaves_simple'),1.55)); add('birch_leaves',bright(L('default_aspen_leaves'),1.4)); add('spruce_leaves',bright(L('default_pine_needles'),1.6))
add('water',frame0('default_water_source_animated')); add('lava',frame0('default_lava_source_animated'))
add('snow_side',over('default_dirt','default_snow_side'))
add('coal_ore',ore('default_mineral_coal')); add('iron_ore',ore('default_mineral_iron')); add('gold_ore',ore('default_mineral_gold')); add('diamond_ore',ore('default_mineral_diamond'))
add('bedrock',bedrock()); add('bookshelf',L('default_bookshelf'))
add('table_top',table_top()); add('table_side',table_side()); add('table_front',table_side(True))
WOOL=['white','grey','dark_grey','black','red','orange','yellow','green','dark_green','cyan','blue','violet','magenta','pink','brown']
for w in WOOL: add('wool_'+w,L('wool_'+w))
# items
for n,f in [('stick','default_stick'),('coal','default_coal_lump'),('iron_ingot','default_steel_ingot'),('gold_ingot','default_gold_ingot'),('diamond','default_diamond'),('clay_lump','default_clay_lump'),('clay_brick','default_clay_brick'),('apple','default_apple'),('bread','farming_bread'),('flint','default_flint')]:
    add('i_'+n,L(f))
for m,mn in [('wood','wood'),('stone','stone'),('steel','iron'),('diamond','diamond')]:
    for k in ['pick','axe','shovel','sword']:
        add(f'i_{mn}_{k}',L(f'default_tool_{m}{k}'))
for m,mn in [('wood','leather'),('steel','iron'),('gold','gold'),('diamond','diamond')]:
    for p in ['helmet','chestplate','leggings','boots']:
        add(f'i_{mn}_{p}',L(f'3d_armor_inv_{p}_{m}'))
add('i_raw_pork',blob(R(240,150,150),'meat') if False else blob(((240,150,150,255),(200,100,110,255),(255,200,200,255)),'meat'))
add('i_cooked_pork',blob(((190,110,60,255),(130,70,35,255),(225,160,100,255)),'meat'))
add('i_raw_beef',blob(((200,70,70,255),(140,40,45,255),(235,120,120,255)),'meat',True))
add('i_steak',blob(((140,80,45,255),(90,50,30,255),(180,120,75,255)),'meat',True))
add('i_raw_chicken',blob(((235,185,160,255),(200,140,120,255),(255,225,205,255)),'leg'))
add('i_cooked_chicken',blob(((200,130,60,255),(150,90,40,255),(235,175,100,255)),'leg'))
add('i_feather',blob(((240,240,240,255),(190,190,200,255),(255,255,255,255)),'feather'))
add('i_leather',blob(((150,95,55,255),(100,60,35,255),(185,130,85,255)),'leather'))
add('i_rotten_flesh',blob(((130,120,70,255),(90,80,45,255),(160,150,95,255)),'meat'))

# ---- farming / beds / fire / misc (appended after all older tiles so the atlas order of old tiles never changes)
def farmland(wet):
    base=L('default_dirt'); f=bright(base,0.5 if wet else 0.72); px=f.load()
    for y in range(16):
        for x in range(16):
            r,g,b,a=px[x,y]
            k=(0.72 if y%4==0 else 0.86 if y%4==1 else 1.0)
            if wet: k*=0.9
            px[x,y]=(int(r*k),int(g*k*0.97),int(b*k*0.95),255)
    return f
add('farmland_top',farmland(False))
for i in range(8): add(f'wheat_{i}',L(f'farming_wheat_{i+1}'))
add('bed_top',L('beds_bed_top_top')); add('bed_side',L('beds_bed_side_top')); add('bed_bottom',L('beds_bed_under'))
add('i_flint_steel',L('fire_flint_steel')); add('i_wheat',L('farming_wheat')); add('i_seeds',L('farming_wheat_seed'))
for m,mn in [('wood','wood'),('stone','stone'),('steel','iron'),('diamond','diamond')]:
    add(f'i_hoe_{mn}',L(f'farming_tool_{m}hoe'))
add('i_bed',L('beds_bed'))
add('farmland_wet',farmland(True))
add('bed_top_foot',L('beds_bed_top_bottom')); add('bed_side_foot',L('beds_bed_side_bottom')); add('bed_side_head',L('beds_bed_side_top_r'))
add('bed_end_foot',L('beds_bed_foot')); add('bed_end_head',L('beds_bed_head'))
_door=L('doors_door_wood')
add('door_top',_door.crop((0,0,16,16))); add('door_bottom',_door.crop((0,16,16,32)))
add('door_top_b',_door.crop((16,0,32,16))); add('door_bottom_b',_door.crop((16,16,32,32)))
add('i_door',L('doors_item_wood'))
def px_img(rows,pal):
    im=blank(); p=im.load()
    for y,r in enumerate(rows):
        for x,c in enumerate(r):
            if c in pal: p[x,y]=pal[c]
    return im
add('i_gunpowder',px_img([
 '................','................','................','......ab........','.....abbca......','....abbbbcca....','...abbbbbbbca...','..abbbbbbbbbca..','.abbbbbbbbbbbca.','.abbbbbbbbbbbcc.','..cbbbbbbbbbcc..','...cccbbbbccc...','................','................','................','................'],
 {'a':(90,90,95,255),'b':(60,60,66,255),'c':(38,38,44,255)}))
add('i_bone',px_img([
 '................','...........ww...','..........wwww..','.........wwgw...','........wwg.....','.......wwg......','......wwg.......','.....wwg........','....wwg.........','...wwg..........','..wwww..........','..ww............','................','................','................','................'],
 {'w':(238,234,220,255),'g':(190,186,170,255)}))
add('i_arrow',px_img([
 '................','.............gg.','............gggg','...........ggg..','..........bg....','.........bb.....','........bb......','.......bb.......','......bb........','.....bb.........','...wbb..........','..www...........','.www............','................','................','................'],
 {'g':(160,160,168,255),'b':(140,100,55,255),'w':(240,240,240,255)}))
add('i_bow',px_img([
 '................','.....bb.........','......bbb.......','.....s..bb......','....s....bb.....','...s......b.....','...s......bb....','..s........b....','..s........b....','...s.......b....','...s......bb....','....s....bb.....','.....s..bb......','......bbb.......','.....bb.........','................'],
 {'b':(134,92,48,255),'s':(225,225,225,255)}))
names=list(tiles.keys())
assert len(names)<=256, len(names)
atlas=Image.new('RGBA',(256,256),(0,0,0,0))
for i,n in enumerate(names): atlas.paste(tiles[n],((i%16)*16,(i//16)*16))
atlas.save('public/atlas.png')
atlas.crop((32,0,48,16)).resize((96,96),Image.NEAREST).save('public/atlas-dirt.png')
with open('src/tiles.ts','w') as f:
    f.write('// generated by scripts/atlas.py — do not edit\nexport const ATLAS_TILES = 16;\nexport const T = {\n')
    for i,n in enumerate(names): f.write(f'  {n}: {i},\n')
    f.write('} as const;\n')
os.makedirs('public/skins',exist_ok=True)
Image.open(ROOT+'/minetest_game-master/mods/player_api/models/character.png').convert('RGBA').save('public/skins/character.png')
for m,mn in [('wood','leather'),('steel','iron'),('gold','gold'),('diamond','diamond')]:
    for p in ['helmet','chestplate','leggings','boots']:
        Image.open(idx[f'3d_armor_{p}_{m}']).convert('RGBA').save(f'public/skins/armor_{p}_{mn}.png')
print(len(names),'tiles')
