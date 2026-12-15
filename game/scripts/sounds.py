#!/usr/bin/env python3
"""Builds public/sounds/*.mp3 from the free VoxeLibre / Minetest-style sound sets.
Usage: python3 scripts/sounds.py /path/to/voxelibre/mods   (source: https://git.minetest.land/VoxeLibre/VoxeLibre)
Output names: <key>_<n>.mp3 ; the key -> variant count table is printed as JSON for src/sound.ts."""
import os, subprocess, sys, json, glob

SRC = sys.argv[1] if len(sys.argv) > 1 else '/tmp/snd/voxelibre/mods'
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'sounds')
os.makedirs(OUT, exist_ok=True)
S = 'CORE/mcl_sounds/sounds/'
M = 'ENTITIES/mobs_mc/sounds/'

def rng(prefix, n, ext='.ogg', base=S):
    return [f'{base}{prefix}.{i}{ext}' for i in range(1, n + 1)]

K = {
    # footsteps
    'step_grass': rng('default_grass_footstep', 3), 'step_dirt': rng('default_dirt_footstep', 2),
    'step_gravel': rng('default_gravel_footstep', 4), 'step_sand': rng('default_sand_footstep', 3),
    'step_stone': rng('default_hard_footstep', 3), 'step_wood': rng('default_wood_footstep', 2),
    'step_cloth': rng('mcl_sounds_cloth', 4), 'step_glass': [S + 'default_glass_footstep.ogg'],
    'step_metal': rng('default_metal_footstep', 3), 'step_snow': rng('pedology_snow_soft_footstep', 4),
    'step_ice': rng('default_ice_footstep', 3), 'step_water': rng('default_water_footstep', 3),
    # mining hits
    'dig_stone': rng('default_dig_cracky', 3), 'dig_wood': rng('default_dig_choppy', 3),
    'dig_dirt': [S + 'default_dig_crumbly.ogg'], 'dig_gravel': rng('default_gravel_dig', 2),
    'dig_metal': [S + 'default_dig_metal.ogg'], 'dig_ice': rng('default_ice_dig', 3),
    'dig_plant': [S + 'default_dig_snappy.ogg'],
    # block broken
    'break_stone': rng('default_dug_node', 2), 'break_gravel': rng('default_gravel_dug', 3),
    'break_glass': rng('default_break_glass', 3), 'break_metal': rng('default_dug_metal', 2),
    'break_ice': [S + 'default_ice_dug.ogg'],
    # block placed
    'place_soft': rng('default_place_node', 3), 'place_hard': rng('default_place_node_hard', 2),
    'place_metal': rng('default_place_node_metal', 2),
    # things
    'explode': ['ITEMS/mcl_tnt/sounds/tnt_explode.ogg'], 'fuse': ['ITEMS/mcl_tnt/sounds/tnt_ignite.ogg'],
    'flint': ['ITEMS/mcl_fire/sounds/fire_flint_and_steel.ogg'],
    'bow': ['ITEMS/mcl_bows/sounds/mcl_bows_bow_shoot.ogg'], 'arrow_hit': ['ITEMS/mcl_bows/sounds/mcl_bows_hit_other.ogg'],
    'player_hurt': [S + 'player_damage.ogg'], 'player_fall': [S + 'player_falling_damage.ogg'],
    'toolbreak': [S + 'default_tool_breaks.ogg'], 'pickup': ['ENTITIES/mcl_item_entity/sounds/item_drop_pickup.ogg'],
    'eat': ['PLAYER/mcl_hunger/sounds/mcl_hunger_bite.1.ogg', 'PLAYER/mcl_hunger/sounds/mcl_hunger_bite.2.ogg'],
    'door_open': ['ITEMS/mcl_doors/sounds/doors_door_open.ogg'], 'door_close': ['ITEMS/mcl_doors/sounds/doors_door_close.ogg'],
    'chest_open': ['ITEMS/mcl_chests/sounds/default_chest_open.ogg'], 'chest_close': ['ITEMS/mcl_chests/sounds/default_chest_close.ogg'],
    'click': ['ITEMS/REDSTONE/mesecons_button/sounds/mesecons_button_push.ogg'],
    'punch': ['ENTITIES/mcl_mobs/sounds/default_punch.ogg'],
    'splash': [S + 'mcl_sounds_dug_water.ogg', S + 'mcl_sounds_place_node_water.ogg'],
    'lava_pop': rng('default_cool_lava', 3), 'poof': ['ENTITIES/mcl_mobs/sounds/mcl_mobs_mob_poof.ogg'],
    'armor': ['ITEMS/mcl_armor/sounds/mcl_armor_equip_iron.ogg', 'ITEMS/mcl_armor/sounds/mcl_armor_equip_leather.ogg'],
    'cave': [f'PLAYER/vl_cavesounds/sounds/cave{i}.ogg' for i in range(1, 6)],
    # mobs
    'pig_say': [M + 'mobs_pig.ogg'], 'pig_hurt': [M + 'mobs_pig_angry.ogg'],
    'cow_say': [M + 'mobs_mc_cow.ogg'], 'cow_hurt': [M + 'mobs_mc_cow_hurt.ogg'],
    'sheep_say': [M + 'mobs_sheep.ogg', M + 'mobs_mc_sheep_random.1.ogg', M + 'mobs_mc_sheep_random.2.ogg'],
    'sheep_hurt': [M + 'mobs_mc_sheep_damage.ogg'],
    'chicken_say': rng('mobs_mc_chicken_buck', 3, base=M), 'chicken_hurt': [M + 'mobs_mc_chicken_hurt.ogg'],
    'zombie_say': [M + 'mobs_mc_zombie_growl.ogg'], 'zombie_hurt': [M + 'mobs_mc_zombie_hurt.ogg'], 'zombie_death': [M + 'mobs_mc_zombie_death.ogg'],
    'skeleton_say': rng('mobs_mc_skeleton_random', 2, base=M), 'skeleton_hurt': [M + 'mobs_mc_skeleton_hurt.ogg'], 'skeleton_death': [M + 'mobs_mc_skeleton_death.ogg'],
    'creeper_hurt': [M + 'mobs_mc_creeper_hurt.ogg'], 'creeper_death': [M + 'mobs_mc_creeper_death.ogg'],
    'villager_say': rng('mobs_mc_villager', 7, base=M), 'villager_hurt': rng('mobs_mc_villager_hurt', 2, base=M),
    'villager_yes': rng('mobs_mc_villager_accept', 2, base=M), 'villager_trade': rng('mobs_mc_villager_trade', 4, base=M),
}

table = {}
for key, files in K.items():
    n = 0
    for f in files:
        p = os.path.join(SRC, f)
        if not os.path.exists(p):
            print('MISSING', p, file=sys.stderr); continue
        n += 1
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', p, '-ac', '1', '-ar', '32000', '-c:a', 'libmp3lame', '-b:a', '56k',
                        os.path.join(OUT, f'{key}_{n}.mp3')], check=True)
    if n: table[key] = n
print(json.dumps(table, separators=(',', ':')))
