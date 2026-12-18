import {menuLimit,mismatch} from './formChecks';
import {VERSION} from './release';
import {readSlot,slotKey,soloFlight,soloClock,lowSupply,type Slot} from './solo';
import { cameraItem } from './grip';
import './compat';
import { buildPlaza, essFx, essText, type Pos as EssPos } from './ess';
import { WinterScene, winterOn, mountWinter, setWinter } from './winter';
import { initCommunity } from './community';
import { initSeason, onQuestResult } from './season';
import { joinBanner, showJoinBanner } from './joinfx';
import { getAccount, accountNick, register as accRegister, login as accLogin, googleLogin, refresh as accRefresh, logout as accLogout, AuthError, sbGoogleGo, type AuthCfg, fetchProfile, buyRank, claimRank, type Profile } from './auth';
import * as THREE from 'three';
import './style.css';
import './frost.css';
import './pixel.css';
import {pixelScale} from './runtime131';
import {initUpdates} from './updates';
import { B, BLOCKS, faceTile, DIRX, DIRZ, bedDir, bedHead, doorOpen, doorSide, doorTop, isBed, isDoor, isLava, isLeaves, isLiquid, isLog, isSign, isSource, isTorch, isTV, isWater, isMug, seatFacing } from './blocks';
import { Fluids } from './fluids';
import { Clouds } from './clouds';
import { DayNight } from './daynight';
import { ArrowManager, DropManager, TntManager } from './entities';
import { Hud, buildHotbar as renderHotbar } from './hud';
import { itemGeometry, iconURL, setAtlas } from './icons';
import { InventoryUI, SMELT_TIME, type Container } from './inventoryUI';
import {
  FOOD, I, isDrink, Inventory, isPowerTool, itemDef, blockDrops, fuelTime, hoeTier, isBlockItem, itemName, maxDurability, maxStack, smeltResult, toolInfo, type Stack,
  FURN, isFurnItem, SPAWN_EGG_MOBS,
} from './items';
import { Particles } from './particles';
import { MobManager, type Mob, type MobCtx, type MobType } from './mobs';
import { VILLAGER_PROFS, boxGeometry } from './models';
import { EYE, Player } from './player';
import { blockSfx, initSound, setListener, setVolume, sfx, soundLog, soundStats, loadNightSounds } from './sound';
import { PnFx, PnHud, PN_PUMP } from './pnight';
import { GrFx, GrUi, GR_Y, scareSetting, setScare } from './granny';
import { CH, CS, World } from './world';
import { OnlineSession, RemotePlayers, JoinFail, type Edits, type JoinHooks } from './online';
import { exitFullscreen, goFullscreen, initTouch, isFullscreen, isTouch, looksTouch, openLayoutEditor, refitTouch } from './touch';
import { initMusic, setMusicTrack, setMusicVolume, raveMusic, ultraMusic, speakerMusic } from './music';
import { isHalloween, setThemeHook } from './theme';
import { candyIcon } from './hwcos';
import { HwBats } from './hwworld';
let hwBats: HwBats | null = null;
import type {} from './changelog';
import { pix } from './pixicons';
import { glintMaterial, hasGlint, tickGlint } from './glint';
import { FurnaceFX } from './furnacefx';
import { emoteLocked, EMOTES, type EmoteKind } from './emotes';
import { hasCustomSkin } from './skins';
import { initMenuCard, refreshMenuCard } from './menucard';
import { initLite, liteRefresh, noteFps } from './lite';
import { openAuthPopup } from './authui';
import { awEnabled, awSettings, awWatchSettings, type SiteSettings } from './aw';
import { perf } from './perf';
import { drawFace, hasOwnSkin, myTexture, mySkinOpts, onSkinChange, setSkinOption, skinState, uploadSkin, useSkin } from './skins';
import { CharView } from './charview';
import { santaHatOn, setSantaHat } from './shop';
import { SHOP_ITEMS, WEAR_LIMIT, CANDY_IN, CANDY_OUT, swapCandy, buyItem, equipItem, loadShop, myCos, onShop, setBalance, shopState, cosOf, claimDaily, playTick } from './shop';
const DAILY_MUR = [5, 5, 8, 8, 10, 12, 20];
import { drawCosIcon, Veins } from './cosmetics';
import { HW_SKINS, hwSkinCanvas, isHwSkin, wearHwSkin, wornHwSkin } from './hwskins';
import { devSkinCanvas, devSkinFile, devSkinURL } from './devskin';
import { SignRenderer, editSign, type SignTile } from './signs';
import { TvSystem, type TvTile } from './tv';
import { MugSystem, mugBlock, drinkSounds, DRINK_TIME } from './drinks';
import { LightFx } from './disco';
import { openCases } from './cases';
import { CHAT_EMO, CHAT_EMO_TXT, emoNodes, emoSvg } from './chatemo';
import { openTerminal, termOpen, termResult, termUpdate, emptyTerm, type TermTile } from './terminal';
import { devBadgeEl, isDevNick, isModNick, markDev, markMod, modBadgeEl, roleOf, roleBadgeEl, rankOf, markRank, creatorEls, markCreators } from './devbadge';
import { voice } from './voice';
import { voiceAttach, voiceDetach, voiceFrame, micDown, micUp, toggleSpk, closeVoicePanel } from './voiceui';
import { RANKS, MAX_RANK, rankDef, emblemEl, emblemURL, prevRank, nextRank } from './ranks';
import { censor } from './censor';
import { BwHud, openShop, teamName, type BwState } from './bedwars';
import { ShClient } from './shclient';
import { shEdits, shIsGun } from './shooter';
import { blocked, checkGate, gate, initAdmin, initGate } from './admin';
import { applyStatic, getLang, onLanguageChange, setLang, t } from './i18n';
import { initMessenger, msgAvatarPreview } from './messenger';
import { renderServers, addRecent, officialInfo, OFFICIAL } from './servers';

THREE.ColorManagement.enabled = false;

// ------------------------------------------------------------------ settings
interface Settings {
  lefty:boolean;run:boolean; jump:boolean; invert:boolean; bindings:Record<string,string>;
  rd: number; fov: number; sens: number; vol: number; clouds: boolean; fps: boolean;
  /** 1.0.1: music volume, render resolution %, frame limit (0 = off), automatic performance, touch look speed, touch button size %, action buttons, vibration */
  music: number; res: number; fpsCap: number; autoPerf: boolean; tsens: number; tbtn: number; tact: boolean; tpad: boolean; bob: boolean; censor: boolean; vibe: boolean; afs: boolean; ping: boolean; view: number;
  /** 1.3.2: weak-PC mode (see lite.ts) */
  lite: boolean; liteLvl: number; lowFx: boolean;
}
const PHONE = looksTouch();
const defaults: Settings = {
  lefty:false,run:false, jump:PHONE, invert:false, bindings:{},
  rd: PHONE ? 4 : 8, fov: 75, sens: 100, vol: 60, clouds: !PHONE, fps: true,
  music: 40, res: 100, fpsCap: 0, autoPerf: PHONE, tsens: 100, tbtn: 100, tact: false, tpad: false, bob: true, censor: true, vibe: true, afs: true, ping: true, view: 0, lite: false, liteLvl: 1, lowFx: false,
};
const iceProfiles={
  fast:{rd:4,res:85,fpsCap:60,autoPerf:true,clouds:false},
  mid:{rd:6,res:95,fpsCap:60,autoPerf:true,clouds:true},
  nice:{rd:8,res:100,fpsCap:0,autoPerf:false,clouds:true}
};
const settings: Settings = { ...defaults };
try { Object.assign(settings, JSON.parse(localStorage.getItem('betacraft.settings') || '{}')); } catch { /* keep defaults if the preference file was interrupted */ }
// 1.0.1 phone render rework: old phone default (75 % resolution) looked blurry -> full resolution, auto mode trims distance first
try { if (PHONE && localStorage.getItem('cubemoor.gfx2') !== '1') {
  if (settings.res === 75) settings.res = 100;
  localStorage.setItem('cubemoor.gfx2', '1');
}} catch { /* use defaults */ }
// Apply the compact preset only once. Players may turn explicit action buttons back on.
try {if(!localStorage.getItem('cubemoor.compact131')){
  settings.tact=false;localStorage.setItem('betacraft.settings',JSON.stringify(settings));localStorage.setItem('cubemoor.compact131','1');
}} catch { /* session only */ }
if(!Number.isFinite(settings.fov)||settings.fov<25||settings.fov>140)settings.fov=defaults.fov;
if(!Number.isFinite(settings.res)||settings.res<25||settings.res>200)settings.res=defaults.res;
try { if (localStorage.getItem('cubemoor.tc2') !== '1') { settings.tpad = false; localStorage.setItem('cubemoor.tc2', '1'); }} catch { /* use defaults */ }
const saveSettings = () => localStorage.setItem('betacraft.settings', JSON.stringify(settings));
setVolume(settings.vol / 100);
setMusicVolume(settings.music / 100);
initSound();
initMusic();
// menu buttons click like the original (short stone click on press)
document.addEventListener('pointerdown', (e) => {
  const b = (e.target as HTMLElement | null)?.closest?.('button');
  if (b && !(b as HTMLButtonElement).disabled) sfx('click');
}, true);

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

// ------------------------------------------------------------------ renderer
const canvas = $<HTMLCanvasElement>('c');
const dawnStep=(detail:number)=>window.dispatchEvent(new CustomEvent('dawn:step',{detail}));
dawnStep(2);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'default' });
const gpuStatus=document.createElement('div');gpuStatus.id='gpu-status';gpuStatus.hidden=true;
gpuStatus.setAttribute('role','status');gpuStatus.textContent='Восстанавливаем изображение… ';
const retryGpu=document.createElement('button');retryGpu.textContent='Перезагрузить страницу';retryGpu.onclick=()=>location.reload();
gpuStatus.append(retryGpu);document.body.append(gpuStatus);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
// 1.1.2: phones (and PCs on driver resets) can lose the WebGL context - without preventDefault it never comes back
// and the game looked "crashed" (black / frozen). Now the browser restores it and the world is rebuilt.
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ctxLost = true; gpuStatus.hidden=false; console.warn('webgl context lost'); }, false);
canvas.addEventListener('webglcontextrestored', () => { ctxLost = false; gpuStatus.hidden=true; dynRes=Math.min(dynRes,.8); resizeGame(); console.warn('webgl context restored'); world?.remeshAll(); }, false);
let ctxLost = false;
/** dynamic resolution factor (automatic performance mode lowers it when the frame rate drops) */
let dynRes = 1;
/** automatic performance mode drops view distance (chunks) before it touches the resolution */
let perfRdDrop = 0;
const effRd = () => Math.max(Math.min(3, settings.rd), settings.rd - perfRdDrop);
const glContext=renderer.getContext();
const gpuLimit=Number(glContext.getParameter(glContext.MAX_RENDERBUFFER_SIZE))||4096;
function applyRes() {
  const base = Math.min(window.devicePixelRatio || 1, perf.lite ? 1 : PHONE ? 1.25 : 1.5);
  if(ctxLost||innerWidth<1||innerHeight<1)return;
  const ratio=pixelScale(innerWidth,innerHeight,base*settings.res/100*dynRes,gpuLimit,perf.lite?1600000:PHONE?2400000:4800000);
  renderer.setDrawingBufferSize(innerWidth,innerHeight,ratio);
}
applyRes();

const SKY = new THREE.Color(0x9cc4ff);
const WATER_FOG = new THREE.Color(0x1f3f9a);
const LAVA_FOG = new THREE.Color(0xcc3a00);
const scene = new THREE.Scene();
scene.background = SKY.clone();
scene.fog = new THREE.Fog(SKY.clone(), 40, 120);
const camera = new THREE.PerspectiveCamera(settings.fov, Math.max(1,innerWidth) / Math.max(1,innerHeight), 0.05, 400);
camera.rotation.order = 'YXZ';
scene.add(camera);

/** GUI scale (like Minecraft's): menus, HUD and texts grow on big PC screens so they stay readable (1080p, 1440p, 4K) */
function applyGuiScale() {
  const w = window.innerWidth, h = window.innerHeight;
  const gs = isTouch() ? 1 : Math.max(1, Math.min(3, Math.floor(Math.min(w / 1000, h / 620) * 4) / 4));
  document.documentElement.style.setProperty('--gs', String(gs));
  document.body.classList.toggle('gui-big', gs > 1);
}
applyGuiScale();
setTimeout(applyGuiScale, 500);
function resizeGame(){
  if(innerWidth<1||innerHeight<1||ctxLost)return;
  applyGuiScale();applyRes();camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
}
let resizeFrame=0;
function queueResize(){if(!resizeFrame)resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;resizeGame()})}
window.addEventListener('resize',queueResize);
window.addEventListener('pageshow',queueResize);
document.addEventListener('fullscreenchange',queueResize);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)queueResize()});

// ------------------------------------------------------------------ assets
const atlasImg = new Image();
// the game can be served from a sandboxed (opaque-origin) page: CORS keeps the atlas canvas readable
atlasImg.crossOrigin = 'anonymous';
const atlasReady = new Promise<void>((res) => {
  atlasImg.onload = () => res();
  atlasImg.onerror = () => { dawnStep(0); const el=$("menu-loading"); el.removeAttribute("data-i18n"); el.textContent=getLang()==="ru"?"Текстуры не загрузились. Обнови страницу.":"Textures unavailable. Reload the page."; };
  atlasImg.src = `${import.meta.env.BASE_URL}atlas.png?v=112g`;
});

let clouds: Clouds;
function setupFog() {
  const far = effRd() * CS;
  const fog = scene.fog as THREE.Fog;
  fog.near = far * 0.55;
  fog.far = far - 2;
  camera.far = Math.max(far + 64, 420);
  camera.fov = settings.fov;
  camera.updateProjectionMatrix();
  clouds?.setRadiusBlocks(far);
}

let solidMat: THREE.MeshBasicMaterial;
let waterMat: THREE.MeshBasicMaterial;
let cutMat: THREE.MeshBasicMaterial;
let handMat: THREE.MeshBasicMaterial;
let atlasTex: THREE.Texture;

/** vertex colour = (skylight, blocklight, shade*AO); combined here so day/night and torches work without remeshing */
const lightU = {
  uSky: { value: new THREE.Color(1, 1, 1) },
  uTorch: { value: new THREE.Color(1, 0.84, 0.58) },
  uAmb: { value: 0.09 },
};
/** mip chain for the block atlas: levels 0..4 are downsampled per tile (alpha-weighted), below that the whole atlas */
function atlasMipmaps(img: HTMLImageElement): HTMLCanvasElement[] {
  try {
    const W = img.width, H = img.height;
    const c0 = document.createElement('canvas');
    c0.width = W; c0.height = H;
    const g0 = c0.getContext('2d', { willReadFrequently: true })!;
    g0.drawImage(img, 0, 0);
    const out: HTMLCanvasElement[] = [c0];
    let src = g0.getImageData(0, 0, W, H);
    let w = W, h = H;
    while (w > 1 || h > 1) {
      const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1);
      const dst = new ImageData(nw, nh);
      const s = src.data, d = dst.data;
      for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
        let r = 0, gg = 0, b = 0, a = 0;
        for (let k = 0; k < 4; k++) {
          const sx = Math.min(w - 1, x * 2 + (k & 1)), sy = Math.min(h - 1, y * 2 + (k >> 1));
          const i = (sy * w + sx) * 4, al = s[i + 3];
          r += s[i] * al; gg += s[i + 1] * al; b += s[i + 2] * al; a += al;
        }
        const o = (y * nw + x) * 4;
        if (a > 0) { d[o] = r / a; d[o + 1] = gg / a; d[o + 2] = b / a; }
        // keep cut-out textures (leaves, plants) from fading away in the distance
        d[o + 3] = a / 4 >= 96 ? Math.max(a / 4, 160) : a / 4;
      }
      const cv = document.createElement('canvas');
      cv.width = nw; cv.height = nh;
      cv.getContext('2d')!.putImageData(dst, 0, 0);
      out.push(cv);
      src = dst; w = nw; h = nh;
    }
    return out;
  } catch { return []; }
}
function patchLit(mat: THREE.MeshBasicMaterial) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uSky = lightU.uSky;
    sh.uniforms.uTorch = lightU.uTorch;
    sh.uniforms.uAmb = lightU.uAmb;
    sh.fragmentShader =
      'uniform vec3 uSky;\nuniform vec3 uTorch;\nuniform float uAmb;\n' +
      sh.fragmentShader.replace(
        '#include <color_fragment>',
        `#ifdef USE_COLOR
           vec3 litc = max(vec3(uAmb), max(vColor.r * uSky, vColor.g * uTorch));
           diffuseColor.rgb *= vColor.b * litc;
         #endif`,
      );
  };
  mat.customProgramCacheKey = () => 'betacraft-lit';
}

// ------------------------------------------------------------------ game state
type Mode = 'title' | 'loading' | 'play' | 'pause' | 'inv' | 'dead';
let mode: Mode = 'title';
let world: World | null = null;
let fluids: Fluids | null = null;
let player: Player | null = null;
let mobs!: MobManager;
let online: OnlineSession | null = null;
let remotes!: RemotePlayers;
let drops!: DropManager;
let signs!: SignRenderer;
let tvs!: TvSystem;
let mugs: MugSystem | null = null;
let lightFx: LightFx | null = null;
/** 1.1.2: drinks work only on the official server */
const isOfficial = () => online?.info?.id === 'official-cubemoor';
let furnFx!: FurnaceFX;
let tnt!: TntManager;
let arrows!: ArrowManager;
let particles!: Particles;
/** 1.1.2 Shooter: guns + HUD; aiming toggled by the touch button, FOV factor from the gun, a tap fired one shot, medkit cooldown */
let shc!: ShClient;
let shAim = false, shZoom = 1, shTap = false, shMedT = 0;
let seedStr = '';
let lastSaveAt = 0;
let spawnPoint = { x: 0, y: 80, z: 0 };
let bedPos: { x: number; y: number; z: number } | null = null;
// hunger
let food = 20;
let sat = 5;
let exh = 0;
let healT = 0;
let starveT = 0;
let bowT = 0;
let sleepT = 0;
let cropT = 0;
let villT = 0;
let wasGround = true;

const inv = new Inventory();
let sel = 0;
let gameMode: 'survival' | 'creative' = 'survival';
// 1.0.7: developer cheat menu
const cheat = { god: false, fly: false, speed: 1 };
let gateAt = 0;
const isDevUser = () => !!(gate.dev || shopState?.dev);
const canFly = () => gameMode === 'creative' || cheat.fly;
const dn = new DayNight(scene);
const frostSky=new THREE.Color(0xc9e9ff);
const holiday=new WinterScene(scene,PHONE);
mountWinter();
dn.hw = isHalloween();
const heldStack = () => inv.slots[sel];
const heldId = () => inv.slots[sel]?.id ?? 0;
const MAX_HP = 20;
let hp = MAX_HP;
let air = 15;
let invuln = 0;
let lavaT = 0;
let cactusT = 0;
let fallPeak = 0, lastPy = 0;
const cheatEl = document.getElementById('cheat')!;
let stepX = 0, stepZ = 0, stepDist = 0, airPeak = 0, stepGround = true, wasWater = false, caveT = 60, digT = 0;
let shakeT = 0;
const hud = new Hud();

function creativePalette(): number[] {
  const out: number[] = [];
  for (let i = 1; i < B.COUNT; i++) if (BLOCKS[i]?.placeable) out.push(i);
  for (let i = I.STICK; i <= I.LAVA_BUCKET; i++) out.push(i);
  for (let i = 0; i < 4; i++) out.push(I.HOES + i);
  for (let i = 0; i < 16; i++) out.push(I.TOOLS + i);
  for (let i = 0; i < 16; i++) out.push(I.ARMOR + i);
  out.push(I.SHEARS, I.SIGN, I.TV);
  if (isOfficial()) for (let k = 0; k < 5; k++) out.push(I.DRINK + k); // 1.1.2: drinks (official server)
  if (isOfficial()) out.push(I.TERM); // 1.1.2: payment terminal (official server)
  out.push(I.CHAIR, I.SOFA, I.FTABLE, I.LAMP, I.DISCO, I.DFLOOR); // 1.1.2: furniture + the disco
  for (let k = 0; k < SPAWN_EGG_MOBS.length; k++) out.push(I.SPAWN_EGG + k); // 1.3.1: spawn eggs
  out.push(I.XMAS_TREE); // 1.3.1: the Christmas tree
  return out;
}

const invUI = new InventoryUI($('inventory'), inv, {
  creative: () => gameMode === 'creative',
  palette: creativePalette,
  onChange: () => { buildHotbar(); updateHand(); if (openTile) tileDirty = true; },
  dropItem: (s) => throwItem(s),
  onClose: () => closeInventory(),
  noCraft: () => (noCraftMode() ? [B.TABLE] : []),
});

let activeSlot:Slot='survival';
let preciseFlight=false, saveFailed=false, warnedFood=false, warnedAir=false;
const soloText=(ru:string,en:string)=>getLang()==='ru'?ru:en;
function slotName(slot:Slot){return t(slot==='creative'?'worlds.creative':'worlds.survival');}
function syncSoloPause(){
  const box=$('solo-detail');box.classList.toggle('hidden',!!online||!player);
  if(online||!player)return;
  const pos=[player.x,player.y,player.z].map(Math.floor).join(' / ');
  const vitals=gameMode==='survival'?` · ♥ ${hp}/${MAX_HP} · ${soloText('Еда','Food')} ${food}/20`:'';
  $('solo-stats').textContent=`${slotName(gameMode)} · ${dn.clock()}${vitals} | XYZ: ${pos}`;
  $('solo-speed').classList.toggle('hidden',gameMode!=='creative');
  $('solo-speed').setAttribute('aria-pressed',String(preciseFlight));
  $('solo-speed').textContent=soloText('Точный полёт','Precision flight')+': '+t(preciseFlight?'options.on':'options.off');
}


function hashSeed(s: string): number {
  if (/^-?\d{1,9}$/.test(s)) return parseInt(s, 10);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h | 0;
}

function saveGame() {
  if (online) { saveMp(); lastSaveAt = performance.now(); if (online.isHost && !mobs.replica) sendMobBlob(); return; }
  if (!world || !player || mode === 'dead') return;
  const data = {
    v: 2, seed: seedStr,
    edits: world.serializeEdits(), tiles: world.serializeTiles(),
    p: { x: player.x, y: player.y, z: player.z, yaw: player.yaw, pitch: player.pitch, fly: player.flying },
    inv: inv.toJSON(), animals: mobs.serialize(), sel, mode: gameMode, time: dn.t, hp, air, exh, spawn: spawnPoint, bed: bedPos, food, sat,
  };
  try {
    localStorage.setItem(slotKey(activeSlot),JSON.stringify(data));
    saveFailed=false;
    $('solo-save').textContent=soloText('Мир сохранён','World saved');
  } catch {
    const message=soloText('Не удалось сохранить мир. Проверьте свободное место.','Save failed. Check available storage.');
    if(!saveFailed)toast(message);
    saveFailed=true;$('solo-save').textContent=message;
  }
  $('solo-save').classList.toggle('failed',saveFailed);
  lastSaveAt = performance.now();
}

// ------------------------------------------------------------------ multiplayer: own inventory per server
const mpKey = (sess: OnlineSession) => `cubemoor.mp.${sess.info.id}.${sess.nick.toLowerCase()}`;
function saveMp() {
  if (!online || !player || bw) return;
  const dead = mode === 'dead';
  const data = {
    seed: seedStr, inv: inv.toJSON(), sel, hp: dead ? MAX_HP : hp, food: dead ? 20 : food, sat, spawn: spawnPoint, bed: bedPos,
    p: dead ? { x: spawnPoint.x, y: spawnPoint.y + 0.2, z: spawnPoint.z, yaw: player.yaw, pitch: 0 } : { x: player.x, y: player.y, z: player.z, yaw: player.yaw, pitch: player.pitch },
  };
  try { localStorage.setItem(mpKey(online), JSON.stringify(data)); } catch { /* quota */ }
}
function loadMp(sess: OnlineSession) {
  let d: any = null;
  try { d = JSON.parse(localStorage.getItem(mpKey(sess)) ?? 'null'); } catch { d = null; }
  if (!d || d.seed !== seedStr || !player) return;
  inv.load(d.inv);
  sel = Math.max(0, Math.min(8, d.sel ?? 0));
  if (typeof d.hp === 'number') hp = Math.max(1, Math.min(MAX_HP, d.hp));
  if (typeof d.food === 'number') food = Math.max(0, Math.min(20, d.food));
  if (typeof d.sat === 'number') sat = Math.max(0, Math.min(20, d.sat));
  if (d.spawn) spawnPoint = d.spawn;
  bedPos = d.bed ?? null;
  if (d.p) Object.assign(player, { x: d.p.x, y: d.p.y, z: d.p.z, yaw: d.p.yaw, pitch: d.p.pitch });
}

// ------------------------------------------------------------------ screens
const screens = ['online', 'admin', 'cheat', 'auth', 'title', 'profile', 'skins', 'shop', 'multi', 'modes', 'bwq', 'worlds', 'options', 'updates', 'controls', 'pause', 'inventory', 'trade', 'loading', 'death'];
function show(id: string | null) {
  for (const s of screens) $(s).classList.toggle('hidden', s !== id);
  if (id === 'title') { try { refreshMenuCard(); } catch { /* card not built yet */ } try { syncProfileChip(); } catch { /* not set up yet */ } if (Date.now() - gateAt > 4000) { gateAt = Date.now(); void checkGate(); } }
}

// ------------------------------------------------------------------ worlds
let menuYaw = 0;
const menuCenter = new THREE.Vector3();

function makeWorld(seed: number): World {
  const w = new World(seed, solidMat, waterMat, cutMat);
  scene.add(w.group);
  const fl = new Fluids(w);
  fluids = fl;
  w.onChange = (x, y, z) => fl.changed(x, y, z);
  fl.onWash = (x, y, z, id) => { if (gameMode === 'survival' && id !== B.TALLGRASS) spawnDrops(blockDrops(id, true), x + 0.5, y + 0.3, z + 0.5, 0.3); };
  decay.clear();
  if (!mobs) mobs = new MobManager(scene, w);
  else mobs.setWorld(w);
  drops.clear();
  tnt.clear();
  arrows.clear();
  particles?.clear();
  remotes?.clear();
  return w;
}

function startMenuWorld() {
  world?.dispose();
  const seed = (Math.random() * 2 ** 31) | 0;
  world = makeWorld(seed);
  player = null;
  const sp = world.findSpawn();
  menuCenter.set(sp.x, sp.y + 16, sp.z);
  menuYaw = Math.random() * Math.PI * 2;
}

// ------------------------------------------------------------------ starting a game
let loadTarget = 0;
let newMode: 'survival' | 'creative' = 'survival';
function startGame(seed: string, loadSave: boolean, net?: { sess: OnlineSession; edits: Edits }) {
  if (blocked()) return; // maintenance / ban: the screen must not be skipped (1.1.1)
  let saved:any=null;
  if(!net){
    let previous;
    try{previous=readSlot(localStorage,newMode);}catch{showSlotError();return;}
    if(loadSave){if(!previous){syncMode();return;}saved=previous;}
    else if(previous&&!window.confirm(soloText(`Заменить мир «${slotName(newMode)}» (${previous.seed})? Второй режим не изменится.`,`Replace ${slotName(newMode)} (${previous.seed})? The other slot is unaffected.`)))return;
    activeSlot=newMode;saveFailed=warnedAir=warnedFood=false;
    try{preciseFlight=localStorage.getItem('cubemoor.precise')==='1';}catch{preciseFlight=false;}
    mineQueued=useQueued=false;mining.active=false;mining.p=0;seat=eating=drinking=null;
    lastSpaceTap=lastWTap=-Infinity;lastSaveAt=performance.now();
  }
  world?.dispose();
  online = net?.sess ?? null;
  seedStr = net ? net.sess.info.seed : saved ? saved.seed : seed.trim() || String((Math.random() * 1e9) | 0);
  gameMode = net ? net.sess.info.game_mode : saved ? saved.mode ?? 'survival' : newMode;
  world = makeWorld(hashSeed(seedStr));
  const isBw = !!(net && (net.sess.info as unknown as { bw?: number }).bw);
  const isLava = isBw && !!(net!.sess.info as unknown as { lava?: number }).lava;
  const isSky = isBw && !!(net!.sess.info as unknown as { sky?: number }).sky;
  const isHg = isBw && !!(net!.sess.info as unknown as { hg?: number }).hg;
  const isPn = isBw && !!(net!.sess.info as unknown as { pn?: number }).pn; // 1.0.8 Pumpkin Night
  const isGr = isPn && !!(net!.sess.info as unknown as { gr?: number }).gr; // 1.0.9 Granny's Dark Forest (runs on the Pumpkin Night engine)
  const isSh = isBw && !!(net!.sess.info as unknown as { sh?: number }).sh; // 1.1.2 Shooter: the city is built here from the seed (the server sends only the waiting room)
  if (isSh) {
    const city = shEdits(Number(net!.sess.info.seed) || 1);
    for (const [k, v] of Object.entries(net!.edits)) Object.assign((city[k] ??= {}), v);
    net!.edits = city;
  }
  if (isSh) shc.start(); else shc.stop();
  world.voidWorld = isBw && !isHg; // Hunger Games: the natural world of the seed (no villages)
  world.noVillages = isHg;
  if (hgWall) hgWall.visible = false;
  bw = isBw ? { pn: isPn, pnStun: 0, pnBlind: 0, pnRel: 0, pnAskT: 0, pnHeartT: 0, pnOwlT: 0, pnRole: 's', pnDawn: false, lava: isLava, sky: isSky, hg: isHg, sh: isSh, hgT0: 0, fzAt: 0, gong: false, hurtT: 0, ffa: isLava || isSky || isHg || isSh, lvNext: 0, s: null, prot: isLava || isSky || isHg ? new Set() : bwProtFrom(net!.edits), spec: false, loadedSent: false, startAt: 0, respawnAt: 0, lastBig: '', shop: null, warnT: 0, prepAt: 0, endAt: 0, minWarn: false } : null;
  setMusicTrack(isGr ? 'granny' : isBw ? 'sea' : 'theme');
  bwHud.show(isBw);
  mobs.disabled = isBw;
  mobs.peaceful = !!net && net.sess.info.id === 'official-cubemoor'; // 1.1.2: no zombies / creepers / skeletons on the official server
  mobs.replica = false;
  // 1.0.8: Halloween in single player - pumpkins on the grass, pumpkin-headed zombies / skeletons, bats at night
  const hwOn = !net && isHalloween();
  world.hwDeco = hwOn; mobs.hw = hwOn; dn.hw = hwOn || (isPn && !isGr); // Granny's Forest: a cold dark night, not the purple Halloween sky
  hwBats?.dispose(); hwBats = hwOn || isPn ? new HwBats(scene) : null;
  pnHud.setGr(isGr); pnHud.show(isPn); pnFx.clear(); remotes.clearPn();
  grS = isGr ? { car: null, hut: null, hides: [], need: 5, fixed: false, out: false, granny: '', cine: null, bellT: 0, ambT: performance.now() + 15_000, silT: performance.now() + 50_000, dollT: 0 } : null;
  grFx.show(isGr); grUi.hideAll();
  if (isPn) loadNightSounds();
  if (hwOn) setTimeout(() => { if (mode !== 'title') { addChat(null, t('hw.single'), true); toast(t('hw.singleT')); } }, 4000);
  if (net) attachOnline(net.sess, net.edits);
  player = new Player(world);
  hp = MAX_HP; air = 15; invuln = 0; lavaT = 0;
  food = 20; sat = 5; exh = 0; healT = 0; starveT = 0; bowT = 0; sleepT = 0; bedPos = null;
  if (saved) {
    world.loadEdits(saved.edits ?? {});
    world.loadTiles(saved.tiles ?? {});
    mobs.load(saved.animals);
    Object.assign(player, { x: saved.p.x, y: saved.p.y, z: saved.p.z, yaw: saved.p.yaw, pitch: saved.p.pitch, flying: !!saved.p.fly });
    inv.load(saved.inv);
    sel = Number.isInteger(saved.sel)?Math.min(8,Math.max(0,saved.sel)):0;
    if (typeof saved.time === 'number') dn.t = saved.time;
    if (typeof saved.hp === 'number') hp = Math.min(MAX_HP,Math.max(1, saved.hp));
    spawnPoint = saved.spawn ?? world.findSpawn();
    bedPos = saved.bed ?? null;
    // fields added in later versions fall back to defaults so old saves keep working
    if(Number.isFinite(saved.air))air=Math.max(0,Math.min(15,saved.air));
    if(Number.isFinite(saved.exh))exh=Math.max(0,Math.min(4,saved.exh));
    if (typeof saved.food === 'number') food = Math.max(0, Math.min(20, saved.food));
    if (typeof saved.sat === 'number') sat = Math.max(0, Math.min(20, saved.sat));
  } else {
    const sp = bw ? { ...BW_ROOM } : world.findSpawn();
    spawnPoint = sp;
    player.teleport(sp.x, sp.y + 0.2, sp.z);
    player.yaw = Math.random() * Math.PI * 2;
    inv.load({});
    sel = 0;
    dn.set(1000);
    if (net && !bw) { const had = !!localStorage.getItem(mpKey(net.sess)); loadMp(net.sess); essStart(net.sess, had); }
  }
  if (gameMode === 'survival') player.flying = false;
  fallPeak = player.y;
  buildHotbar();
  updateHand();
  loadTarget = 2;
  mode = 'loading';
  $('bar-fill').style.width = '0%';
  $('loading-title').textContent = net ? t('net.loadingWorld') : saved ? t('loading.saved') : t('loading.new');
  show('loading');
  $('hud').classList.add('hidden');
}

// ------------------------------------------------------------------ multiplayer (beta)
const chatEl = $('chat');
const chatInput = $<HTMLInputElement>('chat-input');
let chatOpen = false;
const chatHist: string[] = [];
let chatHistI = -1;
/** Minecraft-like chat line: coloured <nick>, fades out after 10 s, the full history shows while the chat is open */
function addChat(nick: string | null, text: string, sys = false) {
  const d = document.createElement('div');
  d.className = 'msg' + (sys ? ' sys' : '');
  if (nick) {
    const n = document.createElement('span');
    n.className = 'nk';
    n.textContent = `<${censor(nick)}> `;
    const rl = roleOf(nick), rk = rankOf(nick);
    if (rk > 1) { n.prepend(emblemEl(rk, `${t('prof.rank', { n: rk })} · ${rankDef(rk).name[getLang()]}`, 16)); n.classList.add('rk' + rk); }
    else cosOf(nick, () => {}); // learn the rank for the next lines
    cosOf(nick, (c) => { if (c.nick && /^nick_[a-z]+$/.test(c.nick)) n.classList.add('nkfx', c.nick); if (c.nfr && /^nfr_[a-z]+$/.test(c.nfr)) { const wrap = () => { if (!n.parentNode) return; const fr = document.createElement('span'); fr.className = 'nfr ' + c.nfr; n.replaceWith(fr); fr.append(n); }; if (n.parentNode) wrap(); else queueMicrotask(wrap); } }); // 1.1.2: bought name colour (1.1.3: name frame)
    if (rl) n.prepend(roleBadgeEl(rl, t(rl === 'o' ? 'role.owner' : 'role.admin'), 16));
    n.prepend(...creatorEls(nick, (c) => t('cr.' + c), 16));
    if (isModNick(nick)) n.prepend(modBadgeEl(t('mod.badge'), 16));
    if (isDevNick(nick)) { n.classList.add('dev'); n.prepend(devBadgeEl(t('dev.badge'), 16)); }
    const team = bw?.s?.teams.find((tm) => tm.pl.some((p) => p.n === nick));
    n.style.color = team ? team.color : rk > 1 ? rankDef(rk).color : `hsl(${[...nick].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % 360},70%,72%)`;
    if (isDevNick(nick)) n.style.color = '#ffd86b';
    d.append(n, ...emoNodes(censor(text)));
  } else d.append(...emoNodes(censor(text)));
  const atBottom = chatEl.scrollHeight - chatEl.scrollTop - chatEl.clientHeight < 30;
  chatEl.appendChild(d);
  while (chatEl.children.length > 100) chatEl.firstElementChild?.remove();
  if (atBottom || !chatOpen) chatEl.scrollTop = chatEl.scrollHeight;
  setTimeout(() => d.classList.add('old'), 10000);
}
function updateBadge() {
  const b = $('netbadge');
  if (!online) { b.classList.add('hidden'); return; }
  b.classList.remove('hidden');
  b.replaceChildren();
  const dot = document.createElement('i');
  b.append(dot, `${online.players.size}/${online.info.max_players} · ${online.info.name}`);
}
// ------------------------------------------------------------------ BedWars (beta, game modes)
interface BwLocal {
  /** 1.0.8 Pumpkin Night: stunned / blinded until, release + last candy request (performance.now), heartbeat + owl timers, my role, the dawn was shown */
  pn: boolean; pnStun: number; pnBlind: number; pnRel: number; pnAskT: number; pnHeartT: number; pnOwlT: number; pnRole: 's' | 'p'; pnDawn: boolean;
  /** "Rising lava" instead of BedWars; lvNext = when the lava rises next (performance.now) */
  lava: boolean; lvNext: number;
  /** SkyWars (1.0.7); ffa = everyone for themselves, one life, no shop (Rising lava or SkyWars) */
  sky: boolean; ffa: boolean;
  /** Hunger Games (1.0.8): match start (performance.now), end of the freeze on the pedestals, the gong was shown, border damage timer */
  hg: boolean; hgT0: number; fzAt: number; gong: boolean; hurtT: number;
  /** 1.1.2 Shooter */
  sh: boolean;
  s: BwState | null; prot: Set<string>; spec: boolean; loadedSent: boolean; startAt: number; respawnAt: number; lastBig: string;
  shop: { close(): void; isOpen(): boolean } | null; warnT: number; prepAt: number; endAt: number; minWarn: boolean; started?: boolean;
}
let bw: BwLocal | null = null;
const BW_ROOM = { x: 0.5, y: 63, z: 0.5 };
const bwHud = new BwHud($('hud'));
const pnHud = new PnHud($('hud'), (k, v) => t(k, v));
pnHud.onUse = (k) => pnUse(k);
let pnFx!: PnFx;
let grFx!: GrFx;
const grUi = new GrUi((k, v) => t(k, v));
grUi.onSkip = () => grCineEnd();
/** 1.0.9 Granny's Dark Forest: local state of the mode (null in every other mode) */
interface GrLocal {
  car: { x: number; z: number } | null; hut: { x: number; z: number; door: { x: number; z: number } } | null; hides: [number, number][]; need: number;
  fixed: boolean; out: boolean; granny: string; cine: { t0: number; laugh: boolean; flash: boolean } | null;
  bellT: number; ambT: number; silT: number; dollT: number;
}
let grS: GrLocal | null = null;
const GR_NIGHT = 420_000;
bwHud.show(false);
/** map blocks sent by the server are protected (only player blocks and enemy beds can be broken) */
function bwProtFrom(edits: Edits): Set<string> {
  const out = new Set<string>();
  for (const k of Object.keys(edits)) {
    const [cx, cz] = k.split(',').map(Number);
    for (const i of Object.keys(edits[k])) {
      const id = edits[k][i];
      if (!id || isBed(id)) continue;
      const n = Number(i);
      out.add(`${cx * 16 + (n & 15)},${n >> 8},${cz * 16 + ((n >> 4) & 15)}`);
    }
  }
  return out;
}
const bwTeam = (i: number) => bw?.s?.teams.find((x) => x.i === i);
function bwBig(title: string, sub: string, color = '#fff') {
  if (!bw) return;
  const k = title + '|' + sub;
  if (k === bw.lastBig) return;
  bw.lastBig = k;
  bwHud.say(title, sub, 0, color);
}
function onBw(m: any) {
  if (!bw) return;
  if (m.t === 'bw') {
    bw.s = m as BwState;
    bwHud.teams(bw.s);
    if (bw.s.lava) bw.lvNext = typeof bw.s.lava.next === 'number' ? performance.now() + bw.s.lava.next : 0;
    if (bw.s.ph === 'play' && typeof bw.s.left === 'number' && !bw.lava) bw.endAt = performance.now() + bw.s.left;
    if (bw.s.pn) pnState(bw.s);
    if (bw.s.sh) shc.score(bw.s.sh.sc, online?.pid ?? '', bw.s.sh.goal);
    if (bw.s.hg && bw.s.ph !== 'room') { bw.hgT0 = performance.now() - bw.s.hg.el; bw.fzAt = bw.s.hg.fz > 0 ? performance.now() + bw.s.hg.fz : 0; }
    else if (bw.s.ph !== 'play') { bw.endAt = 0; bwHud.time(-1); }
    for (const tm of bw.s.teams) for (const p of tm.pl) {
      if (p.i === online?.pid) continue;
      remotes.setTagColor(p.i, tm.color);
      if (p.e) remotes.remove(p.i); // out of the match = invisible spectator, drop the frozen avatar
    }
    if (bw.s.ph === 'room') {
      if (typeof m.start === 'number') bw.startAt = performance.now() + m.start;
      else bwBig(t('bw.room'), t('bw.roomWait', { n: m.loaded, total: m.total }));
    }
    return;
  }
  if (m.t === 'bwr') { bwSpawn(m); return; }
  if (m.t !== 'bwev') return;
  if (bw.pn && pnEvent(m)) return;
  const me = bw.s?.me ?? -1;
  switch (m.k) {
    case 'start':
      bw.startAt = 0; bw.lastBig = '';
      if (Number(m.prep) > 0) bw.prepAt = performance.now() + Number(m.prep);
      else bwHud.say(t('bw.go'), t('bw.goSub'), 2400, '#ffdd55');
      sfx('villager');
      if (bw.lava) { bwHud.say(t('lv.start'), t('lv.startSub'), 6000, '#ffaa33'); addChat(null, t('lv.tip'), true); }
      else if (bw.hg) { bw.gong = false; bwHud.say(t('hg.start'), t('hg.startSub'), 4000, '#ffc94d'); addChat(null, t('hg.tip'), true); }
      else if (bw.sh) { bwHud.say(t('sh.start'), t('sh.startSub', { n: bw.s?.sh?.goal ?? 25 }), 4000, '#ffb347'); addChat(null, t(document.body.classList.contains('touch') ? 'sh.tipTouch' : 'sh.tip'), true); }
      else if (bw.sky) { bwHud.say(t('sw.start'), t('sw.startSub'), 5000, '#8fd8ff'); addChat(null, t('sw.tip'), true); }
      else addChat(null, t('bw.shopHint'), true);
      break;
    case 'fight':
      bw.prepAt = 0; bw.lastBig = '';
      if (bw.lava) bwHud.say(t('lv.go'), t('lv.goSub'), 3000, '#ff8833');
      else if (bw.hg) bwHud.say(t('hg.fight'), t('hg.fightSub'), 3000, '#ff6a4a');
      else if (bw.sh) bwHud.say(t('sh.go'), t('sh.goSub'), 2200, '#ff6a3a');
      else if (bw.sky) bwHud.say(t('bw.go'), t('sw.goSub'), 2600, '#8fd8ff');
      else bwHud.say(t('bw.go'), t('bw.goSub'), 2400, '#ffdd55');
      sfx('explode'); buzz(150);
      break;
    case 'bed': {
      const tm = bwTeam(m.vt);
      addChat(null, t('bw.bedGone', { team: tm ? teamName(tm.key) : '?', by: String(m.by ?? '?') }), true);
      sfx('break_tool');
      if (m.vt === me) { bw.lastBig = ''; bwHud.say(t('bw.myBedGone'), t('bw.myBedSub'), 3500, '#ff5555'); buzz(200); }
      break;
    }
    case 'kill': {
      if (bw.sh) { // Shooter: the kill feed instead of chat lines
        const mine = !!m.by && !!online && m.bi === online.pid;
        shc.feed(m.by ?? null, String(m.v ?? '?'), Number(m.w) || 0, !!m.hs, mine || m.vi === online?.pid);
        if (mine && m.vi !== online?.pid) { sfx('pop'); toast(t(m.hs ? 'sh.youKilledHs' : 'sh.youKilled', { v: String(m.v ?? '') })); buzz(40); }
        break;
      }
      const txt = m.by ? t('bw.kill', { v: m.v, by: m.by }) : t('bw.die', { v: m.v });
      addChat(null, txt + (m.fin && !bw.ffa ? ' — ' + t('bw.final') : ''), true);
      if (m.by && online && m.by === online.nick) { sfx('pop'); if (m.fin && !bw.ffa) toast(t('bw.final')); }
      if (bw.hg) { sfx('explode'); shakeT = Math.max(shakeT, 0.12); } // the cannon: a tribute has fallen
      break;
    }
    case 'lava': sfx('fuse'); break;
    case 'hg': { // Hunger Games timeline: feastSoon / border / dm / last
      const k = String(m.e), txt = t('hg.' + k);
      addChat(null, txt, true); toast(txt); buzz(120);
      if (k === 'border' || k === 'dm') { bw.lastBig = ''; bwHud.say(txt, t('hg.left', { n: Number(m.n) || 0 }), 3500, '#ff5555'); sfx('fuse'); } else sfx('click');
      break;
    }
    case 'feast': {
      const fl: string[] = Array.isArray(m.fallen) ? m.fallen.map(String) : [];
      bw.lastBig = '';
      bwHud.say(t('hg.feast'), fl.length ? t('hg.fallen', { n: fl.length }) : t('hg.noFallen'), 4500, '#ffc94d');
      addChat(null, t('hg.feast'), true);
      addChat(null, fl.length ? t('hg.fallen', { n: fl.length }) + ': ' + fl.join(', ') : t('hg.noFallen'), true);
      sfx('chest_open'); buzz(100);
      break;
    }
    case 'refill': addChat(null, t('sw.refill'), true); toast(t('sw.refill')); sfx('chest_open'); buzz(80); break;
    case 'lvfast': addChat(null, t('lv.fast'), true); toast(t('lv.fast')); buzz(120); break;
    case 'dead': if (mode !== 'dead' && player && hp > 0) die(); bw.respawnAt = performance.now() + (Number(m.ms) || 5000); if (bw.sh && m.by) addChat(null, t('sh.killedBy', { n: String(m.by) }), true); break;
    case 'out': bwSpectate(); bw.lastBig = ''; bwHud.say(bw.lava ? t('lv.out') : bw.hg ? t('hg.out') : t('bw.out'), t('bw.outSub'), 4000, '#ff5555'); break;
    case 'quit': addChat(null, t('bw.quit', { v: m.v }), true); break;
    case 'bots': addChat(null, t('bw.withBots', { n: Number(m.n) || 1 }), true); break;
    case 'gens': addChat(null, t('bw.gensUp', { n: ['I', 'II', 'III', 'IV'][Math.max(0, Math.min(3, (Number(m.tier) || 2) - 1))] }), true); toast(t('bw.gensUp', { n: ['I', 'II', 'III', 'IV'][Math.max(0, Math.min(3, (Number(m.tier) || 2) - 1))] })); sfx('trade'); break;
    case 'q': { const l = onQuestResult(m); l.forEach((s, i) => setTimeout(() => { toast(s); addChat(null, s, true); }, 1800 + i * 2200)); if (m.done?.length || m.bonus > 0) sfx('cwin'); break; } // 1.1.3 quests / season points
    case 'mur': { // murites for the win (sent only to me)
      if (m.v > 0) { setBalance(m.bal | 0, m.c > 0 ? m.cbal | 0 : undefined); const msg = t('shop.mur', { n: m.v, b: m.bal | 0 }) + (m.c > 0 ? ' · ' + t('shop.candyWin', { n: m.c }) : ''); toast(msg); addChat(null, msg, true); }
      else addChat(null, t('shop.murMax'), true);
      break;
    }
    case 'win': {
      const won = m.wt === me && me >= 0;
      const tm = bwTeam(m.wt);
      bw.lastBig = '';
      bw.endAt = 0; bwHud.time(-1);
      const res = bw.ffa ? (tm && Array.isArray(m.names) && m.names[0] ? t(bw.hg ? 'hg.winner' : bw.sky ? 'sw.winner' : bw.sh ? 'sh.winner' : 'lv.winner', { n: String(m.names[0]) }) : t('bw.draw'))
        : tm ? t('bw.winner', { team: teamName(tm.key) }) : t('bw.draw');
      bwHud.say(won ? t('bw.win') : t('bw.lose'), m.to ? t('bw.timeUp') + ' ' + res : res, 0, won ? '#ffdd55' : '#ff7777');
      if (m.to) addChat(null, t('bw.timeUp'), true);
      addChat(null, t('bw.backSoon'), true);
      sfx(won ? 'trade' : 'death');
      if (won) victoryFx();
      break;
    }
  }
}
/** the server says: (re)spawn at x, y, z (first = the match starts: fresh kit) */
function bwSpawn(m: any) {
  if (!bw || !player || !world) return;
  const x = Number(m.x), y = Number(m.y), z = Number(m.z);
  bw.respawnAt = 0; bw.lastBig = '';
  spawnPoint = { x, y, z };
  bedPos = null;
  if (mode === 'dead') { respawn(); bwHud.hideBig(); } else player.teleport(x, y + 0.2, z);
  hp = MAX_HP; food = 20; sat = 5; invuln = 2;
  player.yaw = Math.atan2(x, z); player.pitch = 0;
  player.vx = player.vy = player.vz = 0;
  player.flying = false;
  if (bw.pn) { // Pumpkin Night: a torch (survivors) / the scythe (pumpkins), nothing else
    bw.started = true;
    if (bw.s && bw.s.ph === 'room') bw.s.ph = 'play';
    pnKit();
    fallPeak = player.y;
    return;
  }
  if (bw.sh) { // Shooter: the same kit on every life (rifle, pistol, 2 grenades, a medkit), full magazines
    bw.started = true;
    if (bw.s && bw.s.ph === 'room') bw.s.ph = 'play';
    inv.load({});
    inv.slots[0] = { id: I.RIFLE, count: 1 }; inv.slots[1] = { id: I.PISTOL, count: 1 }; inv.slots[2] = { id: I.GRENADE, count: 2 }; inv.slots[3] = { id: I.MEDKIT, count: 1 };
    sel = 0;
    shc.reset();
    shAim = false;
    fallPeak = player.y;
    buildHotbar(); updateHand();
    return;
  }
  if (m.first) {
    bw.started = true;
    if (bw.s && bw.s.ph === 'room') bw.s.ph = 'play';
    inv.load({});
    if (!bw.ffa) for (let p = 0; p < 4; p++) inv.armor[p] = { id: I.ARMOR + p, count: 1 }; // leather armour
    sel = 0;
  }
  if (!bw.ffa && !inv.slots.some((st) => st && toolInfo(st.id)?.kind === 'sword')) {
    if (!inv.slots[0]) inv.slots[0] = { id: I.TOOLS + 3, count: 1 }; else inv.add(I.TOOLS + 3, 1);
  }
  fallPeak = player.y;
  buildHotbar(); updateHand();
}
// ---- 1.1.2 Shooter
/** slower look while aiming (the zoom) */
function shSens() { return bw?.sh ? Math.max(0.3, shZoom) : 1; }
function shHurtDir(fx: number, fz: number) { if (player) shc.hurtDir(Math.atan2(-(fx - player.x), -(fz - player.z)) - player.yaw); }
/** throw a grenade (G / touch button / using the grenade item) */
function shNade() {
  if (!bw?.sh || !player || !online || mode !== 'play' || bw.s?.ph !== 'play' || bw.spec) return;
  if (bwPrep()) { bwWarn('bw.noPvp'); return; }
  const i = inv.slots[sel]?.id === I.GRENADE ? sel : inv.slots.findIndex((st) => st?.id === I.GRENADE);
  if (i < 0) { bwWarn('sh.noNade'); sfx('click'); return; }
  if (shc.cool > 0.3) return;
  const st = inv.slots[i]!;
  st.count--; if (st.count <= 0) inv.slots[i] = null;
  shc.throwNade(online.pid); shc.cool = 0.5; swing = 1;
  buildHotbar(); updateHand();
}
/** using the held item in the Shooter: grenade / medkit (guns fire in shFrame) */
function shUse(lmb: boolean, rmb: boolean) {
  const h = heldId();
  if (h === I.GRENADE && (lmb || rmb) && breakCd <= 0) { breakCd = 0.7; shNade(); }
  else if (h === I.MEDKIT && (lmb || rmb) && breakCd <= 0 && performance.now() > shMedT) {
    breakCd = 0.8;
    if (hp >= MAX_HP) { bwWarn('sh.full'); return; }
    shMedT = performance.now() + 1500;
    hp = Math.min(MAX_HP, hp + 10);
    const st = inv.slots[sel]!;
    st.count--; if (st.count <= 0) inv.slots[sel] = null;
    sfx('ahh'); swing = 1; toast(t('sh.healed'));
    buildHotbar(); updateHand();
  }
}
/** every frame in the Shooter: the gun (fire / aim / reload), recoil, touch aim assist, no hunger */
function shFrame(dt: number) {
  if (!bw?.sh || !player) return;
  const can = mode === 'play' && !!bw.s && bw.s.ph === 'play' && !bw.spec && hp > 0;
  const gun = shIsGun(heldId());
  if (!gun) shAim = false;
  const fire = can && gun && (mouse.left || shTap);
  shTap = false;
  const aim = can && gun && (mouse.right || shAim);
  shZoom = shc.frame(dt, { held: mode === 'dead' ? 0 : heldId(), fire, aim, can: can && !bwPrep(), moving: moveIntent(), ground: player.onGround, crouch: sneaking(), view0: viewNow() === 0 && mode !== 'dead' });
  if (shc.kick.p || shc.kick.y) {
    player.pitch = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, player.pitch + shc.kick.p));
    player.yaw += shc.kick.y;
    shc.kick.p = shc.kick.y = 0;
  }
  if (isTouch() && can && (fire || aim || mouse.left)) {
    const a = shc.assist(dt, player.yaw, player.pitch, aim ? 1 : 0.6);
    if (a) { player.yaw = a.yaw; player.pitch = Math.max(-1.55, Math.min(1.55, a.pitch)); }
  }
  shc.nadeCount(inv.slots.reduce((n, st) => n + (st?.id === I.GRENADE ? st.count : 0), 0));
  food = 20; sat = 5;
}
/** out of the match: fly around invisibly and watch */
function bwSpectate() {
  if (!bw || !player) return;
  bw.spec = true;
  bw.shop?.close();
  gameMode = 'creative';
  inv.load({});
  if (mode === 'dead') { mode = 'play'; show(null); $('hud').classList.remove('hidden'); lockPointer(); }
  hp = MAX_HP;
  player.teleport(0.5, Math.max(58, (bw.s?.lava?.y ?? 0) + 12, (bw.s?.hg?.h0 ?? 0) + 24), 0.5);
  player.flying = true;
  buildHotbar(); updateHand();
}
function bwFrame() {
  if (!bw || !online || !player) return;
  const now = performance.now();
  if (!bw.loadedSent && mode === 'play') { bw.loadedSent = true; online.bwSend({ t: 'bwl' }); }
  const s = bw.s;
  if (s?.ph === 'room') {
    if (bw.startAt) {
      const sec = Math.max(1, Math.ceil((bw.startAt - now) / 1000));
      const tm = bwTeam(s.me);
      const before = bw.lastBig;
      bwBig(String(sec), bw.ffa ? t('lv.ffa') : t('bw.yourTeam', { team: tm ? teamName(tm.key) : '' }), tm?.color);
      if (before !== bw.lastBig) sfx('click');
    }
    if (!bw.started && player.y < BW_ROOM.y - 4) player.teleport(BW_ROOM.x, BW_ROOM.y + 0.2, BW_ROOM.z);
  }
  if (s?.ph === 'play' && bw.hg) hgFrame(now);
  if (bw.pn) pnFrame(now);
  if (s?.ph === 'play' && bw.endAt && !bw.hg && !bw.pn) {
    const left = Math.max(0, bw.endAt - now);
    bwHud.time(left);
    if (left <= 60_000 && left > 50_000 && !bw.minWarn) { bw.minWarn = true; addChat(null, t('bw.oneMin'), true); toast(t('bw.oneMin')); sfx('click'); }
  }
  if (s?.ph === 'play' && bw.lava) { // clock: peace time left, then the next rise of the lava
    const ms = bw.prepAt > now ? bw.prepAt - now : bw.lvNext > now ? bw.lvNext - now : -1;
    bwHud.time(ms);
  }
  if (s?.ph === 'play' && bw.prepAt && !bw.pn && (!(bw.lava || bw.hg) || bw.prepAt - now < 10_000)) {
    if (now < bw.prepAt) {
      const before = bw.lastBig;
      bwBig(t('bw.prep', { s: Math.max(1, Math.ceil((bw.prepAt - now) / 1000)) }), bw.lava ? t('lv.prepSub') : bw.hg ? t('hg.prepSub') : bw.sky ? t('sw.prepSub') : t('bw.prepSub'), '#7fe0ff');
      if (before !== bw.lastBig && bw.prepAt - now < 3500) sfx('click');
    }
  }
  if (mode === 'dead' && bw.respawnAt) {
    bwBig(t('bw.dead'), t('bw.respawnIn', { s: Math.max(1, Math.ceil((bw.respawnAt - now) / 1000)) }), '#ff5555');
  }
  // falling into the void
  if (s?.ph === 'play' && liveMode() && !bw.spec && !bw.hg && player.y < 8 && hp > 0) { if (cheat.god || cheat.fly) { player.teleport(player.x, 45, player.z); player.flying = true; fallPeak = 45; } else { hp = 0; die(true); } }
  if (bw.spec && !bw.hg && player.y < 12) player.teleport(player.x, 40, player.z);
}
// ------------------------------------------------------------------ 1.0.8 Pumpkin Night (Halloween mode)
const PN_NIGHT = 300_000;
let pnLastT = 0, pnDawnAt = 0;
const pnFmt = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** a torch for survivors, the scythe (diamond hoe) for pumpkins */
function pnKit() {
  if (!bw?.pn || bw.spec) return;
  inv.load({});
  inv.slots[0] = bw.pnRole === 'p' ? { id: I.HOES + 3, count: 1 } : { id: B.TORCH, count: 1 };
  sel = 0; buildHotbar(); updateHand();
}
function pnState(s: BwState) {
  if (!bw) return;
  const p = s.pn!;
  const role = s.me === PN_PUMP && !grS ? 'p' : 's';
  if (role !== bw.pnRole) { bw.pnRole = role; pnKit(); }
  pnHud.setRole(role);
  pnHud.setCandies(p.c);
  bw.pnRel = p.rel > 0 ? performance.now() + p.rel : 0;
  if (grS) {
    if (p.g) {
      pnHud.setParts(p.g.p, p.g.need); grS.need = p.g.need;
      if (p.g.f && !grS.fixed) { grS.fixed = true; grFx.setBeacon(p.g.car); }
      if (!grS.car) grS.car = p.g.car;
    }
    for (const tm of s.teams) for (const pl of tm.pl) if (pl.i !== online?.pid) { remotes.setGranny(pl.i, tm.i === PN_PUMP); if (tm.i === PN_PUMP) grS.granny = pl.i; }
    return;
  }
  for (const tm of s.teams) for (const pl of tm.pl) if (pl.i !== online?.pid) remotes.setPumpkin(pl.i, tm.i === PN_PUMP);
}
function pnUse(k: string) {
  if (!bw?.pn || !online || mode !== 'play' || bw.spec || !bw.s || bw.s.ph !== 'play') return;
  if (grS?.cine || grS?.out) return;
  const a = pnHud.abs().find((x) => x.k === k);
  if (!a) return;
  if ((pnHud.cd[k] ?? 0) > performance.now()) { toast(t('pn.cooldown', { s: Math.ceil(((pnHud.cd[k] ?? 0) - performance.now()) / 1000) })); return; }
  if (pnHud.candies < a.cost) { toast(t('pn.needCandy', { n: a.cost })); sfx('click'); return; }
  if (a.who === 'p' && bw.pnRel > performance.now()) return;
  online.bwSend({ t: 'pna', a: k });
  pnHud.flashBtn(k);
}
function pnAbilityFx(m: any) {
  const mine = m.i === online?.pid, x = Number(m.x), y = Number(m.y), z = Number(m.z);
  if (![x, y, z].every(Number.isFinite)) return;
  switch (m.a) {
    case 'dash': case 'leap':
      sfx('pn_whoosh', x, y, z);
      particles.sparks(x, y + 0.4, z, 1, m.a === 'leap' ? 0.45 : 0.85, m.a === 'leap' ? 0.1 : 1, 16, 3, 0.5, 0.08);
      if (mine && player) {
        const f = m.a === 'leap' ? 11 : 13;
        player.dashVX = -Math.sin(player.yaw) * f; player.dashVZ = -Math.cos(player.yaw) * f; player.dashT = m.a === 'leap' ? 0.42 : 0.33;
        if (m.a === 'leap') { player.vy = 7.5; player.onGround = false; }
        shakeT = Math.max(shakeT, 0.08);
      }
      break;
    case 'inv':
      sfx('pn_whoosh', x, y, z);
      particles.sparks(x, y + 1, z, 0.75, 0.85, 1, 26, 2, 0.8, 0.1);
      if (!mine) remotes.ghost(m.i, Number(m.ms) || 5000, bw?.pnRole === 's');
      else { toast(grS ? t('gr.hidden') : t('pn.invOn')); if (grS) sfx('gr_breath'); $('pn-hud').classList.add('ghost'); setTimeout(() => $('pn-hud').classList.remove('ghost'), Number(m.ms) || 5000); }
      break;
    case 'fl': {
      sfx('pn_flash', x, y, z);
      const yw = Number(m.yw) || 0;
      pnFx.beam(x, y, z, yw);
      if (mine) shakeT = Math.max(shakeT, 0.06);
      break;
    }
    case 'bar': sfx('pn_slam', Number(m.dx) || x, y, Number(m.dz) || z); setTimeout(() => sfx('pn_creak', Number(m.dx) || x, y, Number(m.dz) || z), 250); break;
    case 'howl':
      sfx('pn_howl', x, y, z);
      if (bw?.pnRole === 's' && player && Math.hypot(player.x - x, player.z - z) < 45) { toast(t('pn.howlHeard')); buzz(80); }
      if (mine) toast(t('pn.howlN', { n: Number(m.n) || 0 }));
      break;
  }
}
function pnEvent(m: any): boolean {
  if (!bw) return false;
  if (grS && grEvent(m)) return true;
  const me = online?.pid;
  switch (m.k) {
    case 'start':
      bw.startAt = 0; bw.lastBig = '';
      bw.prepAt = performance.now() + (Number(m.prep) || 0);
      bwHud.say(t('pn.start'), t('pn.startSub'), 6000, '#ff9a2e');
      addChat(null, t('pn.tip'), true); addChat(null, t('pn.tip2'), true);
      sfx('pn_owl');
      return true;
    case 'rise': {
      bw.prepAt = 0; bw.lastBig = '';
      const names: string[] = Array.isArray(m.v) ? m.v.map(String) : [];
      const mine = Array.isArray(m.ids) && m.ids.includes(me);
      sfx('pn_bell'); setTimeout(() => sfx('pn_laugh'), 1200);
      if (!mine) { bwHud.say(t('pn.rise'), t('pn.riseSub'), 4500, '#ff7a1a'); shakeT = Math.max(shakeT, 0.2); }
      addChat(null, t('pn.riseChat', { v: names.join(', ') }), true);
      buzz(200);
      return true;
    }
    case 'turn': {
      const first = !!m.first;
      bw.pnStun = performance.now() + (Number(m.ms) || 2500);
      bw.pnRole = 'p'; pnKit(); pnHud.setRole('p');
      pnHud.booFx(first ? t('pn.youRise') : t('pn.boo'), first ? t('pn.youRiseSub') : t('pn.youTurned'));
      sfx(first ? 'pn_laugh' : 'pn_scream'); if (!first) setTimeout(() => sfx('pn_roar'), 700);
      shakeT = Math.max(shakeT, 0.45); buzz(300);
      return true;
    }
    case 'boo': {
      const x = Number(m.x), y = Number(m.y), z = Number(m.z);
      addChat(null, m.by ? t('pn.caught', { v: String(m.v), by: String(m.by) }) : t('pn.caughtSelf', { v: String(m.v) }), true);
      if (m.i !== me && Number.isFinite(x)) { sfx('pn_scream', x, y, z); particles.sparks(x, y + 1, z, 1, 0.5, 0.1, 30, 3.5, 0.9, 0.12); }
      if (m.bi === me) { toast(t('pn.youCaught', { v: String(m.v) })); setTimeout(() => sfx('pn_laugh'), 300); }
      if (bw.pnRole === 's' && Number(m.n) === 1 && m.i !== me) { bw.lastBig = ''; bwHud.say(t('pn.lastOne'), t('pn.lastOneSub'), 3000, '#ff5555'); }
      return true;
    }
    case 'bell': {
      const n = Number(m.m) || 1, txt = n === 1 ? t('pn.bell1') : t('pn.bell', { m: n });
      sfx('pn_bell'); addChat(null, txt, true); toast(txt);
      return true;
    }
    case 'pa': pnAbilityFx(m); return true;
    case 'reveal': pnFx.reveal(Array.isArray(m.l) ? m.l : [], Number(m.ms) || 5000); return true;
    case 'blind': {
      const ms = Number(m.ms) || 3000;
      bw.pnBlind = performance.now() + ms; pnHud.blindFor(ms); sfx('pn_flash'); toast(t('pn.blind'));
      return true;
    }
    case 'cand': pnFx.setCandies(Array.isArray(m.l) ? m.l : []); return true;
    case 'c+': pnFx.addCandies(Array.isArray(m.l) ? m.l : []); return true;
    case 'c-': pnFx.removeCandy(Number(m.id)); if (m.i === me) sfx('pn_candy'); return true;
    case 'me': pnHud.setCandies(Number(m.c) || 0, m.cd && typeof m.cd === 'object' ? m.cd : undefined); return true;
    case 'pfail': toast(t('pn.noDoor')); sfx('click'); return true;
    case 'pnr': {
      if (m.c > 0) {
        if (shopState) setBalance(shopState.bal, m.cbal | 0);
        const msg = t('pn.reward', { n: m.c }) + (m.cap ? ' · ' + t('pn.cap') : '');
        toast(msg); addChat(null, msg, true);
      } else if (m.cap) addChat(null, t('pn.cap'), true);
      return true;
    }
    case 'win': {
      const survWin = m.wt !== PN_PUMP;
      const iWon = survWin === (bw.pnRole === 's');
      bw.lastBig = ''; bw.endAt = 0;
      const n = Array.isArray(m.names) ? m.names.length : 0;
      if (survWin) { bw.pnDawn = true; pnDawnAt = performance.now(); pnHud.dawnFx(); sfx('pn_bell'); setTimeout(() => sfx('pn_owl'), 2500); }
      else { sfx('pn_laugh'); setTimeout(() => sfx('pn_howl'), 1500); }
      bwHud.label(survWin ? t('pn.dawnClock') : t('pn.nightClock'));
      bwHud.say(survWin ? t('pn.dawn') : t('pn.pumpWin'), survWin ? t('pn.dawnSub', { n }) : t('pn.pumpWinSub'), 0, survWin ? '#ffe7a0' : '#ff7a1a');
      addChat(null, iWon ? t('bw.win') : t('bw.lose'), true);
      addChat(null, t('bw.backSoon'), true);
      if (iWon) victoryFx();
      return true;
    }
  }
  return false;
}
/** night time: 22:00 before midnight -> 00:00 when the pumpkins rise -> almost 6:00 at the end; the sun comes up when the survivors win */
function pnDayT(): number {
  if (!bw) return 0.75;
  const now = performance.now();
  if (bw.pnDawn) return (0.985 + Math.min(0.06, (now - pnDawnAt) / 90_000)) % 1;
  if (bw.pnRel > now) return 0.75 - Math.min(1, (bw.pnRel - now) / 15_000) * 0.04;
  if (!bw.endAt) return 0.71;
  return 0.75 + 0.235 * Math.max(0, Math.min(1, 1 - (bw.endAt - now) / (grS ? GR_NIGHT : PN_NIGHT)));
}
function pnFrame(now: number) {
  if (!bw || !player || !bw.s) return;
  const s = bw.s, dt = pnLastT ? Math.min(0.1, (now - pnLastT) / 1000) : 0;
  pnLastT = now;
  pnHud.frame();
  pnFx.update(dt, (id) => remotes.pos(id));
  if (s.ph === 'play' && !bw.pnDawn && s.win < 0) {
    if (bw.pnRel > now) bwHud.label(t(grS ? 'gr.wake' : 'pn.midnight', { c: pnFmt(bw.pnRel - now) }));
    else if (bw.endAt) bwHud.label(t(grS ? 'gr.toDawn' : 'pn.toDawn', { c: pnFmt(bw.endAt - now) }), bw.endAt - now < 60_000);
  }
  const stun = bw.pnStun > now || (!!grS?.cine && !bw.spec), blind = bw.pnBlind > now;
  player.speedMul = (stun ? 0 : blind ? 0.35 : bw.pnRole === 'p' ? 1.07 : 1) * (cheat.speed || 1);
  if (stun) { player.vx = 0; player.vz = 0; player.dashT = 0; }
  food = 20; sat = 5; // nobody gets hungry tonight
  // walk over a candy to pick it up (the server checks the distance)
  if (mode === 'play' && !bw.spec && s.ph === 'play' && now > bw.pnAskT && !grS?.out) {
    const id = grS ? grFx.nearPart(player.x, player.y, player.z) : pnFx.nearCandy(player.x, player.y, player.z);
    if (id) { bw.pnAskT = now + 300; online?.bwSend({ t: 'pnc', id }); }
  }
  // heartbeat when a pumpkin is close
  let k = 0;
  if (bw.pnRole === 's' && s.ph === 'play' && bw.pnRel <= now && s.win < 0) {
    let d = 99;
    for (const tm of s.teams) if (tm.i === PN_PUMP) for (const p of tm.pl) { const r = remotes.pos(p.i); if (r) d = Math.min(d, Math.hypot(r.x - player.x, r.z - player.z)); }
    const R = grS ? 18 : 14;
    k = d < R && !bw.spec ? 1 - d / R : 0;
    if (k > 0 && now > bw.pnHeartT) { bw.pnHeartT = now + 1150 - k * 700; sfx('pn_heart'); }
  }
  pnHud.fear(k);
  if (grS) { grFrame(now, dt); return; }
  // night sounds around: owls, creaking, a distant groan
  if (now > bw.pnOwlT) {
    const first = !bw.pnOwlT;
    bw.pnOwlT = now + 12_000 + Math.random() * 15_000;
    if (!first) { const a = Math.random() * 6.28, r = Math.random(); sfx(r < 0.6 ? 'pn_owl' : r < 0.85 ? 'pn_creak' : 'pn_groan', player.x + Math.cos(a) * 12, player.y + 3, player.z + Math.sin(a) * 12); }
  }
}
// ------------------------------------------------------------------ 1.0.9 Granny's Dark Forest
const grAng = (dx: number, dz: number) => Math.atan2(-dx, -dz);
function grGrannyPos() { return grS?.granny ? remotes.pos(grS.granny) : null; }
function grEvent(m: any): boolean {
  if (!bw || !grS || !player) return false;
  const me = online?.pid, now = performance.now(), g = grS;
  switch (m.k) {
    case 'start': {
      bw.startAt = 0; bw.lastBig = '';
      const prep = Number(m.prep) || 0;
      bw.prepAt = now + prep;
      if (m.car) g.car = m.car;
      if (m.hut) g.hut = m.hut;
      if (Array.isArray(m.hides)) g.hides = m.hides.filter((h: unknown) => Array.isArray(h) && h.length === 2).map((h: number[]) => [Number(h[0]), Number(h[1])] as [number, number]);
      if (Number(m.need) > 0) g.need = Number(m.need);
      pnHud.setParts(0, g.need);
      addChat(null, t('gr.tip'), true); addChat(null, t('gr.tip2'), true);
      if (prep > 6000 && g.hut) { g.cine = { t0: now, laugh: false, flash: false }; grUi.cine(true); sfx('gr_crow'); }
      else bwHud.say(t('gr.start'), t('gr.startSub'), 5000, '#d8e8c0');
      return true;
    }
    case 'rise': {
      bw.prepAt = 0; bw.lastBig = '';
      if (g.cine) grCineEnd();
      sfx('gr_bell'); setTimeout(() => sfx('gr_cackle'), 700);
      grUi.big(t('gr.run'));
      shakeT = Math.max(shakeT, 0.25); buzz(200);
      addChat(null, t('gr.riseChat'), true);
      return true;
    }
    case 'cand': grFx.setParts(Array.isArray(m.l) ? m.l : []); return true;
    case 'c+': return true;
    case 'c-': {
      grFx.removePart(Number(m.id));
      const n = Number(m.n) || 0, need = Number(m.need) || g.need;
      if (m.n !== undefined) pnHud.setParts(n, need);
      if (m.i === me) { sfx('gr_part'); toast(t('gr.partMe', { n, need })); buzz(60); }
      else if (m.v) toast(t('gr.part', { v: String(m.v), n, need }));
      if (m.v) addChat(null, t('gr.part', { v: String(m.v), n, need }), true);
      return true;
    }
    case 'fixed':
      g.fixed = true; if (m.car) g.car = m.car;
      grFx.setBeacon(g.car);
      sfx('gr_engine');
      bw.lastBig = ''; bwHud.say(t('gr.fixed'), t('gr.fixedSub'), 5000, '#7dff9a');
      addChat(null, t('gr.fixedChat'), true);
      return true;
    case 'grab': {
      const x = Number(m.x), y = Number(m.y), z = Number(m.z);
      addChat(null, t('gr.caughtChat', { v: String(m.v), n: Number(m.n) || 0 }), true);
      if (m.i !== me) {
        if (Number.isFinite(x)) { sfx('gr_screech', x, y, z); particles.sparks(x, y + 1, z, 0.6, 0.05, 0.05, 26, 3, 0.9, 0.12); }
        return true;
      }
      g.out = true;
      bw.pnStun = now + 6000;
      const gp = grGrannyPos();
      if (gp) { player.yaw = grAng(gp.x - player.x, gp.z - player.z); player.pitch = 0.05; }
      const scare = scareSetting() !== false;
      if (scare) { grUi.scare(); sfx('gr_scare'); shakeT = Math.max(shakeT, 1.4); buzz(600); }
      else { sfx('gr_cackle'); shakeT = Math.max(shakeT, 0.3); }
      setTimeout(() => { grUi.card(t('gr.caught'), t('gr.caughtSub'), 'caught'); sfx('gr_bell'); }, scare ? 1450 : 300);
      setTimeout(() => { if (bw && grS === g && !bw.spec) bwSpectate(); }, scare ? 4600 : 3200);
      return true;
    }
    case 'esc': {
      addChat(null, t('gr.escChat', { v: String(m.v) }), true);
      if (m.i !== me) { if (g.car) sfx('gr_engine', g.car.x, GR_Y + 1, g.car.z); return true; }
      g.out = true;
      sfx('gr_engine'); victoryFx();
      grUi.card(t('gr.esc'), t('gr.escSub'), 'esc');
      setTimeout(() => { if (bw && grS === g && !bw.spec) bwSpectate(); }, 3200);
      return true;
    }
    case 'pfail':
      if (m.a === 'inv') { toast(t('gr.noHide')); sfx('click'); return true; }
      return false;
    case 'pa':
      if (m.a === 'howl') {
        const x = Number(m.x), z = Number(m.z);
        sfx('gr_cackle', x, GR_Y + 2, z);
        if (Math.hypot(player.x - x, player.z - z) < 40 && !bw.spec) { toast(t('gr.hear')); buzz(80); }
        return true;
      }
      return false;
    case 'mur':
      if (m.v > 0) { setBalance(m.bal | 0, m.c > 0 ? m.cbal | 0 : undefined); const msg = t('gr.mur', { n: m.v, b: m.bal | 0 }); toast(msg); addChat(null, msg, true); }
      else addChat(null, t('shop.murMax'), true);
      return true;
    case 'bell': {
      const n = Number(m.m) || 1, txt = n === 1 ? t('gr.bell1') : t('gr.bell', { m: n });
      sfx('gr_bell'); addChat(null, txt, true); toast(txt);
      return true;
    }
    case 'win': {
      const esc = bw.s?.pn?.g?.e ?? [];
      const survWin = m.wt !== PN_PUMP, iWon = !!me && esc.includes(me);
      bw.lastBig = ''; bw.endAt = 0;
      if (survWin) { bw.pnDawn = true; pnDawnAt = now; pnHud.dawnFx(); sfx('gr_bell'); }
      else { sfx('gr_cackle'); setTimeout(() => sfx('gr_bell'), 1400); }
      bwHud.label(survWin ? t('pn.dawnClock') : t('pn.nightClock'));
      bwHud.say(survWin ? t('gr.win') : t('gr.lose'), survWin ? t('gr.winSub', { n: esc.length }) : t('gr.loseSub'), 0, survWin ? '#a8ffb8' : '#ff4a3a');
      addChat(null, iWon ? t('bw.win') : t('bw.lose'), true);
      addChat(null, t('bw.backSoon'), true);
      if (iWon) victoryFx();
      return true;
    }
  }
  return false;
}
/** the intro cut-scene (camera shots, subtitles); returns false when it is not running */
function grCineCam(now: number): boolean {
  const g = grS;
  if (!g?.cine || !g.hut) return false;
  const T = (now - g.cine.t0) / 1000, Y = GR_Y, d = g.hut.door;
  const gp = grGrannyPos() ?? { x: d.x, y: Y + 1, z: d.z };
  const head = { x: gp.x, y: gp.y + 1.78, z: gp.z };
  const ease = (v: number) => { const c = Math.max(0, Math.min(1, v)); return c * c * (3 - 2 * c); };
  type V = { x: number; y: number; z: number };
  const v = (x: number, y: number, z: number): V => ({ x, y, z });
  const shots: { t: number; d: number; sub: string; a: V; b: V; la: V; lb?: V }[] = [
    { t: 0, d: 4, sub: 'gr.c1', a: v(2, Y + 15, 12), b: v(1, Y + 6, 5), la: v(0, Y + 1, 0) },
    { t: 4, d: 4, sub: 'gr.c2', a: v(-12, Y + 4.5, -21), b: v(-20, Y + 3.6, -25.5), la: v(-27, Y + 3, -31), lb: v(g.hut.x, Y + 3, g.hut.z) },
    { t: 8, d: 3.5, sub: 'gr.c3', a: v(d.x + 3.2, Y + 2.9, d.z + 8.5), b: v(d.x + 1.2, Y + 2.7, d.z + 4.6), la: head },
    { t: 11.5, d: 2.6, sub: 'gr.c4', a: v(gp.x + 0.7, head.y + 0.1, gp.z + 3.2), b: v(gp.x + 0.05, head.y, gp.z + 1.15), la: head },
  ];
  if (T >= 14.1) { grCineEnd(); return false; }
  const sh = [...shots].reverse().find((x) => T >= x.t) ?? shots[0];
  const k = ease((T - sh.t) / sh.d), kk = sh.t === 11.5 ? Math.min(1, ((T - sh.t) / sh.d) ** 3 * 1.4) : k;
  camera.position.set(sh.a.x + (sh.b.x - sh.a.x) * kk, sh.a.y + (sh.b.y - sh.a.y) * kk, sh.a.z + (sh.b.z - sh.a.z) * kk);
  const lb = sh.lb ?? sh.la;
  const lx = sh.la.x + (lb.x - sh.la.x) * k, ly = sh.la.y + (lb.y - sh.la.y) * k, lz = sh.la.z + (lb.z - sh.la.z) * k;
  if (sh.t === 11.5 && T > 12.6) { camera.position.x += (Math.random() - 0.5) * 0.06; camera.position.y += (Math.random() - 0.5) * 0.06; }
  camera.lookAt(lx, ly, lz);
  grUi.sub(T > 13.3 ? t('gr.c5') : t(sh.sub));
  if (T > 11.6 && !g.cine.laugh) { g.cine.laugh = true; sfx('gr_cackle'); }
  if (T > 13.3 && !g.cine.flash) { g.cine.flash = true; sfx('gr_screech'); shakeT = Math.max(shakeT, 0.3); }
  return true;
}
function grCineEnd() {
  if (!grS?.cine) return;
  grS.cine = null; grUi.cine(false);
  if (bw) { bw.lastBig = ''; bwHud.say(t('gr.start'), t('gr.startSub'), 4500, '#d8e8c0'); }
}
function grFrame(now: number, dt: number) {
  const g = grS;
  if (!g || !bw || !player || !bw.s) return;
  const s = bw.s, play = s.ph === 'play' && s.win < 0, rel = bw.pnRel <= now;
  const pl = player;
  pnHud.canHide = g.hides.some(([x, z]) => Math.hypot(x + 0.5 - pl.x, z + 0.5 - pl.z) < 2.3);
  if (grFx.update(dt, camera)) { sfx('gr_breath'); shakeT = Math.max(shakeT, 0.12); if (Math.random() < 0.5) toast(t('gr.whisper')); }
  if (!play || g.cine) return;
  const gp = grGrannyPos(), d = gp ? Math.hypot(gp.x - player.x, gp.z - player.z) : 99;
  // Granny's bell rings as she walks
  if (gp && rel && d < 32 && now > g.bellT) { g.bellT = now + 1500 + Math.random() * 700; sfx('gr_bell', gp.x, gp.y + 1.5, gp.z); }
  if (bw.spec || g.out) return;
  // the forest at night: crows, snapping twigs behind you, breathing
  if (now > g.ambT) {
    g.ambT = now + 8000 + Math.random() * 14_000;
    const r = Math.random(), a = Math.random() * 6.28;
    if (r < 0.4) sfx('gr_crow', player.x + Math.cos(a) * 16, player.y + 6, player.z + Math.sin(a) * 16);
    else if (r < 0.8) { const b = player.yaw + (Math.random() - 0.5) * 1.2; sfx('gr_twig', player.x + Math.sin(b) * 5, player.y, player.z + Math.cos(b) * 5); }
    else if (d > 20) { sfx('gr_breath'); }
  }
  // a dark figure between the trees that is gone when you look at it
  if (rel && now > g.silT && d > 26 && !grFx.silOn) {
    g.silT = now + 45_000 + Math.random() * 60_000;
    for (let i = 0; i < 12; i++) {
      const b = player.yaw + Math.PI + (0.45 + Math.random() * 0.45) * (Math.random() < 0.5 ? -1 : 1), r = 11 + Math.random() * 5; // at the edge of the view
      const x = player.x - Math.sin(b + Math.PI) * r, z = player.z - Math.cos(b + Math.PI) * r;
      if (world!.getBlock(Math.floor(x), GR_Y + 1, Math.floor(z)) === 0 && world!.getBlock(Math.floor(x), GR_Y + 2, Math.floor(z)) === 0) { grFx.silhouette(Math.floor(x) + 0.5, Math.floor(z) + 0.5); break; }
    }
  }
  // the doll on the stump giggles when you come close
  const dp = grFx.dollPos();
  if (now > g.dollT && Math.hypot(dp.x - player.x, dp.z - player.z) < 6) { g.dollT = now + 70_000; sfx('gr_cackle', dp.x, dp.y, dp.z); }
}
/** Hunger Games border (half size) at a match time, same table as the server */
function hgBorderAt(ms: number): number {
  const hg = bw?.s?.hg;
  if (!hg) return 1e9;
  const h = ms / hg.hour, b = hg.b;
  for (let i = 1; i < b.length; i++) if (h <= b[i][0]) return b[i - 1][1] + (b[i][1] - b[i - 1][1]) * Math.max(0, (h - b[i - 1][0]) / (b[i][0] - b[i - 1][0]));
  return b[b.length - 1][1];
}
let hgWall: THREE.Group | null = null, hgWallB = -1;
/** red translucent walls where the border is */
function hgWallAt(b: number) {
  if (!hgWall) {
    hgWall = new THREE.Group();
    const cv = document.createElement('canvas'); cv.width = 32; cv.height = 32;
    const g = cv.getContext('2d')!;
    g.fillStyle = 'rgba(255,60,60,0.35)'; g.fillRect(0, 0, 32, 32);
    g.fillStyle = 'rgba(255,140,140,0.75)'; for (let i = -32; i < 32; i += 8) { g.beginPath(); g.moveTo(i, 32); g.lineTo(i + 4, 32); g.lineTo(i + 36, 0); g.lineTo(i + 32, 0); g.fill(); }
    const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.NearestFilter;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false, opacity: 0 });
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); m.renderOrder = 5; hgWall.add(m); }
    scene.add(hgWall);
  }
  // only seen when you come close to it (no red sky over the whole map)
  const near = player ? b - Math.max(Math.abs(player.x - 0.5), Math.abs(player.z - 0.5)) : 99;
  const op = Math.max(0, Math.min(0.75, 1 - near / 36));
  hgWall.visible = op > 0.01;
  ((hgWall.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = op;
  if (Math.abs(b - hgWallB) < 0.02) return;
  hgWallB = b;
  const H = 96;
  hgWall.children.forEach((c, i) => {
    const m = c as THREE.Mesh;
    m.scale.set(b * 2, H, 1);
    m.rotation.y = i < 2 ? 0 : Math.PI / 2;
    m.position.set(i === 2 ? b + 0.5 : i === 3 ? -b + 0.5 : 0.5, H / 2, i === 0 ? b + 0.5 : i === 1 ? -b + 0.5 : 0.5);
    const tx = (m.material as THREE.MeshBasicMaterial).map!; tx.repeat.set(b / 4, H / 8);
  });
}
/** Hunger Games: the frozen start, the clock (game hours), the border */
function hgFrame(now: number) {
  if (!bw?.s?.hg || !player) return;
  if (bw.fzAt > now) { // on the pedestal until the gong
    const sp = bw.s.spawn;
    if (!bw.spec && Math.hypot(player.x - sp.x, player.z - sp.z) > 0.35) { player.teleport(sp.x, player.y, sp.z); player.vx = player.vz = 0; }
    const before = bw.lastBig;
    bwBig(t('hg.wait', { s: Math.max(1, Math.ceil((bw.fzAt - now) / 1000)) }), t('hg.waitSub'), '#ffc94d');
    if (before !== bw.lastBig) sfx('click');
  } else if (bw.fzAt && !bw.gong) {
    bw.gong = true; bw.lastBig = '';
    bwHud.say(t('hg.go'), t('hg.goSub'), 3500, '#ffc94d');
    sfx('explode'); buzz(200);
  }
  const el = bw.hgT0 ? now - bw.hgT0 : 0, hour = bw.s.hg.hour;
  const gm = (el / hour) * 60, hh = Math.floor(6 + gm / 60) % 24, mm = Math.floor(gm % 60);
  const c = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  bwHud.label(t(hh >= 6 && hh < 19 ? 'hg.clock' : 'hg.night', { c }), el > hour * 23);
  const b = hgBorderAt(el);
  hgWallAt(b);
  if (!bw.spec && mode === 'play' && Math.max(Math.abs(player.x - 0.5), Math.abs(player.z - 0.5)) > b + 0.5) {
    if (now > bw.hurtT) {
      bw.hurtT = now + 1000;
      hurt(Math.max(Math.abs(player.x), Math.abs(player.z)) > b + 6 ? 2 : 1, { armor: false });
      toast(t('hg.outside'));
    }
  }
}
function bwPlayerTarget(blockDist: number) {
  if (!bw?.s || bw.s.ph !== 'play' || bw.spec) return null;
  const r = remotes.raycast(tmpPos, tmpDir, 3.6);
  if (!r || r.dist > blockDist) return null;
  if (bwTeam(bw.s.me)?.pl.some((p) => p.i === r.id)) return null; // no friendly fire
  return r;
}
function attackPlayer(id: string) {
  if (bwPrep()) { if (performance.now() - (bw?.warnT ?? 0) > 1500) { bw!.warnT = performance.now(); toast(t('bw.noPvp')); } return; }
  const ti = toolInfo(heldId());
  if (isPowerTool(heldId())) {
    const r = remotes.targets().find((o) => o.id === id);
    if (r) { particles.sparks(r.x, r.y + 1.1, r.z, 0.8, 0.3, 1, 26, 4.5, 0.55, 0.09); particles.sparks(r.x, r.y + 1.1, r.z, 1, 1, 1, 8, 3, 0.35, 0.06); }
    shakeT = Math.max(shakeT, 0.15);
  }
  online?.bwSend({ t: 'hit', to: id, d: ti ? ti.damage : 1, kb: ti && ti.tier >= 5 && ti.kind === 'sword' ? 1.8 : 1 });
  swing = 1; exh += 0.3;
  sfx('hit');
  remotes.flash(id);
  if (ti) wearTool(ti.kind === 'sword' ? 1 : 2);
}
/** an explosion may take a bed: not our own and not during the preparation */
function bwBedBlastable(x: number, z: number): boolean {
  if (!bw?.s || bwPrep()) return false;
  const sp = bw.s.spawn;
  return Math.hypot(x + 0.5 - sp.x, z + 0.5 - sp.z) >= 9;
}
const bwPrep = () => !!bw && bw.prepAt > performance.now();
/** victory: fireworks around the player + confetti over the screen */
function victoryFx() {
  const cols = [[1, 0.3, 0.3], [0.3, 0.6, 1], [0.4, 1, 0.4], [1, 0.9, 0.3], [1, 0.4, 1], [0.4, 1, 1]];
  for (let i = 0; i < 14; i++) setTimeout(() => {
    if (!player) return;
    const c = cols[(Math.random() * cols.length) | 0];
    const a = Math.random() * 6.283, r = 4 + Math.random() * 7;
    const x = player.x + Math.cos(a) * r, y = player.y + 7 + Math.random() * 6, z = player.z + Math.sin(a) * r;
    particles.sparks(x, y, z, c[0], c[1], c[2], 34, 7, 1.2, 0.18);
    sfx('explode', x, y, z);
  }, i * 380);
  const box = document.createElement('div');
  box.className = 'confetti';
  for (let i = 0; i < 90; i++) {
    const p = document.createElement('i');
    p.style.left = Math.random() * 100 + '%';
    p.style.background = ['#ff5555', '#5577ff', '#55ee55', '#ffee55', '#ff77ff', '#55ffff'][i % 6];
    p.style.animationDelay = (Math.random() * 1.6).toFixed(2) + 's';
    p.style.animationDuration = (2.4 + Math.random() * 2).toFixed(2) + 's';
    box.append(p);
  }
  document.body.append(box);
  setTimeout(() => box.remove(), 7000);
  buzz(300);
}
/** power tools: purple sparks around the held item, bursts on hits */
let powerT = 0;
function powerFx(dt: number) {
  if (!player || mode !== 'play' || !isPowerTool(heldId())) return;
  powerT += dt;
  if (powerT < 0.07) return;
  powerT = 0;
  camera.getWorldDirection(tmpDir);
  const rx = -tmpDir.z, rz = tmpDir.x, l = Math.hypot(rx, rz) || 1;
  const x = camera.position.x + tmpDir.x * 0.7 + (rx / l) * 0.38, y = camera.position.y + tmpDir.y * 0.7 - 0.3, z = camera.position.z + tmpDir.z * 0.7 + (rz / l) * 0.38;
  particles.sparks(x, y, z, 0.75, 0.3, 1, 1, 0.5, 0.45, 0.035);
}
/** 1.0.9: BedWars and SkyWars - no crafting table (can't be crafted, placed or used) */
function noCraftMode(): boolean { return !!bw && !bw.pn && !bw.lava && !bw.hg; }
/** 1.0.9: map blocks of value can't be mined in the modes (diamond / gold / iron / coal blocks) */
const BW_VALUABLE = new Set<number>([B.IRON_BLOCK, B.GOLD_BLOCK, B.DIAMOND_BLOCK, B.COAL_BLOCK]);
function bwWarn(k: string): false { if (bw && performance.now() - bw.warnT > 1500) { bw.warnT = performance.now(); toast(t(k)); } return false; }
function bwCanBreak(x: number, y: number, z: number, id: number): boolean {
  if (!bw) return true;
  const warn = bwWarn;
  if (bw.pn) return warn('pn.noBuild');
  if (BW_VALUABLE.has(id)) return warn('bw.valBlock');
  if (isBed(id)) {
    if (bwPrep()) return warn('bw.noPvp');
    const sp = bw.s?.spawn;
    if (sp && Math.hypot(x + 0.5 - sp.x, z + 0.5 - sp.z) < 9) return warn('bw.ownBed');
    return true;
  }
  if (bw.prot.has(`${x},${y},${z}`)) return warn('bw.mapBlock');
  const lv = bw.s?.lava;
  if (lv && (Math.max(Math.abs(x), Math.abs(z)) > lv.a || y < lv.y0)) return warn('bw.mapBlock');
  const sk = bw.s?.sky;
  if (sk && Math.max(Math.abs(x), Math.abs(z)) > sk.a) return warn('bw.mapBlock');
  const hg = bw.s?.hg;
  if (hg && (Math.max(Math.abs(x), Math.abs(z)) > hg.a || bw.fzAt > performance.now())) return warn('bw.mapBlock');
  return true;
}
function openBwShop(fromShelf: boolean) {
  if (!bw || bw.ffa || bw.spec || !bw.s || bw.s.ph !== 'play' || mode !== 'play' || !player) return;
  const sp = bw.s.spawn;
  if (!fromShelf && Math.hypot(player.x - sp.x, player.z - sp.z) > 12) { toast(t('bw.tooFar')); return; }
  const tm = bwTeam(bw.s.me);
  mode = 'inv';
  keys.clear(); player?.cancelJump();
  mouse.left = mouse.right = false;
  if (document.pointerLockElement) document.exitPointerLock();
  bw.shop = openShop({
    inv, wool: tm?.wool ?? 0,
    onChange: () => { buildHotbar(); updateHand(); },
    onClose: () => { if (mode === 'inv') { mode = 'play'; lockPointer(); } },
    toast, sound: (k) => sfx(k),
  });
}

// ---- game modes screen + matchmaking
/** which game mode the modes screen is joining / showing a status for */
type ModeKind = 'bedwars' | 'lava' | 'skywars' | 'hunger' | 'night' | 'granny' | 'shooter';
let modeKind: ModeKind = 'bedwars';
const MODE_STATUS: Record<ModeKind, string> = { bedwars: 'bw-status', lava: 'lv-status', skywars: 'sw-status', hunger: 'hg-status', night: 'pn-status', granny: 'gr-status', shooter: 'sh-status' };
function setBwStatus(text: string, cls = '') {
  for (const id of Object.values(MODE_STATUS)) $(id).textContent = '\u00a0';
  const el = $(MODE_STATUS[modeKind]);
  el.textContent = text || '\u00a0';
  el.className = 'dim ' + cls;
}
function openModes() {
  syncNickLines();
  setBwStatus('');
  const ic = $('lv-ic');
  if (!ic.firstChild) { const im = document.createElement('img'); im.src = iconURL(B.LAVA); im.alt = ''; ic.append(im); }
  show('modes');
}
let bwJoin: JoinHooks | null = null;
/** matchmaking was started from the main menu's Play button (cancel / errors go back there) */
let bwFromTitle = false;
function renderQueue(m: any) {
  $('bwq-title').textContent = t('bw.searching');
  $('bwq-count').textContent = t('bw.count', { n: Number(m.n) || 1, max: Number(m.max) || 8 });
  const names = $('bwq-names');
  names.replaceChildren();
  for (const n of Array.isArray(m.names) ? m.names : []) { const d = document.createElement('span'); d.textContent = String(n); names.append(d); }
  $('bwq-cd').textContent = m.cd !== null && m.cd !== undefined ? t('bw.startIn', { s: m.cd })
    : typeof m.bt === 'number' ? t('bw.botsIn', { s: m.bt }) : t('bw.need', { min: Number(m.min) || 2 });
  if (m.cd !== null && m.cd !== undefined && m.cd <= 3) sfx('click');
}
async function startBedWars(kind: ModeKind = 'bedwars') {
  if (joining) return;
  modeKind = kind;
  bwFromTitle = !$('title').classList.contains('hidden');
  if (!getAccount()) { openAuth(t('auth.need')); return; }
  if (kind === 'granny' && scareSetting() === null) { // first time: warn about the screamers
    const v = await grUi.warn();
    if (!v) return;
    setScare(v === 'on'); syncOptions();
  }
  const nick = accountNick();
  if (nick.length < 2 || nick.length > 16) { setBwStatus(t('net.err.nick'), 'err'); return; }
  joining = true;
  $('bwq-title').textContent = t('bw.connecting');
  $('bwq-count').textContent = ''; $('bwq-names').replaceChildren(); $('bwq-cd').textContent = '';
  show('bwq');
  const hooks: JoinHooks = { onQueue: (m) => { if (bwJoin === hooks) renderQueue(m); } };
  bwJoin = hooks;
  try {
    const sess = await OnlineSession.join(kind, 1, nick, hooks);
    if (bwJoin !== hooks || mode !== 'title') { sess.dispose(); return; }
    $('bwq-title').textContent = t('bw.found');
    $('bwq-cd').textContent = t('bw.loading');
    sfx('trade');
    const edits = await sess.loadEdits();
    startGame('', false, { sess, edits });
  } catch (e) {
    if (bwJoin !== hooks) return;
    const code = e instanceof JoinFail ? e.code : 'network';
    if (bwFromTitle) { show('title'); if (code !== 'cancel') toast(t('net.err.' + code)); }
    else { openModes(); if (code !== 'cancel') setBwStatus(t('net.err.' + code), 'err'); }
  } finally {
    if (bwJoin === hooks) bwJoin = null;
    joining = false;
  }
}
$('btn-bw-play').onclick = () => void startBedWars('bedwars');
$('btn-lv-play').onclick = () => void startBedWars('lava');
$('btn-sw-play').onclick = () => void startBedWars('skywars');
$('btn-hg-play').onclick = () => void startBedWars('hunger');
$('btn-pn-play').onclick = () => void startBedWars('night');
$('btn-gr-play').onclick = () => void startBedWars('granny');
$('btn-sh-play').onclick = () => void startBedWars('shooter');
$('btn-bwq-cancel').onclick = () => { const h = bwJoin; bwJoin = null; h?.cancel?.(); joining = false; if (bwFromTitle) show('title'); else openModes(); };

function attachOnline(sess: OnlineSession, edits: Edits) {
  const w = world!;
  w.loadEditsObj(edits);
  w.onEdit = (x, y, z, id) => sess.queueEdit(x, y, z, id);
  sess.onBlock = (x, y, z, id) => onRemoteBlock(x, y, z, id);
  for (const [x, y, z, id] of sess.pre) w.applyRemote(x, y, z, id);
  sess.pre = [];
  sess.onState = (s) => remotes.update(s);
  sess.onLeftPlayer = (id) => remotes.remove(id);
  sess.onJoin = (nick) => { addChat(null, t('net.joined', { nick }), true); updateBadge(); if (!bw) cosOf(nick, (c) => { const j = c.join === 'join_dev' ? '' : c.join; if (online === sess && j) showJoinBanner(nick, j); }, true); }; // 1.1.2: bought join banner
  if (!bw) cosOf(sess.nick, (c) => { const j = c.join === 'join_dev' ? '' : c.join; if (online === sess && j) showJoinBanner(sess.nick, j); }, true);
  sess.onLeave = (nick) => { addChat(null, t('net.left', { nick }), true); updateBadge(); };
  sess.onCount = () => updateBadge();
  sess.onChat = (nick, msg, sys) => addChat(sys ? null : nick, msg, sys);
  sess.onPack = (m) => { if (online === sess) essMsg(m); };
  sess.onKick = (reason) => {
    if (online !== sess) return;
    if (bw) {
      toTitle();
      if (reason === 'afk') return;
      openModes();
      setBwStatus(reason === 'bwend' ? t('bw.ended') : t('net.kick.' + reason), reason === 'bwend' ? '' : 'err');
      return;
    }
    toTitle();
    if (reason === 'afk') return; // quiet return to the title: no Online / servers screen and no message
    openMulti();
    setMultiStatus(t('net.kick.' + reason), 'err');
  };
  // ---- shared world: mobs, dropped items, containers, arrows, TNT, sleeping
  sess.onHost = () => { if (online === sess && !sess.isHost) applyHostRole(sess, null); };
  sess.onHostData = (ms) => { if (online === sess && sess.isHost) applyHostRole(sess, ms, true); };
  sess.onX = (k, from, m) => onNetMsg(k, from, m);
  // 1.0.9: voice chat
  voiceAttach(sess, remotes, () => (player ? { x: player.x, y: player.y + 1.6, z: player.z, yaw: player.yaw } : null), toast, () => !!bw && !bw.ffa && !bw.pn && !bw.lava && !bw.hg);
  drops.net = {
    pid: sess.pid, now: () => sess.serverNow,
    add: (d) => sess.dropAdd(d), take: (n) => sess.dropTake(n), room: (id) => inv.room(id),
  };
  sess.onDropAdd = (d) => drops.spawnRemote(d);
  sess.onDropDel = (n) => drops.removeNet(n);
  sess.onDropGrant = (n, ok) => drops.grant(n, ok);
  for (const d of sess.preDrops) drops.spawnRemote(d, true);
  sess.preDrops = [];
  sess.onTile = (k, d) => { applyTile(k, d); if (k === termKey && termOpen() && d?.type === 'term') termUpdate(d); };
  sess.onTerm = onTermMsg;
  for (const k of Object.keys(sess.preTiles)) applyTile(k, sess.preTiles[k]);
  sess.preTiles = {};
  const r2 = (v: number) => Math.round(v * 100) / 100;
  arrows.onShoot = (x, y, z, vx, vy, vz, fp, dmg) => sess.sendX('arr', { x: r2(x), y: r2(y), z: r2(z), vx: r2(vx), vy: r2(vy), vz: r2(vz), fp: fp ? 1 : 0, d: r2(dmg) });
  tnt.onIgnite = (x, y, z, f) => sess.sendX('tnt', { x, y, z, f: r2(f) });
  sess.onT0 = (morning) => {
    if (!morning) return;
    toast(t('toast.morning'));
    if (sleepT > 0) hp = Math.max(hp, Math.min(MAX_HP, hp + 6));
    if (!mobs.replica) mobs.igniteHostile();
  };
  sess.onBedWait = (n, need) => toast(t('net.bedWait', { n, need }));
  applyHostRole(sess, sess.hostMs ?? null, true);
  if (bw) {
    sess.onBw = (m) => onBw(m);
    for (const m of sess.preBw) onBw(m);
    sess.preBw = [];
  }
  chatEl.replaceChildren();
  addChat(null, t('net.hello', { name: sess.info.name, hint: t('net.chatHint') }), true);
  updateBadge();
}

// ---- host role: the oldest player simulates the mobs, everybody else shows them
function applyHostRole(sess: OnlineSession, ms: string | null, initial = false) {
  if (!sess.isHost) {
    if (!mobs.replica || !initial) { mobs.replica = true; mobs.clear(); }
    return;
  }
  if (mobs.replica || initial) {
    mobs.clear();
    mobs.replica = false;
    try { mobs.load(ms ? JSON.parse(ms) : undefined); } catch { mobs.load(undefined); }
    mobs.restoreLoaded();
    lastMobBlob = '';
  }
}
let lastMobBlob = '';
let snapT = 0, blobT = 0, lastSnapEmpty = false;
function sendMobBlob() {
  if (!online || !online.isHost || mobs.replica) return;
  const j = JSON.stringify(mobs.serialize());
  if (j === lastMobBlob) return;
  lastMobBlob = j;
  online.sendMobBlob(j);
}
function netTick(dt: number) {
  const o = online!;
  if (!o.isHost || mobs.replica) { stFrames = 0; stBusy = 0; stTime = 0; return; }
  stFrames++; stTime += dt;
  if (stTime >= 5) {
    const mem = (performance as unknown as { memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number } }).memory;
    const ms = (stTime / stFrames) * 1000;
    o.hostStats({
      fps: stFrames / stTime, ms, ld: Math.min(100, (stBusy / stFrames / Math.max(ms, 1)) * 100),
      hp: mem ? mem.usedJSHeapSize / 1048576 : 0, hl: mem ? mem.jsHeapSizeLimit / 1048576 : 0,
      mobs: mobs.mobs.length, drops: drops.drops.length, ch: world?.chunks.size ?? 0,
    });
    stFrames = 0; stBusy = 0; stTime = 0;
  }
  snapT += dt; blobT += dt;
  if (snapT >= (o.transport === 'relay' && !o.mini ? 0.6 : 0.3) && o.players.size > 1) {
    snapT = 0;
    const snap = mobs.snapshot();
    if (snap.length || !lastSnapEmpty) { o.sendX('ms', { m: snap }); lastSnapEmpty = snap.length === 0; }
  }
  if (blobT >= 20) { blobT = 0; sendMobBlob(); }
}

/** play a sound at a position for the other players too */
function netSnd(n: string, x: number, y: number, z: number) {
  if (online && online.players.size > 1) online.sendX('us', { n, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, z: Math.round(z * 10) / 10 });
}

// ---- messages from other players
function onNetMsg(k: string, from: string, m: any) {
  if (!online || !world) return;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  switch (k) {
    case 'ms': if (mobs.replica && from === online.hostPid && Array.isArray(m.m)) mobs.applySnapshot(m.m); break;
    case 'snd': if (typeof m.n === 'string' && m.n.length < 32) sfx(m.n, num(m.x), num(m.y), num(m.z)); break;
    case 'mh': { // another player hit a mob (we are the host)
      if (mobs.replica) break;
      const mob = mobs.mobs.find((x) => x.id === m.id);
      if (mob) applyMobDamage(mob, Math.min(40, num(m.d)), num(m.fx), num(m.fz));
      break;
    }
    case 'hurt': if (from === online.hostPid) hurt(Math.min(40, num(m.d)), { fromX: num(m.fx), fromZ: num(m.fz) }); break;
    case 'arr': arrows.spawn(num(m.x), num(m.y), num(m.z), num(m.vx), num(m.vy), num(m.vz), !!m.fp, num(m.d), true); if (m.fp) sfx('bow', num(m.x), num(m.y), num(m.z)); break;
    case 'tnt': tnt.ignite(Math.floor(num(m.x)), Math.floor(num(m.y)), Math.floor(num(m.z)), num(m.f) || 3, true); break;
    case 'eq': remotes.equip(from, { h: m.h, a: m.a, pg: m.pg }); break;
    case 'skin': remotes.skin(from, m); break;
    case 'pvp': if (bw && from) hurt(Math.min(20, num(m.d)), { fromX: num(m.fx), fromZ: num(m.fz), kb: bw.sh ? 0.1 : num(m.kb) || 1 }); break;
    case 'shot': if (bw?.sh) shc.onShot(from, m); break;
    case 'nade': if (bw?.sh) shc.onNade(from, m); break;
    case 'fb': spawnFireball(num(m.x), num(m.y), num(m.z), num(m.vx), num(m.vy), num(m.vz), true); break;
    case 'phit': if (bw && typeof m.to === 'string') { remotes.flash(m.to); } break;
    case 'sw': remotes.swing(from); break;
    case 'emo': remotes.emote(from, m.e); if (typeof m.e === 'string' && /^d[0-4]$/.test(m.e)) remoteDrinks.set(from, 0); else remoteDrinks.delete(from); break;
    case 'us': if (m.n === 'chest_open' || m.n === 'chest_close') { sfx(m.n, num(m.x), num(m.y), num(m.z)); remotes.swing(from); } break;
    case 'dig': onRemoteDig(from, Math.floor(num(m.x)), Math.floor(num(m.y)), Math.floor(num(m.z)), typeof m.s === 'number' ? m.s : -1); break;
    case 'boom': if (bw?.sh) shc.onBoom(from, num(m.x), num(m.y), num(m.z)); explode(num(m.x), num(m.y), num(m.z), Math.min(8, num(m.r) || 3.7), Math.min(40, num(m.dm) || 22), true); break;
  }
}

// ---- containers (chests, furnaces) are shared
let openTile: string | null = null;
let tileDirty = false, tileT = 0;
function applyTile(k: string, d: any) {
  if (!world) return;
  if (d === null || d === undefined) { world.tiles.delete(k); if (openTile === k && invUI.isOpen) closeInventory(); return; }
  const { ts, ...data } = d as Record<string, any>;
  let tile = world.tiles.get(k);
  if (tile && tile.type === data.type) {
    // update in place: an open container keeps pointing at the same arrays
    for (const key of Object.keys(data)) {
      if (Array.isArray(data[key]) && Array.isArray(tile[key])) { tile[key].length = 0; tile[key].push(...data[key]); } else tile[key] = data[key];
    }
  } else world.tiles.set(k, (tile = data));
  // a furnace kept smelting since it was saved
  if (tile.type === 'furnace' && typeof ts === 'number' && online) {
    let left = Math.min(1200, Math.max(0, (online.serverNow - ts) / 1000));
    while (left > 0) { const st = Math.min(0.25, left); tickFurnace(tile, st); left -= st; }
  }
  if (openTile === k) invUI.refresh();
}
function flushTile(force = false) {
  if (!online || !world || !openTile || !tileDirty) return;
  if (!force && tileT > 0) return;
  tileDirty = false; tileT = 0.4;
  const tile = world.tiles.get(openTile);
  if (tile) online.tileSet(openTile, { ...tile, ts: Math.round(online.serverNow) });
}
function releaseTile() {
  if (!openTile) return;
  tileDirty = true; flushTile(true);
  online?.tileUnlock(openTile);
  openTile = null;
}

/** open a chest / furnace; online only one player at a time may have it open */
let lockPending: string | null = null;
function openTileContainer(kind: 'chest' | 'furnace', x: number, y: number, z: number) {
  if (!world) return;
  const key = world.tileKey(x, y, z);
  const go = () => {
    if (!world) return;
    if (kind === 'chest') { sfx('chest_open', x, y, z); netSnd('chest_open', x + 0.5, y + 0.5, z + 0.5); openContainer({ kind: 'chest', slots: world.chestAt(x, y, z) }, key); }
    else openContainer({ kind: 'furnace', f: world.furnaceAt(x, y, z) }, key);
  };
  if (!online) { go(); return; }
  if (lockPending) return;
  lockPending = key;
  const timer = window.setTimeout(() => { if (lockPending === key) { lockPending = null; toast(t('net.inUse')); } }, 2500);
  online.onLock = (k, ok, d) => {
    if (k !== key || lockPending !== key) return;
    lockPending = null; clearTimeout(timer);
    if (mode !== 'play') { if (ok) online?.tileUnlock(k); return; }
    if (!ok) { toast(t('net.inUse')); return; }
    if (d) applyTile(k, d);
    go();
  };
  online.tileLock(key);
}
function detachOnline() {
  const o = online;
  online = null;
  voiceDetach();
  if (bw) { bw.shop?.close(); bw = null; bwHud.show(false); shc.stop(); }
  clearFireballs();
  if (chatOpen) { chatOpen = false; chatInput.classList.add('hidden'); $('chat-bar').classList.add('hidden'); chatInput.blur(); chatEl.classList.remove('open'); }
  $('netbadge').classList.add('hidden');
  $('plist').classList.add('hidden');
  chatEl.replaceChildren();
  remotes?.clear();
  if (o?.isHost && mobs && !mobs.replica) { lastMobBlob = ''; try { o.sendMobBlob(JSON.stringify(mobs.serialize())); } catch { /* */ } }
  if (mobs) { mobs.disabled = false; mobs.replica = false; }
  if (drops) drops.net = null;
  if (arrows) arrows.onShoot = null;
  if (tnt) tnt.onIgnite = null;
  openTile = null; tileDirty = false;
  if (world) world.onEdit = undefined;
  void o?.leave();
}
function openChat() {
  if (!online || mode !== 'play') return;
  chatOpen = true;
  mode = 'inv';
  keys.clear(); player?.cancelJump();
  mouse.left = mouse.right = false;
  if (document.pointerLockElement) document.exitPointerLock();
  chatEl.classList.add('open');
  chatInput.classList.remove('hidden');
  $('chat-bar').classList.remove('hidden');
  chatInput.value = '';
  chatHistI = -1;
  chatInput.focus();
  chatEl.scrollTop = chatEl.scrollHeight;
}
function closeChat(send: boolean) {
  if (!chatOpen) return;
  const v = chatInput.value.trim();
  chatOpen = false;
  chatInput.classList.add('hidden');
  chatInput.blur();
  chatEl.classList.remove('open');
  $('chat-bar').classList.add('hidden');
  chatEl.scrollTop = chatEl.scrollHeight;
  mode = 'play';
  lockPointer();
  if (send && v) { if (chatHist[chatHist.length - 1] !== v) chatHist.push(v); if (chatHist.length > 50) chatHist.shift(); }
  if (send && v && online) { online.sendChat(v); if (v.startsWith('/')) addChat(null, v, true); else addChat(online.nick, censor(v)); }
}
// 1.1.2: five pixel emoji buttons in the chat bar (insert ":e_heart:" etc. at the cursor)
for (const k of CHAT_EMO) {
  const b = document.createElement('button');
  b.className = 'cemo-b'; b.innerHTML = emoSvg(k); b.title = CHAT_EMO_TXT[k]; b.setAttribute('aria-label', CHAT_EMO_TXT[k]);
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const code = `:${k}:`;
    if (chatInput.value.length + code.length > chatInput.maxLength) return;
    const a = chatInput.selectionStart ?? chatInput.value.length, z = chatInput.selectionEnd ?? a;
    chatInput.setRangeText(code, a, z, 'end');
    if (!isTouch()) chatInput.focus();
  });
  $('chat-bar').insertBefore(b, $('chat-send'));
}
$('chat-send').addEventListener('pointerdown', (e) => { e.preventDefault(); closeChat(true); });
$('chat-x').addEventListener('pointerdown', (e) => { e.preventDefault(); closeChat(false); });
chatInput.addEventListener('keydown', (e) => {
  e.stopPropagation();
  if (e.code === 'Enter' || e.key === 'Enter') { e.preventDefault(); closeChat(true); }
  else if (e.code === 'Escape') { e.preventDefault(); closeChat(false); }
  else if ((e.code === 'ArrowUp' || e.code === 'ArrowDown') && chatHist.length) {
    e.preventDefault();
    chatHistI = e.code === 'ArrowUp' ? (chatHistI < 0 ? chatHist.length - 1 : Math.max(0, chatHistI - 1)) : chatHistI < 0 ? -1 : chatHistI + 1;
    if (chatHistI >= chatHist.length) chatHistI = -1;
    chatInput.value = chatHistI < 0 ? '' : chatHist[chatHistI];
  }
});
/** Minecraft-like signal bars + ms (green < 100, yellow < 200, orange < 350, red) */
function pingHTML(ms: number): string {
  if (!(ms >= 0)) return '<span class="pg-v">...</span>';
  const n = ms < 100 ? 4 : ms < 200 ? 3 : ms < 350 ? 2 : 1;
  const col = ms < 100 ? '#5f5' : ms < 200 ? '#ff5' : ms < 350 ? '#fa4' : '#f55';
  let bars = '';
  for (let i = 0; i < 4; i++) bars += `<rect x="${i * 3}" y="${8 - (i + 1) * 2}" width="2" height="${(i + 1) * 2}" fill="${i < n ? col : '#555'}"/>`;
  return `<svg class="pg-b" viewBox="0 0 11 8" shape-rendering="crispEdges">${bars}</svg><span class="pg-v" style="color:${col}">${Math.round(ms)} ms</span>`;
}
let pingShown = '';
function updatePing() {
  const el = $('ping');
  if (online && !$('plist').classList.contains('hidden')) showPlist(true);
  $('netbadge').classList.toggle('api-lost', !!online && (online.pingLost || navigator.onLine === false));
  if (!online || mode === 'title' || !settings.ping) { if (!el.classList.contains('hidden')) el.classList.add('hidden'); pingShown = ''; return; }
  const failed = online.pingLost || navigator.onLine === false;
  const h = (online.meshCount !== null && !failed ? '<span class="net-count">API</span>' : '') +
    (failed ? '<span style="color:#ff927d">⚠ API</span>' : pingHTML(online.ping)) +
    (online.meshCount !== null && online.players.size > 1 ? `<span class="net-peer">RTC ${online.meshCount}</span>` : '');
  if (h !== pingShown) { pingShown = h; el.innerHTML = h; }
  el.classList.remove('hidden');

}
setInterval(() => { updatePing(); if (mode !== 'play') lockHint(false); }, 1000);

function showPlist(on: boolean) {
  const el = $('plist');
  if (!on || !online) { el.classList.add('hidden'); return; }
  el.replaceChildren();
  const h = document.createElement('div');
  h.className = 'h';
  h.textContent = `${t('net.players')} (${online.players.size}/${online.info.max_players})`;
  el.append(h);
  for (const [pid, n] of online.players) {
    const d = document.createElement('div');
    d.className = 'pl-row';
    const nm = document.createElement('span'); nm.textContent = censor(n);
    const rl = roleOf(n), rk = rankOf(n);
    if (rk > 1) { nm.prepend(emblemEl(rk, `${t('prof.rank', { n: rk })} · ${rankDef(rk).name[getLang()]}`, 18)); nm.classList.add('rk' + rk); nm.style.color = rankDef(rk).color; } else cosOf(n, () => {});
    if (rl) { nm.prepend(roleBadgeEl(rl, t(rl === 'o' ? 'role.owner' : 'role.admin'), 18)); nm.classList.add(rl === 'o' ? 'owner' : 'admin'); }
    nm.prepend(...creatorEls(n, (c) => t('cr.' + c), 18));
    if (isModNick(n)) nm.prepend(modBadgeEl(t('mod.badge'), 18));
    if (isDevNick(n)) { nm.classList.add('dev'); nm.prepend(devBadgeEl(t('dev.badge'), 18)); }
    const pg = document.createElement('span'); pg.className = 'pl-pg';
    pg.innerHTML = pingHTML(pid === online.pid ? online.ping : remotes.pings.get(pid) ?? -1);
    // 1.0.9: who is talking / muted in voice chat
    const talk = pid === online.pid ? voice.sending : voice.isTalking(pid), muted = pid !== online.pid && !!voice.peerPref(pid).m;
    if (talk || muted) { const vi = document.createElement('i'); vi.className = 'pl-vc' + (muted ? ' m' : ''); vi.innerHTML = pix(muted ? 'spkx' : 'vtalk'); pg.prepend(vi); }
    d.append(nm, pg);
    el.append(d);
  }
  el.classList.remove('hidden');
}

const mAddr = $<HTMLInputElement>('m-addr');
const mPort = $<HTMLInputElement>('m-port');
function setMultiStatus(text: string, cls = '') {
  const el = $('m-status');
  el.textContent = text || '\u00a0';
  el.className = 'dim ' + cls;
}
function openMulti() {
  if (!getAccount()) { openAuth(t('auth.need')); return; }
  syncNickLines();
  try {
    const last = JSON.parse(localStorage.getItem('cubemoor.server') ?? 'null');
    if (last) { mAddr.value = last.addr; mPort.value = String(last.port); }
  } catch { /* */ }
  setMultiStatus('');
  show('multi');
  void renderServers(svHooks);
}
const svHooks = {
  join: (addr: string, port: number) => { mAddr.value = addr; mPort.value = String(port); void joinFromForm(); },
};
let joining = false;
async function joinFromForm() {
  if (joining) return;
  const nick = accountNick();
  let addr = mAddr.value.trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/[\/?#].*$/, '');
  let portStr = mPort.value.trim();
  const m = addr.match(/^(.*):(\d{2,5})$/);
  if (m) { addr = m[1]; if (!portStr) portStr = m[2]; }
  const port = parseInt(portStr, 10);
  if (nick.length < 2 || !addr || !(port >= 1 && port <= 65535)) { setMultiStatus(t('net.fillAll'), 'err'); return; }
  joining = true;
  $<HTMLButtonElement>('btn-m-done').disabled = true;
  setMultiStatus(t('net.connecting'));
  try {
    const sess = await OnlineSession.join(addr, port, nick);
    if (mode !== 'title' || $('multi').classList.contains('hidden')) { sess.dispose(); return; }
    setMultiStatus(t('net.loadingWorld'));
    const edits = await sess.loadEdits();
    if (mode !== 'title' || $('multi').classList.contains('hidden')) { sess.dispose(); return; }
    localStorage.setItem('cubemoor.server', JSON.stringify({ addr, port }));
    addRecent(addr, port, sess.info.name);
    startGame('', false, { sess, edits });
  } catch (e) {
    const code = e instanceof JoinFail ? e.code : 'network';
    setMultiStatus(t('net.err.' + code), 'err');
  } finally {
    joining = false;
    $<HTMLButtonElement>('btn-m-done').disabled = false;
  }
}

function enterPlay() {
  mode = 'play';
  show(null);
  $('hud').classList.remove('hidden');
  lockPointer();
  if (isTouch() && settings.afs) void goFullscreen();
  essEnter();
}

// ---- server build "Cubemoor Essentials": spawn plaza, pretty respawn, commands
let essSpawn: EssPos | null = null;
function essStart(sess: OnlineSession, hadSave: boolean) {
  const pk = sess.info.pack;
  essSpawn = pk?.spawn ?? null;
  if (!pk || !essSpawn || !player) return;
  if (!bedPos) spawnPoint = { ...essSpawn };
  // new players, and everybody once right after the build was installed, start on the spawn plaza
  if (!hadSave || essFirst(sess)) essTp(essSpawn);
}
const essKey = (sess: OnlineSession) => `cubemoor.ess.${sess.info.id}.${sess.info.pack?.at ?? ''}`;
const essFirst = (sess: OnlineSession) => !localStorage.getItem(essKey(sess));
/** online spawn: a free spot near the point (floor below, two free blocks above), so players do not stand inside each other */
function spreadSpawn(p: { x: number; y: number; z: number }): { x: number; y: number; z: number } {
  if (!world) return p;
  const bx = Math.floor(p.x), by = Math.floor(p.y), bz = Math.floor(p.z);
  for (let i = 0; i < 16; i++) {
    const a = Math.random() * Math.PI * 2, r = i === 0 ? 0 : 1 + Math.random() * 3;
    const x = Math.floor(p.x + Math.cos(a) * r), z = Math.floor(p.z + Math.sin(a) * r);
    for (const dy of [0, 1, -1]) {
      const y = by + dy;
      if (world.isSolid(x, y - 1, z) && !world.isSolid(x, y, z) && !world.isSolid(x, y + 1, z)) return { x: x + 0.5, y, z: z + 0.5 };
    }
  }
  return { x: bx + 0.5, y: p.y, z: bz + 0.5 };
}
function essTp(p0: EssPos) {
  if (!player) return;
  const p = online && !bw ? { ...p0, ...spreadSpawn(p0) } : p0;
  player.teleport(p.x, p.y + 0.2, p.z); fallPeak = p.y; player.vx = player.vy = player.vz = 0;
  if (online) try { localStorage.setItem(essKey(online), '1'); } catch { /* */ }
}
function essEnter() {
  const sess = online;
  if (sess && !bw && sess.info.role === 'o' && !sess.info.pack) toast('👑 ' + t('role.youOwner'));
  if (!sess || bw || !sess.info.pack || !world || !player) return;
  if (!essSpawn) {
    // nobody built the plaza yet: build it (every client builds the very same one, the server keeps the first report)
    const base = world.findSpawn();
    const sp = buildPlaza(world, base.x, base.z);
    essSpawn = sp;
    sess.spawnBuilt(sp.x, sp.y, sp.z);
    if (!bedPos) spawnPoint = { ...sp };
    if (essFirst(sess) || Math.hypot(player.x - sp.x, player.z - sp.z) < 10) essTp(sp);
  }
  essFx(t('ess.welcome', { name: sess.info.name }), sess.info.role === 'o' ? '👑 ' + t('role.youOwner') : t('ess.welcomeSub'), 'welcome');
}
function essMsg(m: any) {
  if (!player) return;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  if (m.t === 'pkm') { if (m.k === 'timeSet' || m.k === 'timeAll') syncTime(); for (const line of essText(String(m.k), m.a ?? {})) addChat(null, line, true); return; }
  if (m.t === 'pks') { essSpawn = { x: num(m.x), y: num(m.y), z: num(m.z) }; if (!bedPos) spawnPoint = { ...essSpawn }; return; }
  if (m.t === 'pkt') { player.teleport(num(m.x), num(m.y) + 0.2, num(m.z)); fallPeak = num(m.y); player.vx = player.vy = player.vz = 0; essFx(t('ess.tp'), online?.info.name ?? '', 'info'); return; }
  if (m.t === 'gm' && (m.m === 'creative' || m.m === 'survival')) {
    gameMode = m.m;
    if (online) online.info.game_mode = m.m;
    if (gameMode === 'survival') player.flying = false;
    buildHotbar(); updateHand();
    essFx(t('ess.gmYou'), t('ess.mode.' + m.m), 'info');
  }
}

let fallbackLook = false;
function enableFallbackLook() {
  if (fallbackLook) return;
  fallbackLook = true;
  lockHint(false);
  toast(t('hud.freeLook'));
}
function lockPointer() {
  if (isTouch()) return;
  // some hosts (sandboxed iframes) block pointer lock: keep playing with mouse-move look instead
  if (fallbackLook) return;
  try {
    const p = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
    // the browser can refuse the lock (e.g. right after Esc): stay in the game, the next click on the screen locks
    p?.catch?.(() => { if (mode === 'play') enableFallbackLook(); });
  } catch { if (mode === 'play') enableFallbackLook(); }
}

function lockHint(on: boolean) { $('lock-hint').classList.toggle('hidden', !on || isTouch()); }
let pauseSaveT = 0;
function openPause() {
  if (mode !== 'play') return;
  mode = 'pause';
  lockHint(false);
  keys.clear(); player?.cancelJump(); mouse.left = mouse.right = false; sprintLatch = false;
  lastSpaceTap = lastWTap = -Infinity; touchAxis.f = touchAxis.s = 0; micUp(); showPlist(false);
  if(!online){mineQueued=useQueued=false;mining.active=false;mining.p=0;$('solo-save').textContent=soloText('Сохранение…','Saving…');}
  syncTime(); // 1.0.6: the menu used to flash an untranslated "Time" button before the save finished
  show('pause');
  // the menu shows at once; saving (big worlds take a while) runs a moment later so the game never hangs on the button
  clearTimeout(pauseSaveT);
  pauseSaveT = window.setTimeout(() => { if (mode === 'pause') { saveGame(); syncTime(); } }, 120);
}
function resumeGame() {
  if (mode !== 'pause') return;
  clearTimeout(pauseSaveT);
  mode = 'play'; show(null); closeVoicePanel();
  lockPointer();
}

function toTitle(alreadySaved=false) {
  if (hgWall) hgWall.visible = false;
  pnHud.show(false); pnFx.clear(); remotes.clearPn(); if (player) player.speedMul = cheat.speed || 1;
  grS = null; grFx.show(false); grUi.hideAll();
  hwBats?.dispose(); hwBats = null; dn.hw = isHalloween();
  setMusicTrack('theme');
  if(!alreadySaved)saveGame();
  if (online) detachOnline();
  if (document.pointerLockElement) document.exitPointerLock();
  if (invUI.isOpen) invUI.close();
  $('hud').classList.add('hidden');
  mode = 'title';
  player = null;
  startMenuWorld();
  pickSplash();
  show('title');
}

// ------------------------------------------------------------------ hotbar / toast
function buildHotbar() {
  renderHotbar($('hotbar'), inv, sel, gameMode === 'survival');
}

let toastTimer = 0;
function toast(text: string) {
  const t = $('toast');
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t.classList.remove('show'), 1600);
}

function select(i: number) {
  sel = (i + 9) % 9;
  buildHotbar();
  updateHand();
  if (heldId()) toast(itemName(heldId()));
}

// ------------------------------------------------------------------ held item
const hand = new THREE.Mesh();
hand.renderOrder = 12;
hand.frustumCulled = false;
let handSprite = false;
/** enchantment glint drawn over the held item (same geometry, additive) */
const handGlint = new THREE.Mesh();
handGlint.renderOrder = 13;
handGlint.frustumCulled = false;
handGlint.visible = false;
hand.add(handGlint);
/** first-person hold pose (tuned by eye against Minecraft Beta) */
const HOLD = { ax: 0.43, ay: -0.265, az: -0.82 };
const HT = { x: 0.50, y: -0.47, z: -0.82, ry: 45, sc: 0.4 };
let swing = 0;
let netSwingPrev = 0;

// first-person bare arm: textured with the player skin, built from the classic 4x12x4 arm box
const armPivot = new THREE.Group();
// 1.1.4: Classic-style bare-arm texture: flat skin tone with the classic per-face shading. The player skin's own arm
// region varies (the default Cubemoor skin paints the arm green), and the Classic look needs the plain beige arm.
const armCv = document.createElement('canvas');
armCv.width = armCv.height = 64;
{
  const g = armCv.getContext('2d')!;
  const skin = [228, 176, 140], dark = [208, 154, 120], darker = [190, 138, 106];
  const tone = (x: number, y: number, w: number, h: number, c: number[]) => { g.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`; g.fillRect(x, y, w, h); };
  tone(44, 16, 4, 4, skin);   // top
  tone(48, 16, 4, 4, dark);   // bottom
  tone(40, 20, 4, 12, dark);  // side
  tone(44, 20, 4, 12, skin);  // front
  tone(48, 20, 4, 12, darker); // other side
  tone(52, 20, 4, 12, dark);  // back
  let s = 12345;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 90; i++) { // sparse pixel noise for the hand-pixelated feel
    const px = [40, 44, 48, 52][Math.floor(rnd() * 4)] + Math.floor(rnd() * 4), py = 20 + Math.floor(rnd() * 12);
    const light = rnd() > 0.5;
    g.fillStyle = light ? 'rgba(255,231,205,0.2)' : 'rgba(122,88,66,0.18)';
    g.fillRect(px, py, 1, 1);
  }
}
const armTex = new THREE.CanvasTexture(armCv);
armTex.magFilter = THREE.NearestFilter; armTex.minFilter = THREE.NearestFilter;
const armMat = new THREE.MeshBasicMaterial({ map: armTex, fog: false, alphaTest: 0.5 });
const armMesh = new THREE.Mesh(new THREE.BufferGeometry(), armMat);

function buildArm() {
  const o = mySkinOpts(), w = o.slim ? 3 : 4, A = o.arms ?? 1;
  armMesh.geometry.dispose();
  armMesh.geometry = boxGeometry({ w, h: 12, d: 4, u: 40, v: 16 }, 64, 64);
  armMat.map = hasCustomSkin() ? myTexture : armTex;
  armMesh.scale.set(A / 16, 1 / 16, A / 16);
}
buildArm();
onSkinChange(buildArm);
armMesh.position.y = -0.375; // shoulder at the pivot, hand end 0.75 below
armMesh.renderOrder = 10;
armMesh.frustumCulled = false;
armPivot.add(armMesh);
armPivot.renderOrder = 10;
/** 1.0.8: Emerald Veins drawn on the first-person arm too (the 3rd-person ones are hidden in 1st person) */
let fpVeins: Veins | null = null;
function fpVeinsTick(dt: number, on: boolean) {
  if (on && !fpVeins) {
    fpVeins = new Veins(); fpVeins.fpMode = true;
    fpVeins.group.position.y = 6; // armMesh geometry is centred; the veins hang down from the shoulder
    armMesh.add(fpVeins.group);
  }
  if (!fpVeins) return;
  fpVeins.group.visible = on;
  if (!on) return;
  fpVeins.fit(armMesh);
  fpVeins.group.traverse((o) => { o.layers.set(1); o.renderOrder = 11; o.frustumCulled = false; });
  fpVeins.update(dt, 0, false);
}
const arm = armPivot;

const itemMotion = new THREE.Vector3();
let swingProg = 1;
function poseHand() {
  itemMotion.copy(arm.position).sub(_armRestPos);
  const draw = handId === I.BOW ? Math.min(1,bowT/0.9) : 0;
  const sip = drinking ? Math.min(1,drinking.t/0.3) * (1-ss01((drinking.t-(DRINK_TIME-0.25))/0.25)) : 0;
  cameraItem(hand,handSprite,camera.aspect,swingProg,equipP,itemMotion,draw,sip,eating ? Math.min(1,eating.t/0.25) : 0);
}
let handId = -1, equipP = 1;
const ss01 = (x: number) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };
function updateHand() {
  const id = heldId();
  if (id !== handId) { if (handId !== -1) equipP = 0; handId = id; }
  if (!id) return;
  const g = itemGeometry(id);
  hand.geometry = g.geo;
  handSprite = g.sprite;
  handGlint.geometry = g.geo;
  handGlint.visible = hasGlint(id);
}
// Minecraft view bobbing + hand inertia
let crouchEye=0,airHand=0;
let walkDist = 0, bobAmt = 0, armYawLag = 0, armPitchLag = 0, lastPX = 0, lastPZ = 0;

const _down = new THREE.Vector3(0, -1, 0);
const _ga = new THREE.Vector3(), _armRestPos = new THREE.Vector3();

// ------------------------------------------------------------------ selection box, crack overlay
const selBox = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(1.006, 1.006, 1.006)),
  new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.75 }),
);
selBox.visible = false;
scene.add(selBox);

const crackCanvas = document.createElement('canvas');
crackCanvas.width = 160; crackCanvas.height = 16;
{
  const g = crackCanvas.getContext('2d')!;
  let s = 4242;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const vals = Array.from({ length: 256 }, () => rnd());
  const sm = vals.map((_, i) => { const x = i % 16, y = (i / 16) | 0; let t = 0, n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < 16 && yy < 16) { t += vals[yy * 16 + xx]; n++; } } return (t / n) * 0.6 + vals[i] * 0.4; });
  for (let st = 0; st < 10; st++) {
    for (let i = 0; i < 256; i++) if (sm[i] < 0.14 + st * 0.038) { g.fillStyle = 'rgba(0,0,0,0.65)'; g.fillRect(st * 16 + (i % 16), (i / 16) | 0, 1, 1); }
  }
}
const crackTex = new THREE.CanvasTexture(crackCanvas);
crackTex.magFilter = crackTex.minFilter = THREE.NearestFilter;
crackTex.colorSpace = THREE.NoColorSpace;
crackTex.repeat.set(0.1, 1);
const crackMesh = new THREE.Mesh(
  new THREE.BoxGeometry(1.004, 1.004, 1.004),
  new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, fog: false }),
);
crackMesh.visible = false;
scene.add(crackMesh);

// ------------------------------------------------------------------ input
const keys = new Set<string>();
const mouse = { left: false, right: false };
let breakCd = 0;
let attackCd = 0;
function switchFlight(){
  if(!player||!canFly())return;
  if(online||gameMode!=='creative'){player.flying=!player.flying;return;}
  if(sleepT>0||seat)return;
  const on=soloFlight(player);fallPeak=player.y;
  toast(on?(preciseFlight?soloText('Точный полёт','Precision flight'):soloText('Полёт включён','Flying')):soloText('Полёт выключен','Flight off'));
}
let lastSpaceTap = -Infinity;
let lastWTap = -Infinity;
let sprintLatch = false;
const touchAxis = { f: 0, s: 0 };
const sneaking = () => keys.has('ShiftLeft') || keys.has('ShiftRight');

window.addEventListener('keydown', (e) => {
  if (mode !== "play" && menuInput(e)) return;
  if (e.target instanceof HTMLElement && e.target.matches('input:not([type=range]), textarea, select, [contenteditable=true]')) return;
  const code = logicalKey(e);
  if (tvs?.isOpen) return; // the TV remote has its own keys
  if (e.repeat) { if (mode === 'play') e.preventDefault(); return; }
  const now = performance.now();
  if (mode === 'play' && player && grS?.cine && (code === 'Space' || code === 'Enter')) { e.preventDefault(); grCineEnd(); return; }
  if (mode === 'play' && player) {
    if (code.startsWith('Arrow') || e.code.startsWith('Arrow')) e.preventDefault();
    keys.add(code);
    if (code === 'Space') {
      const doubled=now-lastSpaceTap<(!online&&gameMode==='creative'&&isTouch()?360:300)&&canFly();
      if(doubled)switchFlight();
      if(!player.flying&&sleepT<=0&&!seat)player.queueJump();
      lastSpaceTap = doubled&&!online&&gameMode==='creative'?-Infinity:now;
    } else if (code === 'KeyW') {
      if (now - lastWTap < 300) sprintLatch = true;
      lastWTap = now;
    } else if (code === 'KeyF') { switchFlight();if(!online)lastSpaceTap=-Infinity; }
    else if (code === 'F3') { $('debug').classList.toggle('hidden'); }
    else if ((code === 'Backquote' || code === 'F8') && isDevUser()) { e.preventDefault(); openCheat(); }
    else if (code === 'F5') { e.preventDefault(); cycleView(); }
    else if (code === 'KeyG' && bw?.sh) shNade();
    else if (code === 'KeyR' && bw?.sh) shc.reload(heldId());
    else if (code === 'KeyE') { if (!bw?.spec) openContainer({ kind: 'inv' }); }
    else if (code === 'KeyB' && bw) { openBwShop(false); }
    else if (code === 'KeyQ') { dropHeld(e.ctrlKey); }
    else if (online && (code === 'KeyT' || code === 'Enter')) { e.preventDefault(); openChat(); }
    else if (online && code === 'Tab') { showPlist(true); }
    else if (online && code === 'KeyV') { micDown(); }
    else if (online && code === 'KeyM') { toggleSpk(); }
    else if (bw?.pn && /^Digit[1-4]$/.test(code)) { const k = pnHud.keyAbility(parseInt(code.slice(5)) - 1); if (k) pnUse(k); }
    else if (/^Digit[1-9]$/.test(code)) select(parseInt(code.slice(5)) - 1);
    // 1.0.6: Esc always works - opens the menu even when the browser refused the mouse lock
    else if (code === 'Escape') { if (document.pointerLockElement !== canvas) openPause(); }
    if (code.startsWith('F') || code === 'Tab' || code === 'Space') e.preventDefault();
  } else if (mode === 'pause' && (code === 'Backquote' || code === 'F8') && !$('cheat').classList.contains('hidden')) {
    e.preventDefault(); resumeGame();
  } else if (mode === 'pause' && code === 'Escape' && !e.repeat && $('options').classList.contains('hidden')) {
    resumeGame();
  } else if (mode === 'inv' && code === 'KeyQ') {
    invUI.dropHovered(e.ctrlKey);
  } else if (mode === 'inv' && bw?.shop?.isOpen() && (code === 'KeyE' || code === 'Escape' || code === 'KeyB')) {
    bw.shop.close();
  } else if (mode === 'inv' && (code === 'KeyE' || code === 'Escape')) {
    closeInventory();
  }
});
window.addEventListener('keyup', (e) => {
  const code = logicalKey(e);
  keys.delete(code);
  if (code === 'KeyW') sprintLatch = false;
  if (code === 'Tab') showPlist(false);
  if (code === 'KeyV') micUp();
});
window.addEventListener('blur', () => { lastWTap = lastSpaceTap = -Infinity; touchAxis.f = touchAxis.s = 0; showPlist(false); keys.clear(); player?.cancelJump(); mouse.left = mouse.right = false; sprintLatch = false; micUp(); });

window.addEventListener('mousemove', (e) => {
  if (mode !== 'play' || !player) return;
  if (document.pointerLockElement !== canvas && (!fallbackLook || (e.target as HTMLElement) !== canvas)) return;
  const s = 0.0022 * (settings.sens / 100) * shSens();
  player.yaw -= e.movementX * s;
  player.pitch = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, player.pitch - e.movementY * s * (settings.invert ? -1 : 1)));
});
window.addEventListener('mousedown', (e) => {
  if (mode === 'play' && document.pointerLockElement !== canvas && (e.target as HTMLElement) === canvas && !fallbackLook) { lockPointer(); return; }
  if (mode !== 'play' || (document.pointerLockElement !== canvas && !fallbackLook)) return;
  if (e.button === 0) { mouse.left = true; breakCd = 0; }
  else if (e.button === 2) { mouse.right = true; breakCd = 0; }
  else if (e.button === 1) { pickBlock(); e.preventDefault(); }
});
window.addEventListener('mouseup', (e) => {
  if (e.button === 0) mouse.left = false;
  if (e.button === 2) mouse.right = false;
});
window.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('wheel', (e) => {
  if (mode !== 'play') return;
  select(sel + (e.deltaY > 0 ? 1 : -1));
}, { passive: true });

document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === canvas) { lockHint(false); return; }
  if (mode === 'play' && !fallbackLook) openPause();
});
document.addEventListener('pointerlockerror', () => { if (mode === 'play') enableFallbackLook(); });
window.addEventListener('pagehide', saveGame);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { if(!online&&mode==='play'){openPause();clearTimeout(pauseSaveT);if(document.pointerLockElement===canvas)document.exitPointerLock();}saveGame(); } });
window.addEventListener('beforeunload', saveGame);

let chestOpen = false;
function openContainer(c: Container, tileKey?: string) {
  chestOpen = c.kind === 'chest';
  openTile = online && tileKey ? tileKey : null;
  tileDirty = false;
  mode = 'inv';
  if (document.pointerLockElement) document.exitPointerLock();
  keys.clear(); player?.cancelJump();
  mouse.left = mouse.right = false;
  show('inventory');
  $('hud').classList.add('hidden');
  invUI.open(c);
}
function closeInventory() {
  if (chestOpen) {
    chestOpen = false; sfx('chest_close');
    if (openTile) { const [x, y, z] = openTile.split(',').map(Number); netSnd('chest_close', x + 0.5, y + 0.5, z + 0.5); }
  }
  invUI.close();
  releaseTile();
  buildHotbar();
  updateHand();
  mode = 'play';
  show(null);
  $('hud').classList.remove('hidden');
  lockPointer();
}

// ------------------------------------------------------------------ helpers: items / damage
function throwItem(s: Stack, forward = false) {
  if (!player) return;
  drops.spawn(s.id, s.count, player.x, player.y + 1.3, player.z, s.dmg);
  const d = drops.drops[drops.drops.length - 1];
  if (d && forward) {
    d.age = -0.6; // short pickup delay
    d.vx = -Math.sin(player.yaw) * Math.cos(player.pitch) * 6;
    d.vz = -Math.cos(player.yaw) * Math.cos(player.pitch) * 6;
    d.vy = Math.sin(player.pitch) * 6 + 2;
  }
}

function dropHeld(all: boolean) {
  if (bw?.sh) return; // Shooter: the kit can't be thrown away
  const s = heldStack();
  if (!s) return;
  const n = all ? s.count : 1;
  throwItem({ id: s.id, count: n, dmg: s.dmg }, true);
  s.count -= n;
  if (s.count <= 0) inv.slots[sel] = null;
  buildHotbar();
  updateHand();
}

function wearTool(amount: number) {
  if (gameMode !== 'survival') return;
  const s = heldStack();
  if (!s) return;
  const max = maxDurability(s.id);
  if (!max) return;
  s.dmg = (s.dmg ?? 0) + amount;
  if (s.dmg >= max) { inv.slots[sel] = null; sfx('break_tool'); toast(t('toast.toolBroke')); }
  buildHotbar();
  updateHand();
}

function wearArmor(dmg: number) {
  const amount = Math.max(1, Math.floor(dmg / 4));
  for (let i = 0; i < 4; i++) {
    const s = inv.armor[i];
    if (!s) continue;
    s.dmg = (s.dmg ?? 0) + amount;
    if (s.dmg >= maxDurability(s.id)) { inv.armor[i] = null; sfx('break_tool'); }
  }
}

const hurtEl = () => $('hurt');
/** the world keeps going for the player: in online games also behind the pause / settings menu (no hiding from damage there) */
function liveMode() { return mode === 'play' || mode === 'inv' || (!!online && mode === 'pause'); }
function hurt(dmg: number, o: { fromX?: number; fromZ?: number; armor?: boolean; fall?: boolean; kb?: number } = {}) {
  if (!player || gameMode === 'creative' || cheat.god || hp <= 0 || !liveMode() || invuln > 0) return;
  if (bw?.pn) { // Pumpkin Night: nobody gets hurt - a push from a survivor only knocks you back
    if (o.fromX !== undefined && o.fromZ !== undefined && !o.fall) {
      const dx = player.x - o.fromX, dz = player.z - o.fromZ, l = Math.hypot(dx, dz) || 1, kb = Math.max(0.5, Math.min(2.5, o.kb ?? 1));
      player.vx += (dx / l) * 6 * kb; player.vz += (dz / l) * 6 * kb; player.vy = Math.max(player.vy, 5);
      sfx('hit'); shakeT = Math.max(shakeT, 0.1);
    }
    return;
  }
  if (o.armor !== false) {
    const pts = inv.armorPoints();
    if (pts > 0) { dmg *= 1 - Math.min(20, pts) * 0.04; wearArmor(dmg); }
  }
  dmg = Math.max(1, Math.round(dmg));
  hp -= dmg;
  invuln = bw?.sh ? 0.03 : 0.5; // Shooter: every bullet counts (automatic fire)
  sfx(o.fall ? 'player_fall' : 'player_hurt');
  const el = hurtEl();
  el.classList.add('on');
  setTimeout(() => el.classList.remove('on'), 120);
  if (bw?.sh && o.fromX !== undefined && o.fromZ !== undefined && (o.kb ?? 1) < 0.3) { shHurtDir(o.fromX, o.fromZ); o = { ...o, fromX: undefined, fromZ: undefined }; } // a bullet: where it came from, no knockback
  if (o.fromX !== undefined && o.fromZ !== undefined) {
    const dx = player.x - o.fromX, dz = player.z - o.fromZ, l = Math.hypot(dx, dz) || 1;
    const kb = Math.max(0.5, Math.min(2.5, o.kb ?? 1));
    player.vx += (dx / l) * 6 * kb; player.vz += (dz / l) * 6 * kb; player.vy = Math.max(player.vy, 5 + (kb - 1) * 2);
  }
  if (hp <= 0) die();
}

function die(inVoid = false) {
  if (!player) return;
  hp = 0;
  sfx('player_hurt');
  releaseTile();
  if (mode === 'pause') { clearTimeout(pauseSaveT); show(null); } // died with the menu open (online)
  if (invUI.isOpen) invUI.close();
  // everything drops where the player fell; BedWars void: resources and items are gone at once (nothing to pick up)
  for (let i = 0; i < 36; i++) { const s = inv.slots[i]; if (s && !(bw && inVoid) && !bw?.sh) throwItem(s); inv.slots[i] = null; }
  if (bw && inVoid) addChat(null, t('bw.voidLost'), true);
  if (!bw || bw.hg) for (let i = 0; i < 4; i++) { const s = inv.armor[i]; if (s) throwItem(s); inv.armor[i] = null; } // Hunger Games: the fallen leave everything
  buildHotbar();
  updateHand();
  if (bw) {
    // BedWars: no death screen, the server decides (respawn in 5 s while the bed stands, otherwise you are out)
    bw.shop?.close();
    mode = 'dead';
    keys.clear(); player?.cancelJump();
    mouse.left = mouse.right = false;
    online?.bwSend({ t: 'bwd' });
    bwHud.say(t('bw.dead'), '', 0, '#ff5555');
    return;
  }
  mode = 'dead';
  keys.clear(); player?.cancelJump();
  mouse.left = mouse.right = false;
  if (document.pointerLockElement) document.exitPointerLock();
  $('hud').classList.add('hidden');
  show('death');
}

function respawn() {
  if (!player || !world) return;
  hp = MAX_HP; air = 15; invuln = 1.5;
  food = 20; sat = 5; exh = 0; healT = 0; starveT = 0;
  if (!online) mobs.clearHostile();
  arrows.clear(); particles.clear();
  if (bedPos && !isBed(world.getBlock(bedPos.x, bedPos.y, bedPos.z)) && world.getBlock(bedPos.x, bedPos.y, bedPos.z) !== -1) {
    bedPos = null;
    spawnPoint = essSpawn && online?.info.pack ? { ...essSpawn } : world.findSpawn();
    toast(t('toast.bedMissing'));
  }
  fallPeak = spawnPoint.y;
  const sp2 = online && !bw && !bedPos ? spreadSpawn(spawnPoint) : spawnPoint; // online: players do not pile up on one block
  if (online && !bw) invuln = 4; // a few seconds of spawn protection
  player.teleport(sp2.x, sp2.y + 0.2, sp2.z);
  player.vx = player.vy = player.vz = 0;
  player.flying = false;
  mode = 'play';
  show(null);
  $('hud').classList.remove('hidden');
  lockPointer();
  if (online?.info.pack && !bw) player.pitch = 0;
  if (online?.info.pack && !bw) essFx(t('ess.respawn'), bedPos ? '' : t('ess.respawnSub'), 'respawn');
}

// ------------------------------------------------------------------ world interaction
type Hit = NonNullable<ReturnType<World['raycast']>>;
let target: Hit | null = null;
const tmpDir = new THREE.Vector3();
const tmpPos = new THREE.Vector3();

function pickBlock() {
  if (!target || target.id >= 128) return;
  const i = inv.slots.findIndex((s, k) => k < 9 && s && s.id === target!.id);
  if (i >= 0) select(i);
  else if (gameMode === 'creative' && BLOCKS[target.id].placeable) { inv.slots[sel] = { id: target.id, count: 64 }; buildHotbar(); updateHand(); toast(itemName(target.id)); }
}

function spawnDrops(list: { id: number; count: number }[], x: number, y: number, z: number, toss = 1) {
  for (const d of list) {
    drops.spawn(d.id, d.count, x, y, z);
    if (toss !== 1) { const dd = drops.drops[drops.drops.length - 1]; if (dd) { dd.vx *= toss; dd.vz *= toss; dd.vy *= Math.max(0.5, toss); } }
  }
}

/** hurt a mob: the host does it for real, other players ask the host */
function damageMob(m: Mob, dmg: number, fromX: number, fromZ: number, dy = 0.6) {
  if (online && mobs.replica) {
    online.sendX('mh', { id: m.id, d: Math.round(dmg * 100) / 100, fx: Math.round(fromX * 10) / 10, fz: Math.round(fromZ * 10) / 10 }, 'host');
    mobs.hitFeedback(m, fromX, fromZ);
    return;
  }
  const list = mobs.damage(m, dmg, fromX, fromZ, mobCtx);
  // like Minecraft: animals and monsters drop their loot in survival and in creative
  spawnDrops(list, m.x, m.y + dy, m.z, 0.6);
}
function applyMobDamage(m: Mob, dmg: number, fromX: number, fromZ: number) { damageMob(m, dmg, fromX, fromZ); }

function emptyTile(x: number, y: number, z: number, id: number) {
  if (!world) return;
  const key = world.tileKey(x, y, z);
  const t = world.tiles.get(key);
  if (!t) return;
  if (gameMode === 'survival' && Array.isArray(t.slots)) for (const s of t.slots as (Stack | null)[]) if (s) drops.spawn(s.id, s.count, x + 0.5, y + 0.5, z + 0.5, s.dmg);
  if (t.type === 'term' && Array.isArray(t.it)) for (const s of t.it as (Stack | null)[]) if (s) drops.spawn(s.id, s.count, x + 0.5, y + 0.5, z + 0.5, s.dmg); // the goods come back out
  world.tiles.delete(key);
  online?.tileSet(key, null);
  void id;
}

// ---- signs
function shareSign(key: string, tile: SignTile) {
  if (!online) return;
  online.tileLock(key);
  online.tileSet(key, { ...tile });
  online.tileUnlock(key);
}
function openSignEditor(x: number, y: number, z: number) {
  if (!world || mode !== 'play') return;
  const key = world.tileKey(x, y, z);
  const cur = (world.tiles.get(key) as SignTile | undefined) ?? { type: 'sign', lines: ['', '', '', ''], rot: 0 };
  mode = 'inv';
  keys.clear(); player?.cancelJump();
  mouse.left = mouse.right = false;
  if (document.pointerLockElement) document.exitPointerLock();
  $('hud').classList.add('hidden');
  editSign(cur.lines ?? [], { title: t('sign.edit'), done: t('options.done') }, (lines) => {
    $('hud').classList.remove('hidden');
    if (world && isSign(world.getBlock(x, y, z))) {
      const tile: SignTile = { type: 'sign', lines, rot: cur.rot ?? 0 };
      world.tiles.set(key, tile);
      shareSign(key, tile);
    }
    mode = 'play';
    lockPointer();
  });
}

// ---- 1.1.2: payment terminal ("Касса")
let termKey: string | null = null;
function termUiOpen(open: () => void) {
  if (!world || mode !== 'play') return;
  mode = 'inv';
  keys.clear(); player?.cancelJump();
  mouse.left = mouse.right = false;
  if (document.pointerLockElement) document.exitPointerLock();
  open();
}
function termUiClosed() {
  termKey = null;
  if (mode === 'inv') { mode = 'play'; lockPointer(); }
}
function openTerm(x: number, y: number, z: number) {
  if (!world || !online || !isOfficial()) { toast(t('tm.onlyOff')); return; }
  if (!getAccount()) { toast(t('tm.login')); return; }
  const key = world.tileKey(x, y, z);
  termKey = key;
  online.onTerm = onTermMsg;
  online.termGet(key);
  // no answer (old connection / network): say so instead of doing nothing
  setTimeout(() => { if (termKey === key && !termOpen()) { termKey = null; toast(t('tm.noAnswer')); } }, 3500);
}
function onTermMsg(m: any) {
  if (!world || !online) return;
  if (m.t === 'tget') {
    if (m.k !== termKey) return;
    const key = String(m.k);
    if (!m.acc) { toast(t('tm.rejoin')); termKey = null; return; }
    if (m.own) {
      online.onLock = (k, ok, d) => {
        if (k !== key) return;
        if (!ok) { toast(t('net.inUse')); termKey = null; return; }
        if (!termKey) termKey = key;
        const tile: TermTile = d?.type === 'term' ? d : { ...emptyTerm(), on: getAccount()?.nick };
        termUiOpen(() => openTerminal(tile, true, {
          takeHeld: () => { const s = inv.slots[sel]; if (!s || s.id === I.TERM) return null; inv.slots[sel] = null; buildHotbar(); updateHand(); return { ...s }; },
          give: (s) => { const left = inv.add(s.id, s.count, s.dmg); if (left > 0) throwItem({ id: s.id, count: left, dmg: s.dmg }); buildHotbar(); updateHand(); },
          save: (dd) => { if (!online || !world) return; const out = { ...dd, type: 'term' as const }; world.tiles.set(key, out); online.tileSet(key, out); online.tileUnlock(key); },
          buy: () => {},
          closed: termUiClosed,
          balance: () => shopState?.bal ?? null,
        }));
      };
      online.tileLock(key);
      return;
    }
    if (!m.d) { toast(t('tm.notSet')); termKey = null; return; }
    const tile = m.d as TermTile;
    world.tiles.set(key, tile);
    termUiOpen(() => openTerminal(tile, false, {
      takeHeld: () => null, give: () => {}, save: () => {},
      buy: (i) => { const acc = getAccount(); if (!acc || !online) { termResult(false, t('tm.login')); return; } online.termBuy(key, i, tile.p, acc.token, 'b' + Date.now().toString(36)); },
      closed: termUiClosed,
      balance: () => shopState?.bal ?? null,
    }));
    return;
  }
  if (m.t === 'tbuy') {
    if (m.ok) {
      if (typeof m.bal === 'number') setBalance(m.bal);
      if (m.got && typeof m.got.id === 'number') { const left = inv.add(m.got.id, 1, m.got.dmg); if (left > 0) throwItem({ id: m.got.id, count: 1, dmg: m.got.dmg }); buildHotbar(); updateHand(); }
      sfx('pickup');
      termResult(true, '✔ ' + t('tm.done', { n: m.n, w: m.on ?? '' }) + (m.got ? ' · +' + itemName(m.got.id) : ''));
    } else termResult(false, '⚠ ' + (t('tm.err.' + m.error) !== 'tm.err.' + m.error ? t('tm.err.' + m.error) : t('tm.err.pay')));
    return;
  }
  if (m.t === 'tpaid') { toast('💸 ' + t('tm.paid', { n: m.by, m: m.n })); sfx('pickup'); void loadShop(); }
}

// ---- TV (TikTok)
function openTV(x: number, y: number, z: number) {
  if (!world || mode !== 'play') return;
  const key = world.tileKey(x, y, z);
  if (!world.tiles.get(key)) world.tiles.set(key, { type: 'tv', v: '' });
  mode = 'inv';
  keys.clear(); player?.cancelJump();
  mouse.left = mouse.right = false;
  if (document.pointerLockElement) document.exitPointerLock();
  $('hud').classList.add('hidden');
  tvs.open(key, accountNick() || '', () => {
    $('hud').classList.remove('hidden');
    if (mode === 'inv') { mode = 'play'; lockPointer(); }
  });
}

/** falling sand / gravel: settle instantly */
function settle(x: number, y: number, z: number) {
  if (!world) return;
  for (let yy = y; yy < CH; yy++) {
    const id = world.getBlock(x, yy, z);
    if (id !== B.SAND && id !== B.GRAVEL) break;
    let ty = yy;
    while (ty > 1 && !world.isSolid(x, ty - 1, z) && world.getBlock(x, ty - 1, z) !== -1) ty--;
    if (ty < yy) { world.setBlock(x, yy, z, B.AIR); world.setBlock(x, ty, z, id); }
  }
}

/** the other half of a bed / door disappears with this one */
function removePartner(x: number, y: number, z: number, id: number) {
  if (!world) return;
  if (isBed(id)) {
    const o = bedDir(id), sgn = bedHead(id) ? -1 : 1;
    const px = x + DIRX[o] * sgn, pz = z + DIRZ[o] * sgn;
    const pid = world.getBlock(px, y, pz);
    if (isBed(pid) && bedDir(pid) === o && bedHead(pid) !== bedHead(id)) world.setBlock(px, y, pz, B.AIR);
  } else if (isDoor(id)) {
    const py = doorTop(id) ? y - 1 : y + 1;
    const pid = world.getBlock(x, py, z);
    if (isDoor(pid) && doorSide(pid) === doorSide(id) && doorTop(pid) !== doorTop(id)) world.setBlock(x, py, z, B.AIR);
  }
}

function toggleDoor(x: number, y: number, z: number) {
  if (!world || !player) return;
  const id = world.getBlock(x, y, z);
  if (!isDoor(id)) return;
  const wasOpen = doorOpen(id) === 1;
  if (!wasOpen && (player.overlapsBlock(x, y, z) || player.overlapsBlock(x, y + 1, z) || player.overlapsBlock(x, y - 1, z))) { /* closing on yourself would trap you */
    const b = doorTop(id) ? y - 1 : y;
    if (player.overlapsBlock(x, b, z) || player.overlapsBlock(x, b + 1, z)) return;
  }
  world.setDoor(x, y, z, !wasOpen);
  sfx(wasOpen ? 'doorclose' : 'dooropen', x, y, z);
  swing = 1;
}

/** dry -> wet farmland once water is near (and back to dry when it dried up) */
function farmlandFor(x: number, y: number, z: number) {
  return world!.waterNear(x, y, z) ? B.FARMLAND_WET : B.FARMLAND;
}

function placeBed(px: number, py: number, pz: number): boolean {
  if (!world || !player) return false;
  const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
  const o = Math.abs(fx) > Math.abs(fz) ? (fx > 0 ? 0 : 1) : fz > 0 ? 2 : 3;
  const hx = px + DIRX[o], hz = pz + DIRZ[o];
  const free = (x: number, z: number) => {
    const c = world!.getBlock(x, py, z);
    return (c === B.AIR || c === B.TALLGRASS) && world!.isSolid(x, py - 1, z) && !player!.overlapsBlock(x, py, z);
  };
  if (!free(px, pz) || !free(hx, hz)) { toast(t('toast.bedRoom')); return false; }
  world.setBlock(px, py, pz, B.BED + o);
  world.setBlock(hx, py, hz, B.BED + 4 + o);
  return true;
}

function placeDoor(px: number, py: number, pz: number): boolean {
  if (!world || !player) return false;
  const c0 = world.getBlock(px, py, pz), c1 = world.getBlock(px, py + 1, pz);
  const ok = (c: number) => c === B.AIR || c === B.TALLGRASS;
  if (!ok(c0) || !ok(c1) || !world.isSolid(px, py - 1, pz)) return false;
  if (player.overlapsBlock(px, py, pz) || player.overlapsBlock(px, py + 1, pz)) return false;
  const dx = player.x - (px + 0.5), dz = player.z - (pz + 0.5);
  const side = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 0 : 1) : dz > 0 ? 2 : 3;
  world.setBlock(px, py, pz, B.DOOR + side);
  world.setBlock(px, py + 1, pz, B.DOOR + 8 + side);
  return true;
}

/** plants / torches / sugar cane pop off when their support disappears */
function checkSupport(x: number, y: number, z: number) {
  if (!world) return;
  for (let yy = y + 1; yy < CH; yy++) {
    const id = world.getBlock(x, yy, z);
    const below = world.getBlock(x, yy - 1, z);
    const plantOff = id > 0 && BLOCKS[id].shape === 'cross' && !(id >= B.TORCH_WALL && id < B.TORCH_WALL + 4) && !world.isSolid(x, yy - 1, z) && below !== B.SUGARCANE;
    const caneOff = id === B.SUGARCANE && below !== B.SUGARCANE && below !== B.SAND && below !== B.GRASS && below !== B.DIRT;
    const cactusOff = id === B.CACTUS && below !== B.CACTUS && below !== B.SAND;
    if (plantOff || caneOff || cactusOff) {
      world.setBlock(x, yy, z, B.AIR);
      if (gameMode === 'survival') spawnDrops(blockDrops(id, true), x + 0.5, yy + 0.4, z + 0.5, 0.4);
    } else break;
  }
  // wall torches hanging on the sides of this block fall off
  for (let sd = 0; sd < 4; sd++) {
    const tx = x - DIRX[sd], tz = z - DIRZ[sd];
    if (world.getBlock(tx, y, tz) === B.TORCH_WALL + sd) {
      world.setBlock(tx, y, tz, B.AIR);
      if (gameMode === 'survival') spawnDrops([{ id: B.TORCH, count: 1 }], tx + 0.5, y + 0.4, tz + 0.5, 0.3);
    }
  }
  const up = world.getBlock(x, y + 1, z);
  if ((isBed(up) || (isDoor(up) && !doorTop(up))) ) breakBlockAt(x, y + 1, z, true, false);
  settle(x, y + 1, z);
}

function breakBlockAt(x: number, y: number, z: number, harvested: boolean, fromPlayer = true) {
  if (!world) return;
  const id = world.getBlock(x, y, z);
  if (id <= 0 || id === B.BEDROCK) return;
  if (id === B.TERM && online) { // 1.1.2: only the owner can take a payment terminal down (the server checks it too)
    const tl = world.tiles.get(world.tileKey(x, y, z)) as TermTile | undefined;
    if (tl?.type === 'term' && tl.on && tl.on.toLowerCase() !== (getAccount()?.nick ?? '').toLowerCase()) { if (fromPlayer) toast(t('tm.notYours', { n: tl.on }) + ' · ' + t('tm.howPay')); return; }
  }
  if (!world.setBlock(x, y, z, B.AIR)) return;
  if (fromPlayer) { blockSfx('break', id, x, y, z); swing = 1; exh += 0.025; if (isTouch()) buzz(12); }
  removePartner(x, y, z, id);
  if (fromPlayer && BLOCKS[id]) particles.debris(x + 0.5, y + 0.5, z + 0.5, BLOCKS[id].shape === 'cross' ? BLOCKS[id].tiles[2] : faceTile(id, 4), 10);
  if (gameMode === 'survival' && !(bw && isBed(id))) spawnDrops(isBed(id) ? blockDrops(B.BED, true) : isDoor(id) ? [{ id: I.DOOR, count: 1 }] : blockDrops(id, harvested), x + 0.5, y + 0.5, z + 0.5, BLOCKS[id]?.shape === 'cross' || id === B.CACTUS ? 0.4 : 1);
  if (id === B.CHEST || id === B.FURNACE || isSign(id) || isTV(id) || id === B.TERM) emptyTile(x, y, z, id);
  if (isLog(id) && fromPlayer) scheduleDecay(x, y, z);
  checkSupport(x, y, z);
  return true;
}

// ------------------------------------------------------------------ leaf decay (leaves without a log nearby fall apart and drop sticks / apples)
const decay = new Map<string, { x: number; y: number; z: number; t: number }>();
function scheduleDecay(x: number, y: number, z: number) {
  if (!world) return;
  for (let dy = -3; dy <= 6; dy++)
    for (let dz = -5; dz <= 5; dz++)
      for (let dx = -5; dx <= 5; dx++) {
        if (!isLeaves(world.getBlock(x + dx, y + dy, z + dz))) continue;
        const k = `${x + dx},${y + dy},${z + dz}`;
        if (!decay.has(k)) decay.set(k, { x: x + dx, y: y + dy, z: z + dz, t: 8 + Math.random() * 50 }); // slow, one by one like Minecraft's random ticks
      }
}
/** is there a log within 6 steps (through leaves) of this leaf block? (Minecraft's leaf distance) */
function leafSupported(x: number, y: number, z: number): boolean {
  if (!world) return true;
  const seen = new Set<string>([`${x},${y},${z}`]);
  let front: [number, number, number][] = [[x, y, z]];
  for (let step = 0; step < 6 && front.length; step++) {
    const next: [number, number, number][] = [];
    for (const [cx, cy, cz] of front)
      for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        const nx = cx + dx, ny = cy + dy, nz = cz + dz, k = `${nx},${ny},${nz}`;
        if (seen.has(k)) continue;
        seen.add(k);
        const id = world.getBlock(nx, ny, nz);
        if (id < 0 || isLog(id)) return true;
        if (isLeaves(id)) next.push([nx, ny, nz]);
      }
    front = next;
  }
  return false;
}
function tickDecay(dt: number) {
  if (!world || !decay.size) return;
  let n = 0;
  for (const [k, d] of decay) {
    d.t -= dt;
    if (d.t > 0) continue;
    decay.delete(k);
    if (isLeaves(world.getBlock(d.x, d.y, d.z)) && !leafSupported(d.x, d.y, d.z)) {
      breakBlockAt(d.x, d.y, d.z, true, false);
      if (Math.random() < 0.25) particles.debris(d.x + 0.5, d.y + 0.5, d.z + 0.5, BLOCKS[B.LEAVES].tiles[2], 4);
    }
    if (++n > 3) break;
  }
}

/** seconds needed to mine, and whether the block will drop its item */
function mineInfo(id: number): { time: number; harvest: boolean } {
  const info = BLOCKS[id];
  if (!Number.isFinite(info.hardness)) return { time: Infinity, harvest: false };
  const tool = toolInfo(heldId());
  // shears: wool (and leaves) are cut almost instantly
  if (heldId() === I.SHEARS && ((id >= B.WOOL && id < B.WOOL + 15) || isLeaves(id))) return { time: 0.06, harvest: true };
  const right = !!tool && !!info.tool && tool.kind === info.tool;
  const harvest = info.tier === 0 || (right && tool!.tier >= info.tier);
  const speed = right ? tool!.speed : 1;
  return { time: (info.hardness * (harvest ? 1.5 : 5)) / speed, harvest };
}

const digMeter=$('dig-meter'), digFill=digMeter.querySelector('i')!;
let mining = { block: -1, item: -1, slot: -1, x: 0, y: 0, z: 0, p: 0, active: false };

function attackMob(hit: { mob: import('./mobs').Mob }) {
  if (!player) return;
  const ti = toolInfo(heldId());
  const dmg = ti ? ti.damage : 1;
  damageMob(hit.mob, dmg, player.x, player.z);
  swing = 1;
  exh += 0.3;
  sfx('hit');
  if (ti) wearTool(ti.kind === 'sword' ? 1 : 2);
}

function canPlaceAt(id: number, x: number, y: number, z: number): boolean {
  if (!world || bw?.pn) return false;
  if (id === B.TABLE && noCraftMode()) return bwWarn('bw.noCraft');
  const cur = world.getBlock(x, y, z);
  if (!(cur === B.AIR || isLiquid(cur) || cur === B.TALLGRASS)) return false;
  if (BLOCKS[id].solid && player!.overlapsBlock(x, y, z)) return false;
  if (BLOCKS[id].shape === 'cross') {
    const below = world.getBlock(x, y - 1, z);
    if (!world.isSolid(x, y - 1, z) && below !== B.SUGARCANE) return false;
    if (isLiquid(cur)) return false;
  }
  return true;
}

let doorLatch = false;
/** 1.1.2: sitting on a chair / sofa (block position); any move key, jump or Shift stands up */
let seat: { x: number; y: number; z: number; id: number } | null = null;
const seatH = (id: number) => (BLOCKS[id]?.solidH ?? 0.5);
function sitDown(x: number, y: number, z: number) {
  if (!world || !player || player.flying) return;
  const id = world.getBlock(x, y, z), o = seatFacing(id);
  if (o < 0 || world.isSolid(x, y + 1, z) || world.isSolid(x, y + 2, z)) return;
  seat = { x, y, z, id };
  player.x = x + 0.5; player.z = z + 0.5; player.y = y + seatH(id);
  player.vx = player.vy = player.vz = 0;
  player.yaw = Math.atan2(-DIRX[o], -DIRZ[o]);
  toast(t('seat.hint'));
}
/** food being eaten right now (null = not eating) */
let eating: { t: number; slot: number; id: number; latched: boolean; bite: number } | null = null;
let useFromTap = false;

/** 1.3.2: summoning effect for spawn eggs - coloured sparks, a rising ring, a poof and the mob's own voice */
const EGG_FX_COLORS: Record<string, [number, number, number]> = {
  pig: [1, 0.55, 0.7], cow: [0.95, 0.95, 0.9], sheep: [1, 1, 1], chicken: [1, 0.85, 0.35],
  zombie: [0.4, 0.85, 0.35], skeleton: [0.85, 0.85, 0.8], creeper: [0.35, 0.9, 0.3], villager: [0.7, 0.45, 0.25],
};
function spawnEggFx(type: string, x: number, y: number, z: number) {
  const c = EGG_FX_COLORS[type] || [1, 1, 1];
  try {
    particles.sparks(x, y + 0.9, z, c[0], c[1], c[2], 34, 3.5, 0.9, 0.12);
    particles.sparks(x, y + 0.3, z, 1, 1, 1, 14, 2, 0.6, 0.08);
    for (let k = 0; k < 16; k++) { // ring on the ground that flies outwards and up
      const a = (k / 16) * Math.PI * 2;
      particles.sparks(x + Math.cos(a) * 0.45, y + 0.1, z + Math.sin(a) * 0.45, c[0], c[1], c[2], 1, 1.4, 0.7, 0.1);
    }
    particles.explosion(x, y + 0.5, z, 0.18);
    sfx('poof', x, y, z);
    sfx(type === 'creeper' ? 'creeper_hurt' : type + '_say', x, y, z);
  } catch { /* effects never block the spawn */ }
}

/** a quick tap on the touch 'use' button (pressed and released between two frames) still counts once */
let useQueued = false, mineQueued = false;
const EAT_TIME = 1.6;
function updateEating(dt: number) {
  if (!eating) return;
  const st = inv.slots[eating.slot];
  if (mode !== 'play' || !player || sel !== eating.slot || !st || st.id !== eating.id || (!eating.latched && !mouse.right)) { eating = null; return; }
  eating.t += dt;
  const bite = Math.floor(eating.t / 0.8);
  if (bite > eating.bite && eating.t < EAT_TIME) { eating.bite = bite; sfx('eat'); }
  if (eating.t >= EAT_TIME) {
    const pts = FOOD[st.id] || 0;
    food = Math.min(20, food + pts);
    sat = Math.min(food, sat + pts * 0.6);
    if (gameMode === 'survival' && --st.count <= 0) inv.slots[eating.slot] = null;
    eating = null;
    buzz(15);
    buildHotbar(); updateHand();
    breakCd = 0.35;
  }
}

// 1.1.2: drinking (a drink in the hand or one standing on a block). Others see it as the 'd0'..'d4' emote.
let drinking: { t: number; k: number; slot: number; id: number; blk: [number, number, number] | null; latched: boolean } | null = null;
function startDrinking(k: number, blk: [number, number, number] | null) {
  if (drinking || !player) return;
  drinking = { t: 0, k, slot: sel, id: heldId(), blk, latched: isTouch() || useFromTap };
  remotes.driveSelf(true, accountNick() || 'Player', { x: player.x, y: player.y, z: player.z, yaw: player.yaw, pitch: player.pitch, sneak: false });
  if (remotes.me) remotes.me.emo = { k: ('d' + k) as EmoteKind, t: 0 };
  online?.sendX('emo', { e: 'd' + k });
}
function endDrinking(done: boolean) {
  if (!drinking) return;
  const me = remotes?.me;
  if (!done && me?.emo && /^d\d$/.test(me.emo.k)) stopEmote(true);
  drinking = null;
}
function updateDrinking(dt: number) {
  if (!drinking) return;
  const d = drinking;
  const st = inv.slots[d.slot];
  const lost = d.blk ? !world || !isMug(world.getBlock(d.blk[0], d.blk[1], d.blk[2])) : sel !== d.slot || !st || st.id !== d.id;
  if (mode !== 'play' || !player || lost || (!d.latched && !mouse.right)) { endDrinking(false); return; }
  const prev = d.t; d.t += dt;
  drinkSounds(d.t, prev);
  if (d.t >= DRINK_TIME) {
    food = Math.min(20, food + 3); sat = Math.min(food, sat + 2);
    if (d.blk) { world!.setBlock(d.blk[0], d.blk[1], d.blk[2], B.AIR); }
    else if (gameMode === 'survival' && st && --st.count <= 0) inv.slots[d.slot] = null;
    endDrinking(true);
    buzz(15); buildHotbar(); updateHand();
    breakCd = 0.4;
  }
}
/** other players drinking: their sips and gulps */
const remoteDrinks = new Map<string, number>();

/** 1.3.1: build a small decorated spruce; false when something is in the way */
function placeXmasTree(bx: number, by: number, bz: number): boolean {
  if (!world) return false;
  const plan = new Map<string, number>();
  const put = (dx: number, dy: number, dz: number, id: number) => plan.set(`${dx},${dy},${dz}`, id);
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (dx || dz) { put(dx, 1, dz, B.SPRUCE_LEAVES); put(dx, 2, dz, B.SPRUCE_LEAVES); }
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(dx, 3, dz, B.SPRUCE_LEAVES);
  put(0, 3, 0, B.SPRUCE_LEAVES); put(0, 4, 0, B.SPRUCE_LEAVES);
  for (let y = 0; y <= 2; y++) put(0, y, 0, B.SPRUCE_LOG);
  put(0, 5, 0, B.GOLD_BLOCK); // star on top
  put(1, 1, 0, B.WOOL + 4); put(-1, 2, 1, B.WOOL + 4); put(0, 3, 1, B.WOOL + 4); put(-1, 1, -1, B.WOOL + 4); // red ornaments
  const cells = [...plan].map(([k, id]) => { const [dx, dy, dz] = k.split(',').map(Number); return { x: bx + dx, y: by + dy, z: bz + dz, id }; });
  for (const c of cells) {
    const cur = world.getBlock(c.x, c.y, c.z);
    if (!(cur === B.AIR || BLOCKS[cur]?.shape === 'cross')) return false;
  }
  for (const c of cells) world.setBlock(c.x, c.y, c.z, c.id);
  blockSfx('place', B.SPRUCE_LEAVES, bx, by, bz);
  return true;
}

function useOnTarget(): boolean {
  if (bw && (bw.spec || bw.s?.ph !== 'play')) return false;
  if (bw && heldId() === B.BED) return false;
  if (!world || !player) return false;
  const st = heldStack();
  const sn = sneaking();
  if (target && !sn && isMug(target.id)) { // 1.1.2: drink the one standing there
    if (!doorLatch) { doorLatch = true; if (!isOfficial()) toast(t('drink.only')); else startDrinking((target.id - B.MUG) >> 2, [target.x, target.y, target.z]); }
    return true;
  }
  // 1.1.2: drinks - right click on the top of any block puts it there; Shift / air = drink it
  if (st && isDrink(st.id)) {
    if (!isOfficial()) { if (!doorLatch) { doorLatch = true; toast(t('drink.only')); } return true; }
    const k = st.id - I.DRINK;
    if (!sn && target && target.ny === 1 && target.id !== B.AIR && !isLiquid(target.id) && !isMug(target.id) && !isTorch(target.id)) {
      if (doorLatch) return true;
      const px = target.x, py = target.y + 1, pz = target.z, cur = world.getBlock(px, py, pz);
      if (cur !== B.AIR && cur !== B.TALLGRASS) { if (!drinking && !doorLatch) startDrinking(k, null); return true; }
      const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
      const o = Math.abs(fx) > Math.abs(fz) ? (fx > 0 ? 0 : 1) : (fz > 0 ? 2 : 3);
      if (!world.setBlock(px, py, pz, mugBlock(k, o))) return true;
      doorLatch = true;
      blockSfx('place', B.GLASS, px, py, pz);
      swing = 1;
      if (gameMode === 'survival' && --st.count <= 0) inv.slots[sel] = null;
      buildHotbar(); updateHand();
      return true;
    }
    if (!drinking && !doorLatch) startDrinking(k, null);
    return true;
  }
  if (target && !sn) {
    const id = target.id;
    if (id === B.TABLE) { if (noCraftMode()) { bwWarn('bw.noCraft'); return true; } openContainer({ kind: 'table' }); return true; }
    if (id === B.FURNACE) { openTileContainer('furnace', target.x, target.y, target.z); return true; }
    if (id === B.CHEST) { openTileContainer('chest', target.x, target.y, target.z); return true; }
    if (id === B.TERM) { if (!doorLatch) { doorLatch = true; openTerm(target.x, target.y, target.z); } return true; }
    if (seatFacing(id) >= 0) { if (!doorLatch) { doorLatch = true; sitDown(target.x, target.y, target.z); } return true; }
    // flint & steel lights TNT; with anything else you build on / next to it like on any block
    if (id === B.TNT && st && st.id === I.FLINT_STEEL) {
      world.setBlock(target.x, target.y, target.z, B.AIR);
      tnt.ignite(target.x, target.y, target.z);
      sfx('flint'); sfx('fuse', target.x, target.y, target.z);
      swing = 1;
      wearTool(1);
      return true;
    }
    if (id === B.TNT && !st) { toast(t('toast.tnt')); return true; }
    if (isBed(id)) { if (bw) return false; if (!doorLatch) { doorLatch = true; trySleep(target.x, target.y, target.z); } return true; }
    if (bw && id === B.BOOKSHELF) { if (!doorLatch) { doorLatch = true; openBwShop(true); } return true; }
    if (isDoor(id)) { if (!doorLatch) { doorLatch = true; toggleDoor(target.x, target.y, target.z); } return true; }
    if ((id === B.SPEAKER || id === B.SPEAKER_ON) && !sneaking()) { if (!doorLatch) { doorLatch = true; toggleSpeaker(target.x, target.y, target.z); } return true; }
    if (isSign(id) && !bw) { if (!doorLatch) { doorLatch = true; openSignEditor(target.x, target.y, target.z); } return true; }
    if (isTV(id) && !bw) { if (!doorLatch) { doorLatch = true; openTV(target.x, target.y, target.z); } return true; }
  }
  if (!st) return false;
  // 1.3.1: spawn eggs
  const egg = st.id - I.SPAWN_EGG;
  if (egg >= 0 && egg < SPAWN_EGG_MOBS.length) {
    if (!target || doorLatch || mobs.replica) return true;
    const bx = target.x + target.nx, by = target.y + target.ny, bz = target.z + target.nz;
    const cur = world.getBlock(bx, by, bz);
    const type: MobType = SPAWN_EGG_MOBS[egg];
    const freeCell = (c: number) => c === B.AIR || BLOCKS[c]?.shape === 'cross';
    // tall mobs (zombie, skeleton, creeper, villager) need two free cells; also never spawn inside the player
    const tall = type === 'zombie' || type === 'skeleton' || type === 'creeper' || type === 'villager';
    const px = player.x, py = player.y, pz = player.z;
    const inPlayer = Math.abs(px - (bx + 0.5)) < 0.8 && Math.abs(pz - (bz + 0.5)) < 0.8 && py > by - 1.8 && py < by + 2;
    if (!freeCell(cur) || (tall && !freeCell(world.getBlock(bx, by + 1, bz))) || inPlayer) { toast(t('toast.noRoom')); return true; }
    mobs.spawn(type, bx + 0.5, by, bz + 0.5);
    spawnEggFx(type, bx + 0.5, by, bz + 0.5);
    doorLatch = true;
    swing = 1;
    if (gameMode === 'survival' && --st.count <= 0) inv.slots[sel] = null;
    buildHotbar(); updateHand();
    return true;
  }
  // 1.3.1: Christmas tree
  if (st.id === I.XMAS_TREE) {
    if (doorLatch) return true;
    if (!target || target.ny !== 1) { toast(t('toast.treeGround')); return true; }
    if (!placeXmasTree(target.x, target.y + 1, target.z)) { toast(t('toast.noRoom')); return true; }
    doorLatch = true;
    swing = 1;
    if (gameMode === 'survival' && --st.count <= 0) inv.slots[sel] = null;
    buildHotbar(); updateHand();
    return true;
  }
  // hoe: grass / dirt -> farmland
  if (hoeTier(st.id) >= 0 && target) {
    const above = world.getBlock(target.x, target.y + 1, target.z);
    if ((target.id === B.GRASS || target.id === B.DIRT) && (above === B.AIR || above === B.TALLGRASS)) {
      if (above === B.TALLGRASS) world.setBlock(target.x, target.y + 1, target.z, B.AIR);
      world.setBlock(target.x, target.y, target.z, farmlandFor(target.x, target.y, target.z));
      blockSfx('dig', B.DIRT, target.x, target.y, target.z, 1.4);
      swing = 1;
      wearTool(1);
      return true;
    }
    return false;
  }
  // seeds on farmland
  if (st.id === I.SEEDS) {
    if (target && (target.id === B.FARMLAND || target.id === B.FARMLAND_WET) && target.ny === 1 && world.getBlock(target.x, target.y + 1, target.z) === B.AIR) {
      world.setBlock(target.x, target.y + 1, target.z, B.WHEAT);
      blockSfx('place', B.GRASS, target.x, target.y, target.z);
      swing = 1;
      if (gameMode === 'survival' && --st.count <= 0) inv.slots[sel] = null;
      buildHotbar(); updateHand();
      return true;
    }
    toast(t('toast.farmland'));
    return false;
  }
  if (st.id === I.FLINT_STEEL || st.id === I.BOW) return false;
  // food
  const foodPts = FOOD[st.id];
  if (foodPts) {
    if (food >= 20 && gameMode === 'survival') { toast(t('toast.notHungry')); return true; }
    // 1.0.1: eating takes time like in Minecraft (1.6 s): hold the button (desktop) / one tap keeps chewing (touch)
    if (!eating) { eating = { t: 0, slot: sel, id: st.id, latched: isTouch() || useFromTap, bite: 0 }; sfx('eat'); }
    return true;
  }
  // buckets
  if (st.id === I.BUCKET || st.id === I.WATER_BUCKET || st.id === I.LAVA_BUCKET) return useBucket(st);
  if (!target) return false;
  let px = target.x + target.nx, py = target.y + target.ny, pz = target.z + target.nz;
  // torch on the side of a block
  if (st.id === B.TORCH && target.ny === 0 && target.id !== B.TALLGRASS && world.isSolid(target.x, target.y, target.z) && BLOCKS[target.id].shape === 'cube') {
    const cur = world.getBlock(px, py, pz);
    if (!(cur === B.AIR || cur === B.TALLGRASS)) return false;
    const sd = target.nx === -1 ? 0 : target.nx === 1 ? 1 : target.nz === -1 ? 2 : 3; // direction from the torch to the wall
    if (!world.setBlock(px, py, pz, B.TORCH_WALL + sd)) return false;
    blockSfx('place', B.TORCH, px, py, pz);
    swing = 1;
    if (gameMode === 'survival' && --st.count <= 0) inv.slots[sel] = null;
    buildHotbar(); updateHand();
    return true;
  }
  if (target.id === B.TALLGRASS) { px = target.x; py = target.y; pz = target.z; }
  if (st.id === I.TV) {
    if (bw || doorLatch) return false;
    const cur = world.getBlock(px, py, pz);
    if (!(cur === B.AIR || cur === B.TALLGRASS || (isLiquid(cur) && !isSource(cur)))) return false;
    // the screen looks at the player
    const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
    const o = Math.abs(fx) > Math.abs(fz) ? (fx > 0 ? 0 : 1) : (fz > 0 ? 2 : 3);
    if (!world.setBlock(px, py, pz, B.TV + o)) return false;
    const key = world.tileKey(px, py, pz);
    const tile: TvTile = { type: 'tv', v: '' };
    world.tiles.set(key, tile);
    shareSign(key, tile as unknown as SignTile);
    doorLatch = true;
    blockSfx('place', B.IRON_BLOCK, px, py, pz);
    swing = 1;
    if (gameMode === 'survival' && --st.count <= 0) inv.slots[sel] = null;
    buildHotbar(); updateHand();
    toast(t('tv.placed'));
    return true;
  }
  if (st.id === I.SIGN) {
    if (bw || doorLatch) return false;
    const cur = world.getBlock(px, py, pz);
    if (!(cur === B.AIR || cur === B.TALLGRASS || (isLiquid(cur) && !isSource(cur)))) return false;
    let id: number = B.SIGN, rot = 0;
    if (target.ny === 0) id = B.WALL_SIGN + (target.nx === -1 ? 0 : target.nx === 1 ? 1 : target.nz === -1 ? 2 : 3); // direction of the wall
    else if (target.ny === 1) rot = Math.round(player.yaw / (Math.PI / 8)) & 15;
    else return false;
    if (!world.setBlock(px, py, pz, id)) return false;
    const key = world.tileKey(px, py, pz);
    const tile: SignTile = { type: 'sign', lines: ['', '', '', ''], rot };
    world.tiles.set(key, tile);
    shareSign(key, tile);
    doorLatch = true;
    blockSfx('place', B.PLANKS, px, py, pz);
    swing = 1;
    if (gameMode === 'survival' && --st.count <= 0) inv.slots[sel] = null;
    buildHotbar(); updateHand();
    openSignEditor(px, py, pz);
    return true;
  }
  if (st.id === B.BED || st.id === I.DOOR) {
    if (!(st.id === B.BED ? placeBed(px, py, pz) : placeDoor(px, py, pz))) return false;
    doorLatch = true;
    blockSfx('place', st.id === B.BED ? B.WOOL : B.PLANKS, px, py, pz);
    swing = 1;
    if (gameMode === 'survival' && --st.count <= 0) inv.slots[sel] = null;
    buildHotbar(); updateHand();
    return true;
  }
  if (st.id === I.TERM) { // 1.1.2: payment terminal - official server, signed in; it becomes yours
    if (doorLatch) return true;
    doorLatch = true;
    if (!(online && isOfficial() && getAccount())) { toast(t(getAccount() ? 'tm.onlyOff' : 'tm.login')); return true; }
    if (!canPlaceAt(B.TERM, px, py, pz) || !world.setBlock(px, py, pz, B.TERM)) return true;
    blockSfx('place', B.IRON_BLOCK, px, py, pz);
    swing = 1;
    if (gameMode === 'survival' && --st.count <= 0) inv.slots[sel] = null;
    buildHotbar(); updateHand();
    toast(t('tm.placed'));
    setTimeout(() => openTerm(px, py, pz), 150);
    return true;
  }
  if (isFurnItem(st.id)) { // 1.1.2: furniture / disco; chairs and sofas look at you
    const fb = FURN[st.id];
    const fx = Math.sin(player!.yaw), fz = Math.cos(player!.yaw);
    const o = Math.abs(fx) > Math.abs(fz) ? (fx > 0 ? 0 : 1) : (fz > 0 ? 2 : 3);
    const bid = fb === B.CHAIR || fb === B.SOFA ? fb + o : fb;
    if (!canPlaceAt(bid, px, py, pz) || !world.setBlock(px, py, pz, bid)) return false;
    blockSfx('place', fb === B.DFLOOR || fb === B.DISCO ? B.GLASS : fb === B.SOFA ? B.WOOL : fb === B.LAMP ? B.IRON_BLOCK : B.PLANKS, px, py, pz);
    swing = 1;
    if (gameMode === 'survival' && --st.count <= 0) inv.slots[sel] = null;
    buildHotbar(); updateHand();
    return true;
  }
  if (!isBlockItem(st.id)) return false;
  // place a block
  if (!canPlaceAt(st.id, px, py, pz)) return false;
  if (!world.setBlock(px, py, pz, st.id)) return false;
  blockSfx('place', st.id, px, py, pz);
  swing = 1;
  if (st.id === B.SAND || st.id === B.GRAVEL) settle(px, py, pz);
  if (gameMode === 'survival' && --st.count <= 0) inv.slots[sel] = null;
  buildHotbar();
  updateHand();
  return true;
}

/** empty bucket: scoop up a water / lava source; full bucket: pour it out */
function useBucket(st: Stack): boolean {
  if (!world || !player) return false;
  camera.getWorldDirection(tmpDir);
  tmpPos.copy(camera.position);
  const creative = gameMode === 'creative';
  const giveBack = (id: number) => {
    if (creative) return;
    if (st.count > 1) { st.count--; const left = inv.add(id, 1); if (left > 0) throwItem({ id, count: 1 }); }
    else inv.slots[sel] = { id, count: 1 };
  };
  if (st.id === I.BUCKET) {
    const hit = world.raycast(tmpPos, tmpDir, 5.5, true);
    if (!hit || !isSource(hit.id)) return false;
    world.setBlock(hit.x, hit.y, hit.z, B.AIR);
    sfx(isWater(hit.id) ? 'splash' : 'lava_pop', hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
    giveBack(hit.id === B.WATER ? I.WATER_BUCKET : I.LAVA_BUCKET);
    swing = 1;
    buildHotbar(); updateHand();
    return true;
  }
  if (!target) return false;
  let px = target.x + target.nx, py = target.y + target.ny, pz = target.z + target.nz;
  if (BLOCKS[target.id].shape === 'cross') { px = target.x; py = target.y; pz = target.z; }
  const cur = world.getBlock(px, py, pz);
  if (cur < 0 || !(cur === B.AIR || (cur > 0 && BLOCKS[cur].shape === 'cross') || (isLiquid(cur) && !isSource(cur)))) return false;
  if (cur > 0 && BLOCKS[cur].shape === 'cross' && gameMode === 'survival' && cur !== B.TALLGRASS) spawnDrops(blockDrops(cur, true), px + 0.5, py + 0.3, pz + 0.5, 0.3);
  const lava = st.id === I.LAVA_BUCKET;
  if (!world.setBlock(px, py, pz, lava ? B.LAVA : B.WATER)) return false;
  sfx(lava ? 'lava_pop' : 'splash', px + 0.5, py + 0.5, pz + 0.5);
  if (!creative) inv.slots[sel] = { id: I.BUCKET, count: 1 };
  swing = 1;
  buildHotbar(); updateHand();
  return true;
}

// ------------------------------------------------------------------ sleeping, trading, bow
function trySleep(x: number, y: number, z: number) {
  if (!player || !world || sleepT > 0) return;
  if (dn.daylight > 0.35) { toast(t('toast.sleepNight')); return; }
  const near = mobs.mobs.some((m) => m.spec.hostile && m.dead === 0 && Math.hypot(m.x - player!.x, m.z - player!.z) < 24 && Math.abs(m.y - player!.y) < 12);
  if (near) { toast(t('toast.sleepMonsters')); return; }
  const id = world.getBlock(x, y, z);
  if (!isBed(id)) return;
  const o = bedDir(id);
  const hx = bedHead(id) ? x : x + DIRX[o], hz = bedHead(id) ? z : z + DIRZ[o];
  bedPos = { x: hx, y, z: hz };
  spawnPoint = { x: hx + 0.5, y: y + 0.57, z: hz + 0.5 };
  // lie down on the bed, head on the pillow
  player.teleport(hx + 0.5 - DIRX[o] * 0.25, y + 9 / 16 + 0.001, hz + 0.5 - DIRZ[o] * 0.25);
  sleepT = 0.001;
  sfx('sleep');
  $('sleep').classList.add('on');
  online?.bed();
}

function tickSleep(dt: number) {
  if (sleepT <= 0) return;
  const prev = sleepT;
  sleepT += dt;
  if (online) { /* the server moves the clock once enough players are in bed */ }
  else if (prev < 1.3 && sleepT >= 1.3) {
    dn.set(0);
    mobs.igniteHostile();
    hp = Math.max(hp, Math.min(MAX_HP, hp + 6));
    saveGame();
    toast(t('toast.morning'));
  }
  if (sleepT >= 1.5) $('sleep').classList.remove('on');
  if (sleepT >= 2.6) sleepT = 0;
}

type Trade = { give: [number, number]; get: [number, number] };
const TRADES: Trade[][] = [
  [ // farmer
    { give: [I.WHEAT, 20], get: [I.GOLD_INGOT, 1] }, { give: [I.GOLD_INGOT, 1], get: [I.BREAD, 6] },
    { give: [I.GOLD_INGOT, 1], get: [I.SEEDS, 12] }, { give: [I.GOLD_INGOT, 2], get: [I.HOES + 2, 1] },
  ],
  [ // librarian
    { give: [I.COAL, 16], get: [I.GOLD_INGOT, 1] }, { give: [I.GOLD_INGOT, 2], get: [B.BOOKSHELF, 1] },
    { give: [I.GOLD_INGOT, 1], get: [B.GLASS, 6] }, { give: [I.GOLD_INGOT, 1], get: [B.TORCH, 8] },
  ],
  [ // blacksmith
    { give: [I.IRON_INGOT, 4], get: [I.GOLD_INGOT, 1] }, { give: [I.GOLD_INGOT, 4], get: [I.DIAMOND, 1] },
    { give: [I.GOLD_INGOT, 3], get: [I.TOOLS + 8, 1] }, { give: [I.GOLD_INGOT, 1], get: [I.ARROW, 12] },
  ],
];
let tradeMob: Mob | null = null;
function takeItems(id: number, n: number): boolean {
  if (inv.has(id) < n) return false;
  for (let i = 0; i < 36 && n > 0; i++) {
    const sl = inv.slots[i];
    if (sl && sl.id === id) { const k = Math.min(n, sl.count); sl.count -= k; n -= k; if (sl.count <= 0) inv.slots[i] = null; }
  }
  return true;
}
function tradeWith(m: Mob) {
  tradeMob = m;
  m.yaw = Math.atan2(player!.x - m.x, player!.z - m.z);
  mode = 'inv';
  if (document.pointerLockElement) document.exitPointerLock();
  keys.clear(); player?.cancelJump();
  mouse.left = mouse.right = false;
  show('trade');
  $('hud').classList.add('hidden');
  renderTrade();
  sfx('villager_trade', m.x, m.y, m.z);
}
function renderTrade() {
  if (!tradeMob) return;
  const offers = TRADES[tradeMob.prof % TRADES.length];
  const slot = (id: number, n: number) => `<div class="slot"><img src="${iconURL(id)}" /><b>${n}</b></div>`;
  $('trade').innerHTML = `<div class="tpanel"><h3>${t('trade.' + VILLAGER_PROFS[tradeMob.prof % 3])}</h3>` +
    offers.map((o, i) => `<div class="trow">${slot(o.give[0], o.give[1])}<span>&rarr;</span>${slot(o.get[0], o.get[1])}<span class="tname">${itemName(o.get[0])}</span><button data-i="${i}" ${inv.has(o.give[0]) >= o.give[1] || gameMode === 'creative' ? '' : 'disabled'}>${t('trade.btn')}</button></div>`).join('') +
    `<div class="dim">${t('trade.hint')}</div><button id="trade-x" class="btn">${t('trade.close')}</button></div>`;
  $('trade').querySelectorAll('button').forEach((bt) => bt.addEventListener('click', () => doTrade(Number((bt as HTMLElement).dataset.i))));
}
function doTrade(i: number) {
  if (!tradeMob || !player) return;
  const tr = TRADES[tradeMob.prof % TRADES.length][i];
  if (!tr) return;
  if (gameMode !== 'creative') {
    if (inv.has(tr.give[0]) < tr.give[1]) return;
    takeItems(tr.give[0], tr.give[1]);
  }
  const left = inv.add(tr.get[0], tr.get[1]);
  if (left > 0) drops.spawn(tr.get[0], left, player.x, player.y + 1, player.z);
  sfx('trade');
  buildHotbar(); updateHand();
  renderTrade();
}

// ---- fireballs (BedWars shop): fly straight, explode on the first block or player they touch
interface Fireball { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; mesh: THREE.Mesh; remote: boolean }
const fireballs: Fireball[] = [];
const fbGeo = new THREE.BoxGeometry(0.42, 0.42, 0.42);
const fbMat = new THREE.MeshBasicMaterial({ color: 0xff7a1a });
function spawnFireball(x: number, y: number, z: number, vx: number, vy: number, vz: number, remote: boolean) {
  if (fireballs.length > 40) return;
  const mesh = new THREE.Mesh(fbGeo, fbMat);
  mesh.position.set(x, y, z);
  scene.add(mesh);
  fireballs.push({ x, y, z, vx, vy, vz, t: 0, mesh, remote });
}
function clearFireballs() { for (const f of fireballs) scene.remove(f.mesh); fireballs.length = 0; }
function throwFireball() {
  if (!player || !world) return;
  if (gameMode !== 'creative' && !takeItems(I.FIREBALL, 1)) return;
  camera.getWorldDirection(tmpDir);
  const sp = 18, r2 = (v: number) => Math.round(v * 100) / 100;
  const x = camera.position.x + tmpDir.x * 0.9, y = camera.position.y + tmpDir.y * 0.9 - 0.1, z = camera.position.z + tmpDir.z * 0.9;
  spawnFireball(x, y, z, tmpDir.x * sp, tmpDir.y * sp, tmpDir.z * sp, false);
  online?.sendX('fb', { x: r2(x), y: r2(y), z: r2(z), vx: r2(tmpDir.x * sp), vy: r2(tmpDir.y * sp), vz: r2(tmpDir.z * sp) });
  sfx('bow');
  swing = 0.6;
  buildHotbar(); updateHand();
}
function updateFireballs(dt: number) {
  if (!world) return;
  const others = online ? remotes.targets() : [];
  for (let i = fireballs.length - 1; i >= 0; i--) {
    const f = fireballs[i];
    f.t += dt;
    let hit = false;
    for (let s = 0; s < 4 && !hit; s++) {
      f.x += (f.vx * dt) / 4; f.y += (f.vy * dt) / 4; f.z += (f.vz * dt) / 4;
      const id = world.getBlock(Math.floor(f.x), Math.floor(f.y), Math.floor(f.z));
      if (id > 0 && BLOCKS[id]?.solid) hit = true;
      if (!f.remote && f.t > 0.08) for (const o of others) if (o.alive && Math.hypot(o.x - f.x, o.y + 0.9 - f.y, o.z - f.z) < 1.1) hit = true;
    }
    f.mesh.position.set(f.x, f.y, f.z);
    f.mesh.rotation.x += dt * 6; f.mesh.rotation.y += dt * 4;
    if (Math.random() < 0.2) particles.explosion(f.x, f.y, f.z, 0.12);
    if (hit || f.t > 5 || f.y < 0) {
      scene.remove(f.mesh);
      fireballs.splice(i, 1);
      if (!f.remote) explode(f.x - f.vx * 0.02, f.y - f.vy * 0.02, f.z - f.vz * 0.02, 2.8, 10);
    }
  }
}
function fireBow() {
  const power = Math.min(1, bowT / 0.9);
  bowT = 0;
  if (power < 0.15 || !player) return;
  const creative = gameMode === 'creative';
  if (!creative && inv.has(I.ARROW) <= 0) { toast(t('toast.arrows')); return; }
  if (!creative) takeItems(I.ARROW, 1);
  camera.getWorldDirection(tmpDir);
  const sp = 10 + 26 * power;
  arrows.spawn(camera.position.x + tmpDir.x * 0.5, camera.position.y + tmpDir.y * 0.5 - 0.1, camera.position.z + tmpDir.z * 0.5, tmpDir.x * sp, tmpDir.y * sp, tmpDir.z * sp, true, 2 + 5 * power);
  sfx('bow');
  swing = 0.6;
  exh += 0.1;
  wearTool(1);
  buildHotbar(); updateHand();
}

/** online: tell the others which block we are digging (they see the cracks, hear the digging and see the arm move) */
let digSent = '', digSendT = 0;
function sendDig(x: number, y: number, z: number, s: number) {
  if (!online) return;
  const k = `${x},${y},${z},${s}`;
  if (k === digSent && digSendT < 0.8) return;
  if (digSendT < 0.15 && s >= 0 && digSent.startsWith(`${x},${y},${z},`)) return;
  digSent = k; digSendT = 0;
  online.sendX('dig', { x, y, z, s });
}
/** cracks of blocks other players are digging */
const remoteDig = new Map<string, { mesh: THREE.Mesh; tex: THREE.Texture; x: number; y: number; z: number; t: number; sndT: number }>();
function onRemoteDig(from: string, x: number, y: number, z: number, s: number) {
  if (!world) return;
  let e = remoteDig.get(from);
  if (s < 0 || !Number.isFinite(s)) { if (e) { scene.remove(e.mesh); e.tex.dispose(); (e.mesh.material as THREE.Material).dispose(); remoteDig.delete(from); } return; }
  if (!e) {
    const tex = crackTex.clone();
    tex.needsUpdate = true;
    const mesh = new THREE.Mesh(crackMesh.geometry, (crackMesh.material as THREE.MeshBasicMaterial).clone());
    (mesh.material as THREE.MeshBasicMaterial).map = tex;
    scene.add(mesh);
    e = { mesh, tex, x, y, z, t: 0, sndT: 0 };
    remoteDig.set(from, e);
  }
  e.x = x; e.y = y; e.z = z; e.t = 0;
  e.mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
  e.tex.offset.x = Math.max(0, Math.min(9, s | 0)) * 0.1;
  remotes.swing(from);
}
function tickRemoteDig(dt: number) {
  if (!world) return;
  for (const [id, e] of remoteDig) {
    e.t += dt; e.sndT -= dt;
    const bid = world.getBlock(e.x, e.y, e.z);
    if (e.t > 1 || bid <= 0) { onRemoteDig(id, 0, 0, 0, -1); continue; }
    e.mesh.visible = true;
    if (e.sndT <= 0) {
      e.sndT = 0.24;
      blockSfx('dig', bid, e.x, e.y, e.z);
      if (BLOCKS[bid] && Math.random() < 0.6) particles.debris(e.x + 0.5, e.y + 0.5, e.z + 0.5, BLOCKS[bid].shape === 'cross' ? BLOCKS[bid].tiles[2] : faceTile(bid, 4), 2);
    }
  }
}
/** a block changed by another player: break / place sound and debris like in Minecraft (rate-limited for explosions) */
let remoteFxBudget = 8;
function onRemoteBlock(x: number, y: number, z: number, id: number) {
  if (!world) return;
  const old = world.getBlock(x, y, z);
  world.applyRemote(x, y, z, id);
  if (!player || old === id || remoteFxBudget <= 0) return;
  if (Math.hypot(x + 0.5 - player.x, y + 0.5 - player.y, z + 0.5 - player.z) > 24) return;
  remoteFxBudget--;
  if (old > 0 && id === B.AIR && BLOCKS[old] && !isLiquid(old)) {
    blockSfx('break', old, x, y, z);
    particles.debris(x + 0.5, y + 0.5, z + 0.5, BLOCKS[old].shape === 'cross' ? BLOCKS[old].tiles[2] : faceTile(old, 4), 8);
  } else if (id > 0 && (old === B.AIR || isLiquid(old)) && BLOCKS[id] && !isLiquid(id)) blockSfx('place', id, x, y, z);
  else if (isDoor(old) && isDoor(id) && !doorTop(id) && doorOpen(old) !== doorOpen(id)) sfx(doorOpen(id) ? 'dooropen' : 'doorclose', x, y, z);
}

function actions(dt: number) {
  if (!world || !player) return;
  breakCd -= dt;
  digSendT += dt;
  remoteFxBudget = Math.min(8, remoteFxBudget + dt * 20);
  tickRemoteDig(dt);
  if (online && digSent && !(mining.active && (mouse.left || mineQueued))) { digSent = ''; online.sendX('dig', { s: -1 }); }
  updateEating(dt);
  updateDrinking(dt);
  const lmb = mouse.left || mineQueued, rmb = mouse.right || useQueued;
  mineQueued = useQueued = false;
  attackCd -= dt;
  crackMesh.visible = false;
  camera.getWorldDirection(tmpDir);
  tmpPos.copy(camera.position);

  if (bw && (bw.spec || bw.s?.ph !== 'play')) { mining.active = false; return; }
  if (bw?.sh) { mining.active = false; shUse(lmb, rmb); return; }
  // mobs in front of us?
  const mh = mobs.raycast(tmpPos, tmpDir, 3.6);
  const bd = target ? Math.hypot(target.x + 0.5 - tmpPos.x, target.y + 0.5 - tmpPos.y, target.z + 0.5 - tmpPos.z) - 0.55 : Infinity;
  const mobTarget = mh && mh.dist < bd ? mh : null;
  // BedWars: hit other players
  if (bw && lmb) {
    const ph = bwPlayerTarget(bd);
    if (ph) { mining.active = false; if (attackCd <= 0) { attackPlayer(ph.id); attackCd = 0.45; } return; }
  }
  if (bw && lmb && !mobTarget && target && !bwCanBreak(target.x, target.y, target.z, target.id)) { mining.active = false; return; }

  // fireball: right click throws it
  if (heldId() === I.FIREBALL) {
    if (rmb && breakCd <= 0) { breakCd = 0.5; throwFireball(); }
    if (!lmb) return;
  }
  // bow: hold right mouse to draw, release to shoot
  if (heldId() === I.BOW) {
    if (mouse.right) bowT = Math.min(1.2, bowT + dt);
    else if (bowT > 0) fireBow();
  } else bowT = 0;

  if (lmb && (mobTarget || target)) {
    if (mobTarget) {
      mining.active = false;
      if (attackCd <= 0) { attackMob(mobTarget); attackCd = 0.45; }
      return;
    }
    const t = target!;
    if (gameMode === 'creative') {
      if (breakCd <= 0) { breakBlockAt(t.x, t.y, t.z, true); breakCd = 0.2; }
    } else {
      const same = mining.active && mining.block === t.id && mining.item === heldId() && mining.slot === sel && mining.x === t.x && mining.y === t.y && mining.z === t.z;
      if(!same){digT=0;swing=1;}
      if (!same) mining = { block: t.id, item: heldId(), slot: sel, x: t.x, y: t.y, z: t.z, p: 0, active: true };
      const mi = mineInfo(t.id);
      if (Number.isFinite(mi.time)) {
        mining.p += mi.time <= 0 ? 1 : dt / mi.time;
        if (swing <= 0) swing = 1;
        digT -= dt;
        if (digT <= 0 && mining.p < 1) { digT = 0.24; blockSfx('dig', t.id, t.x, t.y, t.z); }
        if (mining.p >= 1) {
          const hardness = BLOCKS[t.id].hardness;
          const tool = toolInfo(mining.item);
          const shearing = mining.item === I.SHEARS && (isLeaves(t.id) || (t.id >= B.WOOL && t.id < B.WOOL + 15));
          const broken = world?.getBlock(t.x, t.y, t.z) === t.id && breakBlockAt(t.x, t.y, t.z, mi.harvest);
          if (broken && hardness > 0 && (tool || shearing) && sel === mining.slot && heldId() === mining.item)
            wearTool(tool?.kind === 'sword' ? 2 : 1);
          mining.active = false; mining.p = 0;
        } else {
          crackMesh.visible = true;
          crackMesh.position.set(t.x + 0.5, t.y + 0.5, t.z + 0.5);
          crackTex.offset.x = Math.min(9, Math.floor(mining.p * 10)) * 0.1;
          sendDig(t.x, t.y, t.z, Math.min(9, Math.floor(mining.p * 10)));
        }
      }
    }
    return;
  }
  mining.active = false;
  if (!mouse.right) doorLatch = false;
  if (rmb && breakCd <= 0 && heldId() !== I.BOW && heldId() !== I.FIREBALL && !eating && !drinking) {
    breakCd = 0.3;
    if (mobTarget && mobTarget.mob.type === 'villager') tradeWith(mobTarget.mob);
    else useOnTarget();
  }
}

// ------------------------------------------------------------------ explosions
function explode(x: number, y: number, z: number, R = 3.7, maxDmg = 22, remote = false) {
  if (!world || !player) return;
  sfx('explode', x, y, z);
  particles.explosion(x, y, z, R);
  if (online && !remote) online.sendX('boom', { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, z: Math.round(z * 100) / 100, r: R, dm: maxDmg });
  const cx = Math.floor(x), cy = Math.floor(y), cz = Math.floor(z);
  const removed: [number, number, number][] = [];
  const rr = Math.ceil(R);
  if (!remote) for (let dy = -rr; dy <= rr; dy++)
    for (let dz = -rr; dz <= rr; dz++)
      for (let dx = -rr; dx <= rr; dx++) {
        const d = Math.hypot(dx, dy, dz);
        if (d > R) continue;
        const bx = cx + dx, by = cy + dy, bz = cz + dz;
        const id = world.getBlock(bx, by, bz);
        if (id <= 0 || id === B.BEDROCK || isLiquid(id) || id === B.OBSIDIAN) continue;
        if (bw && id === B.GLASS) continue; // BedWars: blast-proof glass, like the original
        if (bw && (bw.prot.has(`${bx},${by},${bz}`) || (isBed(id) && !bwBedBlastable(bx, bz)))) continue; // BedWars: map blocks stay; enemy beds can be blown up
        if (d > R - 1 && Math.random() < 0.5) continue;
        if (id === B.TNT) { world.setBlock(bx, by, bz, B.AIR); tnt.ignite(bx, by, bz, 0.3 + Math.random() * 0.6); continue; }
        world.setBlock(bx, by, bz, B.AIR);
        if (isBed(id) || isDoor(id)) removePartner(bx, by, bz, id);
        if (id === B.CHEST || id === B.FURNACE || isSign(id) || isTV(id)) emptyTile(bx, by, bz, id);
        else if (gameMode === 'survival' && !(bw && isBed(id)) && Math.random() < 0.3) spawnDrops(blockDrops(id, true), bx + 0.5, by + 0.5, bz + 0.5);
        removed.push([bx, by, bz]);
        if (removed.length % 5 === 0 && BLOCKS[id]) particles.debris(bx + 0.5, by + 0.5, bz + 0.5, BLOCKS[id].shape === 'cross' ? BLOCKS[id].tiles[2] : faceTile(id, 4), 3);
      }
  for (const [bx, by, bz] of removed) checkSupport(bx, by, bz);
  // entities
  const reach = R * 2.16;
  // blocks that survived the blast shield whoever stands behind them (share of clear lines from the centre)
  const exposure = (tx: number, ty: number, tz: number, h: number) => {
    let clear = 0;
    for (const f of [0.15, 0.5, 0.9]) {
      const px2 = tx, py2 = ty + h * f, pz2 = tz;
      const dx = px2 - x, dy = py2 - y, dz = pz2 - z;
      const len = Math.hypot(dx, dy, dz);
      if (len < 0.5) { clear++; continue; }
      tmpPos.set(x, y, z); tmpDir.set(dx / len, dy / len, dz / len);
      if (!world!.raycast(tmpPos, tmpDir, len - 0.3)) clear++;
    }
    return clear / 3;
  };
  const dp = Math.hypot(player.x - x, player.y + 0.9 - y, player.z - z);
  if (dp < reach) {
    const ex = exposure(player.x, player.y, player.z, 1.8);
    if (ex > 0) hurt((1 - dp / reach) * maxDmg * ex, { fromX: x, fromZ: z });
  }
  if (!remote) for (const m of mobs.mobs.slice()) {
    if (m.gone) continue;
    const dm = Math.hypot(m.x - x, m.y + 0.5 - y, m.z - z);
    if (dm < reach) {
      const ex = exposure(m.x, m.y, m.z, m.spec.h);
      if (ex > 0) damageMob(m, (1 - dm / reach) * maxDmg * ex, x, z, 0.5);
    }
  }
  if (dp < 20) shakeT = 0.5 * (1 - dp / 20);
}

// ------------------------------------------------------------------ furnaces
function tickFurnaces(dt: number) {
  if (!world) return;
  for (const t of world.tiles.values()) tickFurnace(t, dt);
}
function tickFurnace(t: any, dt: number) {
  {
    if (t.type !== 'furnace') return;
    const inp = t.slots[0] as Stack | null, fuel = t.slots[1] as Stack | null, out = t.slots[2] as Stack | null;
    const res = inp ? smeltResult(inp.id) : null;
    const can = !!res && (!out || (out.id === res.id && out.count + res.count <= maxStack(out.id)));
    if (t.burn > 0) t.burn = Math.max(0, t.burn - dt);
    if (can && t.burn <= 0 && fuel && fuelTime(fuel.id) > 0) {
      t.burn = t.burnMax = fuelTime(fuel.id);
      if (--fuel.count <= 0) t.slots[1] = null;
    }
    if (can && t.burn > 0) {
      t.cook += dt;
      if (t.cook >= SMELT_TIME) {
        t.cook = 0;
        if (out) out.count += res!.count; else t.slots[2] = { id: res!.id, count: res!.count };
        if (--inp!.count <= 0) t.slots[0] = null;
      }
    } else if (t.cook > 0) t.cook = Math.max(0, t.cook - dt * 2);
  }
}

// ------------------------------------------------------------------ simulation
const NOINPUT = { forward: 0, strafe: 0, jump: false, sneak: false, sprint: false };
const mobCtx: MobCtx = {
  px: 0, py: 0, pz: 0, tid: 'me', others: [], daylight: 1, bright: dn.bright, playerAlive: true,
  hurtPlayer: (d, x, z) => {
    if (online && mobCtx.tid !== 'me') online.sendX('hurt', { d, fx: Math.round(x * 10) / 10, fz: Math.round(z * 10) / 10 }, mobCtx.tid);
    else hurt(d, { fromX: x, fromZ: z });
  },
  sound: (n, x, y, z) => {
    sfx(n, x, y, z);
    if (online && online.isHost && online.players.size > 1) online.sendX('snd', { n, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, z: Math.round(z * 10) / 10 });
  },
  shootArrow: (x, y, z, vx, vy, vz) => arrows.spawn(x, y, z, vx, vy, vz, false, 3),
  explodeAt: (x, y, z, r) => explode(x, y, z, r, 20),
  flame: (x, y, z) => particles.fire(x, y, z),
};

function simulate(dt: number) {
  if (!world || !player) return;
  const p = player;
  const survival = gameMode === 'survival';
  const active = mode === 'play';
  if (active) {
    const fwd = Math.max(-1, Math.min(1, (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0) + touchAxis.f));
    const str = Math.max(-1, Math.min(1, (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0) + touchAxis.s));
    if (fwd <= 0) sprintLatch = false;
    const asleep = sleepT > 0;
    const canSprint = !survival || food > 6;
    if(!online)p.speedMul=(cheat.speed||1)*(!survival&&p.flying&&preciseFlight ? .35:1);
    if (seat && (fwd || str || keys.has('Space') || sneaking() || world.getBlock(seat.x, seat.y, seat.z) !== seat.id || Math.hypot(p.x - seat.x - 0.5, p.z - seat.z - 0.5) > 0.3)) {
      if (Math.hypot(p.x - seat.x - 0.5, p.z - seat.z - 0.5) <= 0.3 && !world.isSolid(seat.x, seat.y + 1, seat.z)) p.y = seat.y + 1.01;
      seat = null;
    }
    if (seat) { p.x = seat.x + 0.5; p.z = seat.z + 0.5; p.y = seat.y + seatH(seat.id); p.vx = p.vy = p.vz = 0; p.onGround = true; }
    else p.update(dt, { forward: asleep ? 0 : fwd, strafe: asleep ? 0 : str, jump: !asleep && keys.has('Space'), sneak: sneaking(), sprint: (sprintLatch || (settings.run && fwd > 0 && !sneaking())) && canSprint, autoJump: settings.jump });
    if (performance.now() - lastSaveAt > 10000) saveGame();
  } else if (mode === 'inv' || (online && mode === 'pause')) p.update(dt, NOINPUT); // online the body keeps falling behind the menu (it used to hang in the air over the void)
  setListener(p.x, p.y, p.z, p.yaw);

  // ---- footsteps, landing, splashes, cave ambience
  if (mode === 'play' && world) {
    const stepD = Math.hypot(p.x - stepX, p.z - stepZ);
    stepX = p.x; stepZ = p.z;
    const below = world.getBlock(Math.floor(p.x), Math.floor(p.y - 0.2), Math.floor(p.z));
    const sn = sneaking();
    if (p.onGround && !p.flying && sleepT <= 0 && !p.inWater) {
      if (!stepGround && airPeak - p.y > 1.2) blockSfx('step', below, undefined, undefined, undefined, Math.min(2.2, 1 + (airPeak - p.y) * 0.15));
      stepDist += stepD;
      if (stepDist > (sn ? 2.4 : 1.7)) { stepDist = 0; blockSfx('step', below, undefined, undefined, undefined, sn ? 0.4 : 1); }
      airPeak = p.y;
    } else {
      airPeak = Math.max(airPeak, p.y);
      if (p.inWater && !p.flying) {
        if (!wasWater && p.vy < -2) sfx('splash');
        stepDist += stepD;
        if (stepDist > 2.2) { stepDist = 0; sfx('step_water'); }
      }
    }
    stepGround = p.onGround; wasWater = p.inWater;
    if (world.columnTop(Math.floor(p.x), Math.floor(p.z)) > p.y + 8) {
      caveT -= dt;
      if (caveT <= 0) { caveT = 40 + Math.random() * 90; sfx('cave'); }
    } else caveT = Math.max(caveT, 20);
  }

  // ---- health
  invuln = Math.max(0, invuln - dt);
  // 1.1.1: a sudden jump up (teleport, void rescue, bed spawn) is not the start of a fall - no more deaths from a stale fall height
  // the developer cheat menu is open: nothing can hurt you while you choose (online the world keeps running behind the menu)
  if (mode === 'pause' && !cheatEl.classList.contains('hidden')) invuln = Math.max(invuln, 1);
  if (p.y - lastPy > 2.5) fallPeak = p.y;
  lastPy = p.y;
  if (survival && liveMode()) {
    if (p.inWater || p.flying) fallPeak = p.y;
    else if (p.onGround) {
      const d = fallPeak - p.y - 3;
      if (d > 0.5) hurt(Math.ceil(d), { armor: false, fall: true });
      fallPeak = p.y;
    } else fallPeak = Math.max(fallPeak, p.y);

    if (p.headInWater) {
      air -= dt;
      if (air <= 0) { air = 0; lavaT -= dt; if (lavaT <= 0) { hurt(2, { armor: false }); lavaT = 1; } }
    } else air = Math.min(15, air + dt * 5);
    if (p.inLava) { lavaT -= dt; if (lavaT <= 0) { hurt(4, { armor: false }); lavaT = 0.5; } }
    cactusT -= dt;
    if (cactusT <= 0) {
      for (const [ox, oz] of [[0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]])
        if (world.getBlock(Math.floor(p.x + ox), Math.floor(p.y + 0.5), Math.floor(p.z + oz)) === B.CACTUS) { hurt(1, { armor: false }); cactusT = 0.5; break; }
    }
    // ---- hunger
    const spd = Math.hypot(p.vx, p.vz);
    if (p.sprinting && p.onGround && spd > 1) exh += dt * 0.7;
    if (p.inWater && spd > 0.5) exh += dt * 0.15;
    if (wasGround && !p.onGround && p.vy > 5 && !p.inWater) exh += p.sprinting ? 0.8 : 0.2;
    wasGround = p.onGround;
    exh += dt * 0.012;
    while (exh >= 4) { exh -= 4; if (sat > 0) sat = Math.max(0, sat - 1); else food = Math.max(0, food - 1); }
    if(!online&&active){
      if(food>6)warnedFood=false;
      if(air>8)warnedAir=false;
      const warning=lowSupply(food,air,p.headInWater);
      if(warning==='air'&&!warnedAir){warnedAir=true;toast(soloText('Мало воздуха! Всплывайте','Low air! Swim up'));}
      if(warning==='food'&&!warnedFood){warnedFood=true;toast(soloText('Мало еды: спринт недоступен','Low food: sprint unavailable'));}
    }
    if (hp < MAX_HP && hp > 0 && food >= 18) {
      healT += dt;
      if (healT >= 4) { healT = 0; hp++; exh += 1.5; }
    } else healT = 0;
    if (food <= 0 && hp > 1) {
      starveT += dt;
      if (starveT >= 4) { starveT = 0; hurt(1, { armor: false }); }
    } else starveT = 0;
  } else { fallPeak = p.y; air = 15; }

  // ---- entities
  mobCtx.px = p.x; mobCtx.py = p.y; mobCtx.pz = p.z;
  mobCtx.daylight = dn.daylight;
  mobCtx.held = hp > 0 ? heldId() : 0;
  mobCtx.playerAlive = survival && hp > 0;
  mobCtx.others = online && !mobs.replica ? remotes.targets() : [];
  mobs.update(dt, mobCtx, mode === 'play' || mode === 'inv' || (!!online && mode === 'pause'));
  drops.voidY = bw ? 8 : -10;
  if (cheat.god && hp > 0) { hp = MAX_HP; food = Math.max(food, 20); air = 15; }
  drops.update(dt, world, p.x, p.y, p.z, mode === 'play' || mode === 'inv', (id, n, dmg) => inv.add(id, n, dmg), () => { sfx('pop'); buildHotbar(); updateHand(); });
  tnt.update(dt, (bx, by, bz) => explode(bx, by, bz));
  updateFireballs(dt);
  powerFx(dt);
  tickGlint(performance.now() / 1000);
  particles.update(dt, dn.bright);
  arrows.update(dt, world, mobs, { x: p.x, y: p.y, z: p.z, alive: survival && hp > 0 }, {
    mob: (m, a) => {
      damageMob(m, a.dmg, a.x - a.vx * 0.05, a.z - a.vz * 0.05);
      sfx('arrow_hit', m.x, m.y, m.z);
    },
    player: (a) => hurt(a.dmg + Math.random() * 1.5, { fromX: a.x - a.vx, fromZ: a.z - a.vz }),
    block: (x, y, z) => sfx('arrow_hit', x, y, z),
  });
  tickFurnaces(dt);
  if (fluids) { fluids.enabled = !online || online.isHost; fluids.update(dt); }
  tickDecay(dt);
  tickSleep(dt);
  if (mode === 'play' || mode === 'inv') {
    cropT -= dt;
    if (cropT <= 0) { cropT = 1; world.growCrops(p.x, p.z, 4); }
    villT -= dt;
    if (villT <= 0 && !mobs.replica) {
      villT = 3;
      const vs = world.villagesNear(p.x, p.z, 44);
      if (online) for (const o of mobCtx.others) for (const v of world.villagesNear(o.x, o.z, 44)) if (!vs.some((q) => q.cx === v.cx && q.cz === v.cz)) vs.push(v);
      mobs.villageTick(3, vs);
    }
  }
}

// ------------------------------------------------------------------ main loop
function villageInfo(): string {
  if (!world || !player) return '';
  const vs = world.villagesNear(player.x, player.z, 260);
  if (!vs.length) return t('dbg.noVillage') + '\n';
  vs.sort((a, b) => Math.hypot(a.cx - player!.x, a.cz - player!.z) - Math.hypot(b.cx - player!.x, b.cz - player!.z));
  const v = vs[0];
  return t('dbg.village', { x: v.cx, z: v.cz, d: Math.round(Math.hypot(v.cx - player.x, v.cz - player.z)) }) + '\n';
}
const debugEl = $('debug');
const fpsEl = $('fps');
let frames = 0, fpsT = 0, fpsVal = 0;
let last = performance.now();
let time = 0;
const cloudTint = new THREE.Color();

/** automatic performance: lower the render resolution while the frame rate is low, raise it back when it recovers */
function autoPerf() {
  if (!settings.autoPerf || mode !== 'play') return;
  const goal = settings.fpsCap > 0 ? Math.min(settings.fpsCap, 60) * 0.8 : 40;
  if (fpsVal < goal) { perfLow++; perfHigh = 0; } else if (fpsVal > goal + 12) { perfHigh++; perfLow = 0; } else { perfLow = perfHigh = 0; }
  if (perfLow >= 3) {
    perfLow = 0;
    // 1) shorter view distance (keeps the picture sharp), 2) only then a little lower resolution (never below 70 %)
    if (effRd() > Math.min(3, settings.rd)) { perfRdDrop++; setupFog(); }
    else if (dynRes > 0.7) { dynRes = Math.max(0.7, dynRes - 0.1); applyRes(); }
  } else if (perfHigh >= 8) {
    perfHigh = 0;
    if (dynRes < 1) { dynRes = Math.min(1, dynRes + 0.1); applyRes(); }
    else if (perfRdDrop > 0) { perfRdDrop--; setupFog(); }
  }
}

// ---- host statistics for the control panel (real numbers: frame rate, main-thread load, JS heap)
let stFrames = 0, stBusy = 0, stTime = 0;
let lastDrawn = 0;
let perfLow = 0, perfHigh = 0;
function frame(now: number) {
  // optional frame limit: phones stay cooler and keep a steady frame rate
  const titleFrame=mode==='title';
  const limit=menuLimit(settings.fpsCap,titleFrame,titleFrame&&($('title').classList.contains('hidden')||document.body.classList.contains('cm-overlay')));
  if (limit > 0 && now - lastDrawn < 1000 / limit - 2) { requestAnimationFrame(frame); return; }
  lastDrawn = now;
  const t0 = performance.now();
  frameBody(now);
  stBusy += performance.now() - t0;
}
function frameBody(now: number) {
  requestAnimationFrame(frame);
  if (ctxLost) return; // 1.1.2: nothing to draw until the browser gives the context back
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  time += dt;
  frames++;
  fpsT += dt;
  if (fpsT >= 0.5) { fpsVal = Math.round(frames / fpsT); frames = 0; fpsT = 0; autoPerf(); noteFps(fpsVal, mode === 'play'); }

  if (!world) return;
  const rd = effRd();

  if (mode === 'title' || (mode === 'loading' && !player)) {
    menuYaw += dt * 0.07;
  // 1.1.3: the Halloween dusk-sky hack is removed
    camera.position.copy(menuCenter);
    camera.rotation.set(-0.16, menuYaw, 0);
    world.update(menuCenter.x, menuCenter.z, Math.min(rd, 8), 4, 6);
    hand.visible = false;
    arm.visible = false;
    selBox.visible = false;
  } else if (player) {
    if (mode === 'loading') {
      world.update(player.x, player.z, rd, 30, 40);
      const [done, total] = world.progress(loadTarget);
      $('bar-fill').style.width = `${Math.round((done / Math.max(1, total)) * 100)}%`;
      if (done >= total && total > 0) enterPlay();
    } else {
      world.update(player.x, player.z, rd, perf.lite ? 2 : 3, perf.lite ? 3 : 5); // 1.3.2: weak-PC mode builds fewer chunks per frame
      // the mob host also keeps the land around the other players loaded
      if (online && !mobs.replica) { world.setAnchors(remotes.targets()); world.updateAnchors(2); }
      else if (world.anchors.length) world.setAnchors([]);
      if (mode === 'play' || mode === 'inv' || mode === 'dead' || (online && mode === 'pause')) simulate(mode === 'dead' ? 0 : dt);
      if (mode === 'dead') { particles.update(dt, dn.bright); mobs.update(dt, mobCtx, false); drops.update(dt, world, player.x, player.y, player.z, false, () => 0, () => {}); }
    }

    if (online && mode !== 'loading') {
      online.tick(dt, { x: player.x, y: player.y, z: player.z, yaw: player.yaw, pitch: player.pitch, sneak: sneaking() || !!seat, dead: mode === 'dead', creative: gameMode === 'creative' });
      online.equip(dt, mode === 'dead' ? 0 : heldId(), inv.armor.map((a) => a?.id ?? -1));
      if (swing > netSwingPrev + 0.25) online.swingArm();
      netSwingPrev = swing;
      netTick(dt);
      tileT = Math.max(0, tileT - dt);
      if (tileDirty) flushTile();
      dn.t = bw?.pn ? pnDayT() : bw ? (bw.hg ? (bw.hgT0 && bw.s?.hg ? ((performance.now() - bw.hgT0) / bw.s.hg.hour / 24) % 1 : 0) : 0.27) : online.dayFraction(DayNight.DAY_SECONDS);
      if (bw) bwFrame();
      remotes.frame(dt, dn.bright);
      voiceFrame(dt);
    }
    signs?.update(dt, world, dn.bright, player.x, player.z);
    furnFx?.update(dt, world, dn.bright, player.x, player.z, particles);

    // camera
    crouchEye+=((sneaking()&&!player.flying ? .15 : 0)-crouchEye)*(1-Math.exp(-22*dt));
    const snk=seat ? .5 : crouchEye;
    const deadDrop = mode === 'dead' ? 1.2 : sleepT > 0 ? 1.15 * Math.min(1, sleepT / 0.6, Math.max(0, (2.6 - sleepT) / 0.4)) : 0;
    camera.position.set(player.x, player.y + EYE - snk - deadDrop, player.z);
    if (shakeT > 0) {
      shakeT = Math.max(0, shakeT - dt);
      camera.position.x += (Math.random() - 0.5) * shakeT * 0.5;
      camera.position.y += (Math.random() - 0.5) * shakeT * 0.5;
    }
    camera.rotation.set(player.pitch, player.yaw, mode === 'dead' ? 0.6 : 0);
    const grCam = grS?.cine ? grCineCam(performance.now()) : false;
    if (bw?.sh) shFrame(dt);
    const targetFov = (settings.fov + (player.sprinting && shZoom > 0.99 ? 8 : 0) - (heldId() === I.BOW && bowT > 0 ? Math.min(1, bowT / 0.9) * 14 : 0)) * (bw?.sh ? shZoom : 1);
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 10);
      camera.updateProjectionMatrix();
    }

    // own avatar: visible in 2nd / 3rd person and during emotes
    {
      const vm = viewNow();
      remotes.driveSelf(mode !== 'dead' && !(bw?.spec) && (vm !== 0 || Object.keys(myCos()).length > 0), accountNick() || 'Player', { x: player.x, y: player.y, z: player.z, yaw: player.yaw, pitch: player.pitch, sneak: sneaking() });
      const me = remotes.me!;
      me.setFirstPerson(vm === 0);
      if (me.root.visible) {
        me.setHeld(heldId(), drops.mat);
        me.setArmor(inv.armor.map((a) => a?.id ?? -1));
        if (meSkinKey !== skinKeyNow()) { meSkinKey = skinKeyNow(); me.setSkin(hasCustomSkin() ? myTexture : null, mySkinOpts()); }
        if (swing > meSwingPrev + 0.25) me.swing = 1;
      }
      meSwingPrev = swing;
      if (me.emo && !emoteLocked(me.emo.k) && me.emo.t > 0.35 && (moveIntent() || mode !== 'play')) stopEmote(true);
      if (!online) remotes.frame(dt, dn.bright);
      $('crosshair').classList.toggle('hidden', vm === 1);
    }

    // target block
    if (mode === 'play') {
      camera.getWorldDirection(tmpDir);
      tmpPos.copy(camera.position);
      target = world.raycast(tmpPos, tmpDir, 5.5);
      actions(dt);
      if (target) { selBox.visible = true; const mg = isMug(target.id); selBox.position.set(target.x + 0.5, target.y + (mg ? 0.3 : 0.5), target.z + 0.5); selBox.scale.set(mg ? 0.4 : 1, mg ? 0.6 : 1, mg ? 0.4 : 1); }
      else selBox.visible = false;
    } else selBox.visible = false;
    const showDig=mode==='play'&&mining.active&&crackMesh.visible&&!!target;
    if(digMeter.hidden===showDig)digMeter.hidden=!showDig;
    if(showDig)digFill.style.transform=`scaleX(${Math.min(1,mining.p)})`;
    // view bobbing (after the aim raycast, so the crosshair target doesn't wobble)
    {
      const hd = Math.hypot(player.x - lastPX, player.z - lastPZ);
      lastPX = player.x; lastPZ = player.z;
      const walking = player.onGround && !player.flying && mode !== 'dead' && hd < 1;
      if (walking) walkDist += hd * 0.6;
      const tb = walking ? Math.min(0.1, (hd / Math.max(dt, 1e-3)) / 43) : 0;
      bobAmt += (tb*(isTouch()?0.58:0.82) - bobAmt) * (1-Math.exp(-14*dt));
      if (settings.bob && bobAmt > 0.002) {
        const fpi = walkDist * Math.PI;
        camera.translateX(Math.sin(fpi) * bobAmt * 0.5 * 0.6);
        camera.translateY(Math.abs(Math.cos(fpi) * bobAmt) * 0.6);
        camera.rotateZ((Math.sin(fpi) * bobAmt * 3 * Math.PI) / 180);
        camera.rotateX((-Math.abs(Math.cos(fpi - 0.2) * bobAmt) * 5 * Math.PI) / 180);
      }
    }

    // underwater / lava look
    const underW = player.headInWater;
    const underL = player.inLava && isLava(world.getBlock(Math.floor(player.x), Math.floor(player.y + EYE), Math.floor(player.z)));
    $('water').classList.toggle('hidden', !underW);
    $('lava').classList.toggle('hidden', !underL);
    const fog = scene.fog as THREE.Fog;
    if (underW || underL) {
      const fc = underL ? LAVA_FOG : WATER_FOG;
      (scene.background as THREE.Color).copy(fc).multiply(underL ? new THREE.Color(1, 1, 1) : dn.bright);
      fog.color.copy(scene.background as THREE.Color);
      fog.near = underL ? 0.1 : 0.5; fog.far = underL ? 3 : 24;
    } else {
      (scene.background as THREE.Color).copy(SKY);
      fog.color.copy(SKY);
      const far = rd * CS;
      fog.near = far * 0.55; fog.far = far - 2;
      if (bw?.pn) { fog.near = 5; fog.far = Math.min(fog.far, bw.pnDawn ? 60 : 30); } // Pumpkin Night: the village sinks in fog
      if (grS) { fog.near = grCam ? 4 : bw?.spec ? 8 : 2.5; fog.far = Math.min(far - 2, bw?.pnDawn ? 60 : grCam ? 30 : bw?.spec ? 42 : 19); } // Granny's Forest: thick fog
    }

    // hand (poses follow Minecraft's ItemRenderer: item at the lower right, tilted; arm coming in from the corner)
    const showHand = mode === 'play' && viewNow() === 0;
    if (heldId() !== handId) updateHand();
    const hasItem = heldId() !== 0;
    const shGun = !!bw?.sh && shc.gun.visible; // Shooter: the gun model replaces the hand + item
    hand.visible = showHand && hasItem && !grCam && !shGun && (!bw?.sh || (!shIsGun(heldId()) && heldId() !== I.GRENADE && heldId() !== I.MEDKIT));
    arm.visible = showHand && !grCam && !shGun && (!hasItem || hand.visible);
    armMesh.visible = !hasItem; // The pivot still supplies bob and use offsets to the item.
    fpVeinsTick(dt, arm.visible && armMesh.visible && myCos().arm === 'veins_emerald');
    swing = Math.max(0, swing - dt * 4);

    equipP = Math.min(1, equipP + dt * 5);
    {
      const k = 1 - Math.exp(-14 * dt);
      let dyaw = player.yaw - armYawLag; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
      armYawLag += dyaw * k; armPitchLag += (player.pitch - armPitchLag) * k;
    }
    const fpi = walkDist * Math.PI, bA = settings.bob ? bobAmt : 0;
    const lagX = ((player.pitch - armPitchLag) * 180) / Math.PI * 0.18, lagY = (Math.atan2(Math.sin(player.yaw - armYawLag), Math.cos(player.yaw - armYawLag)) * 180) / Math.PI * 0.18;
    const pr = 1 - swing; // swing progress 0..1
    swingProg = pr;
    const f10 = Math.sin(pr * Math.PI), f11 = Math.sin(Math.sqrt(pr) * Math.PI), f9 = Math.sin(pr * pr * Math.PI);
    const draw = heldId() === I.BOW ? Math.min(1, bowT / 0.9) : 0;
    if (arm.visible) {
      // Anchor the fist in camera space, then back out the shoulder along the arm axis.
      // When holding an item only the offset from the rest pose is used.
      const reach = Math.min(1, camera.aspect / 1.4);
      _ga.set(-0.43 * reach - 0.28 * f11, 0.56 - 0.35 * f9, -0.71).normalize();
      arm.quaternion.setFromUnitVectors(_down, _ga);
      arm.rotateY(0.36 - 0.45 * f11);
      arm.position.set((HOLD.ax - 0.33 * f11) * reach,
        HOLD.ay + 0.105 * Math.sin(Math.sqrt(pr) * 2 * Math.PI) - 0.055 * f9,
        HOLD.az - 0.22 * f10).addScaledVector(_ga, -0.75);
      _armRestPos.copy(arm.position);
      arm.position.x += Math.sin(fpi) * bA * 0.36 + Math.max(-0.045, Math.min(0.045, lagY * 0.006));
      const airTarget=player.flying||player.inWater||player.onGround?0:Math.max(-.037,Math.min(.037,-player.vy*.004));
      airHand+=(airTarget-airHand)*(1-Math.exp(-13*dt));
      if(settings.bob)arm.position.y+=airHand+Math.sin(time*2.2)*.005*(1-Math.min(1,bA*14))*(1-swing);
      arm.position.y += -Math.abs(Math.cos(fpi) * bA) * 0.48 - Math.max(-0.04, Math.min(0.04, lagX * 0.006));
      if (!hasItem) arm.position.y -= (1 - equipP) * 0.65;
      if (drinking) { // 1.1.2: the cup comes up to the mouth and tips, small gulps
        const dt0 = drinking.t, dp = Math.min(1, dt0 / 0.3) * (1 - ss01((dt0 - (DRINK_TIME - 0.25)) / 0.25));
        const g = Math.max(0, Math.sin(dt0 * 9)) * 0.02 * dp;
        arm.position.x += -0.34 * dp; arm.position.y += 0.2 * dp - g; arm.position.z += 0.08 * dp;
        arm.rotateX(0.55 * dp); arm.rotateZ(0.5 * dp);
      }
      if (hasItem) {
        // eating: the fist comes to the mouth and bobs; bow: pulled back while drawing
        const ep = eating ? Math.min(1, eating.t / 0.25) : 0;
        const ebob = eating ? Math.abs(Math.cos(eating.t * 14)) * 0.06 * ep : 0;
        arm.position.x += -0.2 * ep - draw * 0.12;
        arm.position.y += 0.1 * ep - ebob + draw * 0.05;
        arm.position.z += 0.05 * ep + draw * 0.15;
        if (ep) arm.rotateX(0.35 * ep);
        poseHand();
      }
    }

  }

  // day / night
  dn.update(soloClock(dt,!online&&mode==='pause'), camera.position);
  hwBats?.update(dt, camera.position.x, camera.position.y, camera.position.z, 1 - dn.daylight);
  {
    const underAny = !!player?.headInWater && mode !== 'title';
    SKY.copy(dn.sky);
    if(winterOn())SKY.lerp(frostSky,0.19*dn.daylight);
    lightU.uSky.value.copy(dn.bright);
    lightU.uTorch.value.setRGB(1, 0.84, 0.58).multiplyScalar(1 + Math.sin(time * 9.3) * 0.02 + Math.sin(time * 5.1) * 0.02);
    handMat.color.setRGB(0.5 + dn.bright.r * 0.5, 0.5 + dn.bright.g * 0.5, 0.5 + dn.bright.b * 0.5);
    drops.mat.color.copy(dn.bright);
    armMat.color.copy(handMat.color);
    if (!underAny && !player?.inLava) {
      (scene.background as THREE.Color).copy(SKY);
      (scene.fog as THREE.Fog).color.copy(SKY);
    }
  }

  // clouds (fixed in the world, flat, drifting with the wind)
  cloudTint.copy(dn.bright).multiplyScalar(0.97);
  clouds.update(dt, camera.position.x, camera.position.z, cloudTint, settings.clouds);

  // hud
  if (player && (mode === 'play' || mode === 'inv')) {
    const surv = gameMode === 'survival';
    $('bars').style.display = surv ? '' : 'none';
    hud.setHealth(hp);
    hud.setFood(food);
    hud.setArmor(inv.armorPoints());
    hud.setAir(air);
  }
  fpsEl.textContent = settings.fps && mode !== 'title' ? `${fpsVal} fps` : '';
  if (player && mode !== 'title' && !debugEl.classList.contains('hidden')) {
    const yawDeg = ((((-player.yaw * 180) / Math.PI) % 360) + 360) % 360;
    debugEl.textContent =
      `CubeMoor ${VERSION} (${fpsVal} fps)\n` +
      `XYZ: ${player.x.toFixed(2)} / ${player.y.toFixed(2)} / ${player.z.toFixed(2)}\n` +
      `Chunk: ${Math.floor(player.x / CS)}, ${Math.floor(player.z / CS)}   Facing: ${yawDeg.toFixed(0)}°\n` +
      `Chunks: ${world.chunks.size} loaded, ${world.meshedCount} meshed\n` +
      `Mobs: ${mobs.mobs.length}  Items: ${drops.drops.length}  HP: ${hp}  Food: ${food}\n` +
      villageInfo() +
      `Draw calls: ${renderer.info.render.calls}  Tris: ${renderer.info.render.triangles}\n` +
      `Seed: ${seedStr}  ${player.flying ? '[flying]' : ''}${player.inWater ? '[swimming]' : ''}`;
  }

  if (invUI.isOpen) invUI.tick(dt);
  tickBar();
  if (skinView && !$('skins').classList.contains('hidden')) skinView.update(dt, ptrX, ptrY);
  { // 1.1.1: Hard Dance music - my own dance, a dancer nearby, or the skins screen preview
    let lv = 0;
    if (skinView && !$('skins').classList.contains('hidden') && skinView.emoting === 'rave') lv = 0.8;
    if (player && mode !== 'title' && remotes) {
      if (remotes.me?.emo?.k === 'rave' && remotes.me.root.visible) lv = 1;
      else { const d = remotes.nearestEmote('rave', player.x, player.y, player.z); if (d < 28) lv = Math.max(lv, Math.min(1, (28 - d) / 18) * 0.75); }
    }
    raveMusic(lv, dt);
    { // 1.1.2: ULTRA music
      let lu = 0;
      if (skinView && !$('skins').classList.contains('hidden') && skinView.emoting === 'ultra') lu = 0.8;
      if (storeView && !$('shop').classList.contains('hidden') && storeView.emoting === 'ultra') lu = 0.7;
      if (player && mode !== 'title' && remotes) {
        if (remotes.me?.emo?.k === 'ultra' && remotes.me.root.visible) lu = 1;
        else { const d = remotes.nearestEmote('ultra', player.x, player.y, player.z); if (d < 30) lu = Math.max(lu, Math.min(1, (30 - d) / 18) * 0.8); }
      }
      ultraMusic(lu, dt);
    }
    // 1.1.1: speakers - loud near one, quieter (but still heard) anywhere in the world
    let sl = 0;
    if (player && world && mode !== 'title') {
      spScanT -= dt;
      if (spScanT <= 0) { spScanT = 1; speakers = scanSpeakers(); }
      let d = Infinity;
      for (const s of speakers) d = Math.min(d, Math.hypot(s[0] + 0.5 - player.x, s[1] + 0.5 - player.y, s[2] + 0.5 - player.z));
      if (d < Infinity) sl = d <= 10 ? 1 : Math.max(0.22, 1 - (d - 10) / 50);
    }
    speakerMusic(sl, dt, online ? online.serverNow : Date.now());
  }
  if (storeView && !$('shop').classList.contains('hidden')) storeTick(dt);
  if (profView && !$('profile').classList.contains('hidden')) profTick(dt);
  if (heroView && mode === 'title' && !$('title').classList.contains('hidden')) heroTick(dt);
  const tpv = player && mode !== 'title' && mode !== 'loading' ? viewNow() : 0;
  if (tpv) { _eyeP.copy(camera.position); _eyeQ.copy(camera.quaternion); placeViewCam(tpv); }
  holiday.draw(dt, camera, dn, world, mode==='title', mode==='play', !!player?.headInWater || !!player?.inLava);
  renderer.render(scene, camera);
  mugs?.update(dt, player && mode !== 'title' && mode !== 'loading' ? world : null, dn.bright, camera.position.x, camera.position.z);
  lightFx?.update(dt, player && mode !== 'title' && mode !== 'loading' ? world : null, dn.daylight, camera.position.x, camera.position.y, camera.position.z);
  for (const [id, t0] of remoteDrinks) {
    const p = remotes.posOf(id);
    if (!p || !p.emo || !/^d\d$/.test(p.emo) || t0 > DRINK_TIME + 0.2) { remoteDrinks.delete(id); continue; }
    remoteDrinks.set(id, t0 + dt); drinkSounds(t0 + dt, t0, p.x, p.y + 1.5, p.z);
  }
  if (tvs) { tvs.update(dt, player && mode !== 'title' && mode !== 'loading' ? world : null, dn.bright, camera, mode === 'play' || mode === 'inv'); tvs.render(camera); }
  if (tpv) { camera.position.copy(_eyeP); camera.quaternion.copy(_eyeQ); }
  if (arm.visible || (bw?.sh && shc.gun.visible)) {
    // first-person arm + item: own pass on layer 1 with a cleared depth buffer (never clips into walls)
    const bg = scene.background;
    scene.background = null;
    renderer.autoClear = false;
    renderer.clearDepth();
    camera.layers.set(1);
    // Keep the view model independent of world zoom. Restore before rendering anything else.
    const oldFov = camera.fov;
    if (arm.visible) { camera.fov = 70; camera.updateProjectionMatrix(); }
    renderer.render(scene, camera);
    if (arm.visible) { camera.fov = oldFov; camera.updateProjectionMatrix(); }
    camera.layers.set(0);
    renderer.autoClear = true;
    scene.background = bg;
  }
}

// ------------------------------------------------------------------ skins screen
let skinView: CharView | null = null;
let ptrX = window.innerWidth / 2, ptrY = window.innerHeight / 3;
window.addEventListener('pointermove', (e) => { ptrX = e.clientX; ptrY = e.clientY; });
function skinSeg(id: string, opts: [string, any][], key: 'model' | 'arms' | 'legs') {
  const el = $(id);
  el.replaceChildren();
  for (const [label, v] of opts) {
    const b = document.createElement('button');
    b.textContent = t(label);
    b.classList.toggle('on', skinState()[key] === v);
    b.onclick = () => { setSkinOption(key, v); refreshSkins(); };
    el.append(b);
  }
}
function refreshSkins() {
  const st = skinState();
  const own = hasOwnSkin();
  const o = $<HTMLButtonElement>('skin-own');
  o.disabled = !own;
  $('skin-orig').classList.toggle('on', !(own && st.useOwn));
  o.classList.toggle('on', own && st.useOwn);
  drawFace($('skin-orig').querySelector('canvas')!, false);
  drawFace(o.querySelector('canvas')!, true);
  // developer accounts get their own hand-made skin
  const dv = $('skin-dev'), isDev = !!shopState?.dev;
  dv.classList.toggle('hidden', !isDev);
  if (isDev) {
    dv.classList.toggle('on', own && st.useOwn && st.img === devSkinURL());
    const c = dv.querySelector('canvas')!, g = c.getContext('2d')!, src = devSkinCanvas();
    g.imageSmoothingEnabled = false; g.clearRect(0, 0, 48, 48);
    g.drawImage(src, 8, 8, 8, 8, 0, 0, 48, 48); g.drawImage(src, 40, 8, 8, 8, 0, 0, 48, 48);
  }
  // 1.0.9: Halloween skins bought in the shop
  const hw = wornHwSkin();
  if (hw || (isDev && st.img === devSkinURL())) o.classList.remove('on');
  dv.parentElement!.querySelectorAll('.hws').forEach((e) => e.remove());
  for (const id of Object.keys(HW_SKINS)) {
    if (!shopState?.dev && !shopState?.own.includes(id)) continue;
    const b = document.createElement('button'); b.className = 'skin-card hws' + (hw === id ? ' on' : '');
    const c = document.createElement('canvas'); c.width = c.height = 48;
    const g = c.getContext('2d')!, src = hwSkinCanvas(id);
    g.imageSmoothingEnabled = false; g.drawImage(src, 8, 8, 8, 8, 0, 0, 48, 48); g.drawImage(src, 40, 8, 8, 8, 0, 0, 48, 48);
    const n = document.createElement('span'); n.textContent = t('shopi.' + id);
    b.append(c, n);
    b.onclick = async () => { const err = await wearHwSkin(id); if (err) skinMsg(err, 'err'); else { skinMsg('shop.skinOk', 'ok'); refreshSkins(); } };
    dv.after(b);
  }
  skinSeg('skin-model', [['skin.auto', 'auto'], ['skin.classic', 'classic'], ['skin.slim', 'slim']], 'model');
  skinSeg('skin-arms', [['skin.small', 0], ['skin.normal', 1], ['skin.big', 2]], 'arms');
  skinSeg('skin-legs', [['skin.small', 0], ['skin.normal', 1], ['skin.big', 2]], 'legs');
}
function skinMsg(key: string, cls = '') { const m = $('skin-msg'); m.textContent = t(key); m.className = 'skin-msg' + (cls ? ' ' + cls : ''); }
function openSkins() {
  if (!skinView) {
    skinView = new CharView();
    $('skin-view').append(skinView.canvas);
    new ResizeObserver(() => { const r = $('skin-view').getBoundingClientRect(); if (r.width > 1 && r.height > 1) skinView!.setSize(r.width, r.height); }).observe($('skin-view'));
  }
  skinView.setCos(myCos());
  show('skins');
  const r = $('skin-view').getBoundingClientRect();
  skinView.setSize(Math.max(1, r.width), Math.max(1, r.height));
  skinMsg('skin.hint');
  refreshSkins();
  syncHatCard();
}
onSkinChange(() => { if (!$('skins').classList.contains('hidden')) refreshSkins(); });
$('btn-skins-back').onclick = () => show('title');
// 1.3.2: the New Year hat (free, a switch in the skins screen)
function syncHatCard() {
  const b = $('skin-hat'), on = santaHatOn();
  b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
  $('skin-hat-l').textContent = getLang() === 'ru' ? 'Новогодняя шапка' : 'New Year hat';
  drawCosIcon('hat_santa', b.querySelector('canvas')!);
}
$('skin-hat').onclick = () => { setSantaHat(!santaHatOn()); syncHatCard(); skinView?.setCos(myCos()); sfx('click'); };
window.addEventListener('cubemoor-hat', () => { skinView?.setCos(myCos()); heroView?.setCos(myCos()); profView?.setCos(myCos()); });
$('skin-orig').onclick = () => { useSkin(false); refreshSkins(); };
$('skin-own').onclick = () => { useSkin(true); refreshSkins(); };
$('skin-dev').onclick = async () => {
  const err = await uploadSkin(await devSkinFile());
  if (err) skinMsg(err, 'err'); else { setSkinOption('model', 'classic'); skinMsg('skin.devOk', 'ok'); refreshSkins(); }
};
$('skin-upload').onclick = () => $<HTMLInputElement>('skin-file').click();
$<HTMLInputElement>('skin-file').onchange = async (e) => {
  const inp = e.target as HTMLInputElement;
  const f = inp.files?.[0];
  inp.value = '';
  if (!f) return;
  const err = await uploadSkin(f);
  if (err) skinMsg(err, 'err'); else { skinMsg('skin.ok', 'ok'); refreshSkins(); }
};

// ------------------------------------------------------------------ menu wiring
const SPLASH_COUNT = 16;
setThemeHook(() => { pickSplash(); try { syncHero(); } catch { /* menu not built yet */ } if (mode === 'title') dn.hw = isHalloween(); if (!$('shop').classList.contains('hidden')) renderStore(); });
function pickSplash() { $('splash').textContent = t('splash.' + ((Math.random() * SPLASH_COUNT) | 0)); fitSplash(); }
// 1.0.6: the yellow splash sits on the logo's top-right corner and is nudged back if it would leave the screen
function fitSplash() {
  const sp = $('splash'); sp.style.marginLeft = '';
  requestAnimationFrame(() => {
    const r = sp.getBoundingClientRect(); if (!r.width) return;
    let lim = innerWidth - 6;
    const m = document.querySelector('#title .tmenu')?.getBoundingClientRect();
    if (m && m.left > r.left && m.top < r.bottom && m.bottom > r.top) lim = Math.min(lim, m.left - 6); // landscape: the menu is on the right
    const ov = r.right - lim;
    if (ov > 0) sp.style.marginLeft = `-${Math.ceil(ov)}px`;
  });
}
window.addEventListener('resize', () => { if (!$('title').classList.contains('hidden')) fitSplash(); });

let optionsFrom: 'title' | 'pause' = 'title';
function openOptions(from: 'title' | 'pause') { optionsFrom = from; syncOptions(); syncAccount(); nickStatus(''); show('options'); }

function syncOptions() {
  for(const [id,profile] of Object.entries(iceProfiles)) {
    const match=Object.entries(profile).every(([k,v])=>settings[k as keyof Settings]===v);
    $('o-pre-'+id).setAttribute('aria-pressed',String(match));
  }
  for (const key of ['run','jump','invert','lefty'] as const) {
    const toggle=$('o-'+key);
    toggle.classList.toggle('on',settings[key]); toggle.setAttribute('role','switch');
    toggle.setAttribute('aria-checked',String(settings[key]));toggle.textContent=t(settings[key]?'options.on':'options.off');
  }
  document.querySelectorAll<HTMLElement>('#options .orow').forEach(row=>{
    const label=row.querySelector('span[data-i18n]')?.textContent;
    if(label) row.querySelectorAll('button.sw,input[type=range]').forEach(el=>el.setAttribute('aria-label',label));
  });
  document.querySelectorAll<HTMLButtonElement>('#o-view button').forEach((b) => b.classList.toggle('on', (Number(b.dataset.v) || 0) === (settings.view | 0)));
  ($('o-rd') as HTMLInputElement).value = String(settings.rd);
  ($('o-fov') as HTMLInputElement).value = String(settings.fov);
  ($('o-sens') as HTMLInputElement).value = String(settings.sens);
  ($('o-vol') as HTMLInputElement).value = String(settings.vol);
  $('o-rd-v').textContent = t('options.chunks', { count: settings.rd });
  $('o-fov-v').textContent = `${settings.fov}°`;
  $('o-sens-v').textContent = `${settings.sens}%`;
  $('o-vol-v').textContent = `${settings.vol}%`;
  $('o-clouds').textContent = settings.clouds ? t('options.on') : t('options.off');
  $('o-bob').textContent = settings.bob ? t('options.on') : t('options.off');
  document.querySelectorAll<HTMLElement>('#o-lang [data-lang]').forEach((b) => b.classList.toggle('active', b.dataset.lang === getLang()));
  $('o-fps').textContent = settings.fps ? t('options.on') : t('options.off');
  const onOff = (v: boolean) => (v ? t('options.on') : t('options.off'));
  for (const [id, key] of [['o-res', 'res'], ['o-music', 'music'], ['o-tsens', 'tsens'], ['o-tbtn', 'tbtn']] as const) {
    ($(id) as HTMLInputElement).value = String(settings[key]);
    $(id + '-v').textContent = `${settings[key]}%`;
  }
  $('o-fpscap').textContent = settings.fpsCap > 0 ? `${settings.fpsCap}` : t('opt.unlimited');
  $('o-autoperf').textContent = onOff(settings.autoPerf);
  $('o-tact').textContent = onOff(settings.tact);
  $('o-tpad').textContent = settings.tpad ? t('opt.tpad.dpad') : t('opt.tpad.stick');
  $('o-vibe').textContent = onOff(settings.vibe);
  $('o-afs').textContent = onOff(settings.afs);
  $('o-ping').textContent = onOff(settings.ping);
  const scOn = scareSetting() !== false;
  $('o-scare').textContent = onOff(scOn); $('o-scare').classList.toggle('on', scOn); $('o-scare').setAttribute('aria-checked', String(scOn)); $('o-scare').setAttribute('role', 'switch');
  $('o-fsnow').textContent = isFullscreen() ? t('opt.fsExit') : t('opt.fsEnter');
  // phone-style switches: the green/grey state comes from the setting, the text stays for screen readers
  for (const [id, v] of [['o-autoperf', settings.autoPerf], ['o-clouds', settings.clouds], ['o-fps', settings.fps], ['o-tact', settings.tact], ['o-bob', settings.bob], ['o-vibe', settings.vibe], ['o-afs', settings.afs], ['o-ping', settings.ping]] as const) {
    $(id).classList.toggle('on', v); $(id).setAttribute('aria-checked', String(v)); $(id).setAttribute('role', 'switch');
  }
  try { liteRefresh(); } catch { /* tab not built yet */ }
}
initLite({ settings, save: saveSettings, apply: () => { applySettings(); applyRes(); setupFog(); }, sync: () => syncOptions(), toast: (s) => toast(s) }); // 1.3.2: "Weak PC" tab
if (settings.lite) { applyRes(); setupFog(); }
// settings screen: tabs + −/+ steppers for every slider (easy to hit with a thumb)
$('btn-m-modes').onclick = () => openModes();
$('btn-modes-back').onclick = () => show('title');
document.querySelectorAll<HTMLElement>('#options [data-pix], #multi [data-pix], #modes [data-pix], #title [data-pix]').forEach((el) => { el.innerHTML = pix(el.dataset.pix!); });
document.querySelectorAll<HTMLButtonElement>('#options .otab').forEach((b) => {
  b.onclick = () => {
    document.querySelectorAll('#options .otab').forEach(x=>{x.classList.toggle('on',x===b); x.setAttribute('aria-pressed',String(x===b));});
    document.querySelectorAll<HTMLElement>('#options .opage').forEach((pg) => pg.classList.toggle('on', pg.dataset.page === b.dataset.tab));
    const body = document.querySelector('#options .opt-body'); if (body) body.scrollTop = 0;
  };
});
document.querySelectorAll<HTMLButtonElement>('#options .stp').forEach((b) => {
  let rep = 0, t0 = 0;
  const step = () => {
    const inp = $<HTMLInputElement>(b.dataset.for!);
    const st = parseFloat(inp.step) || 1, v = Math.min(parseFloat(inp.max), Math.max(parseFloat(inp.min), parseFloat(inp.value) + st * parseInt(b.dataset.d!)));
    if (String(v) === inp.value) return;
    inp.value = String(v);
    inp.dispatchEvent(new Event('input'));
  };
  const stop = () => { clearTimeout(t0); clearInterval(rep); };
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); step(); t0 = window.setTimeout(() => { rep = window.setInterval(step, 90); }, 380); });
  b.addEventListener('click',e=>{if(e.detail===0)step();});
  window.addEventListener('blur',stop); b.addEventListener('lostpointercapture',stop);
  b.addEventListener('pointerup', stop); b.addEventListener('pointerleave', stop); b.addEventListener('pointercancel', stop);
});
function buzz(ms: number) { if (settings.vibe) try { navigator.vibrate?.(ms); } catch { /* */ } }

function bindRange(id: string, key: 'rd' | 'fov' | 'sens' | 'vol' | 'res' | 'music' | 'tsens' | 'tbtn') {
  $<HTMLInputElement>(id).addEventListener('input', (e) => {
    settings[key] = parseInt((e.target as HTMLInputElement).value);
    saveSettings();
    syncOptions();
    applySettings(key);
  });
}
function applySettings(key?: string) {
  if (!key || key === 'rd' || key === 'fov') setupFog();
  setVolume(settings.vol / 100);
  setMusicVolume(settings.music / 100);
  if (!key || key === 'res') { dynRes = 1; applyRes(); }
  if (!key || key === 'rd') perfRdDrop = 0;
  if (!key || key === 'tbtn') refitTouch();
}
bindRange('o-rd', 'rd'); bindRange('o-fov', 'fov'); bindRange('o-sens', 'sens'); bindRange('o-vol', 'vol');
bindRange('o-res', 'res'); bindRange('o-music', 'music'); bindRange('o-tsens', 'tsens'); bindRange('o-tbtn', 'tbtn');
const FPS_CAPS = [0, 60, 45, 30];
$('o-fpscap').onclick = () => { settings.fpsCap = FPS_CAPS[(FPS_CAPS.indexOf(settings.fpsCap) + 1) % FPS_CAPS.length]; saveSettings(); syncOptions(); };
$('o-autoperf').onclick = () => { settings.autoPerf = !settings.autoPerf; if (!settings.autoPerf) { dynRes = 1; perfRdDrop = 0; applyRes(); setupFog(); } saveSettings(); syncOptions(); };
$('o-tact').onclick = () => { settings.tact = !settings.tact; saveSettings(); syncOptions(); };
$('o-bob').onclick = () => { settings.bob = !settings.bob; saveSettings(); syncOptions(); };
$('o-tpad').onclick = () => { settings.tpad = !settings.tpad; saveSettings(); syncOptions(); };
$('o-tlayout').onclick = () => openLayoutEditor(settings.tpad, { title: t('opt.tl.title'), save: t('opt.tl.save'), reset: t('opt.tl.reset'), cancel: t('opt.tl.cancel'), hint: t('opt.tl.hint'), size: t('opt.tl.size') });
$('o-vibe').onclick = () => { settings.vibe = !settings.vibe; saveSettings(); syncOptions(); buzz(30); };
$('o-afs').onclick = () => { settings.afs = !settings.afs; saveSettings(); syncOptions(); };
$('o-fsnow').onclick = () => { void (isFullscreen() ? exitFullscreen() : goFullscreen(isTouch())).then(() => setTimeout(syncOptions, 300)); };
document.addEventListener('fullscreenchange', () => { if (!$('options').classList.contains('hidden')) syncOptions(); });
// quick presets: phones get a short render distance, lower resolution, 30-60 fps and no clouds
for(const [id,profile] of Object.entries(iceProfiles)) $('o-pre-'+id).onclick=()=>{
  Object.assign(settings,profile);saveSettings();syncOptions();applySettings();toast(t('opt.applied'));
};
// 1.1.3: the "What's new" entry is gone from the classic menu (changelog screen kept for compatibility)
$('btn-updates-back').onclick = () => show('title');
$('o-scare').onclick = () => { setScare(scareSetting() === false); syncOptions(); };
$('o-clouds').onclick = () => { settings.clouds = !settings.clouds; saveSettings(); syncOptions(); };
$('o-fps').onclick = () => { settings.fps = !settings.fps; saveSettings(); syncOptions(); };
$('o-ping').onclick = () => { settings.ping = !settings.ping; saveSettings(); syncOptions(); updatePing(); };

function showSlotError(){
  $('save-info').textContent=soloText('Мир не читается. Проверьте хранилище браузера.','Cannot read world. Check browser storage.');
  $<HTMLButtonElement>('btn-continue').disabled=true;
  $<HTMLButtonElement>('btn-new').disabled=true;
}
function openWorldsScreen(){
  try{if(!readSlot(localStorage,newMode)){
    const other=newMode==='creative'?'survival':'creative';
    if(readSlot(localStorage,other))newMode=other;
  }}catch{/* selected slot stays available for inspection */}
  syncMode();show('worlds');
}
// 1.1.0: survival servers are open again
$('btn-sv-play').onclick = () => openMulti();
// a link ("Play on the server"): ?join=address:port
{
  const j = new URLSearchParams(location.search).get('join');
  const jm = j && /^([a-z0-9.-]{3,80}):(\d{2,5})$/i.exec(j.trim());
  if (jm) {
    history.replaceState(null, '', location.pathname);
    setTimeout(() => {
      if (mode !== 'title') return;
      mAddr.value = jm[1].toLowerCase(); mPort.value = jm[2];
      if (!getAccount()) { openAuth(t('auth.need')); return; }
      openMulti(); mAddr.value = jm[1].toLowerCase(); mPort.value = jm[2]; void joinFromForm();
    }, 900);
  }
}
$('btn-m-back').onclick = () => show('title');
// ------------------------------------------------------------------ 1.3.2: Online Beta - the one shared survival server
const OB_RU = { btn: 'Онлайн', title: 'Онлайн', desc: 'Стройте, исследуйте мир и выживайте вместе с друзьями. Ваши постройки сохраняются в общем мире.', play: 'Играть', nick: 'Ник', online: 'игроков онлайн', mode: 'Выживание', world: 'Общий мир', off: 'Сервер сейчас недоступен. Попробуйте позже.', need: 'Для онлайна нужен аккаунт: войдите или зарегистрируйтесь' };
const OB_EN = { btn: 'Online', title: 'Online', desc: 'Build, explore and survive with friends. Your builds stay in the shared world.', play: 'Play', nick: 'Nickname', online: 'players online', mode: 'Survival', world: 'Shared world', off: 'The server is not available right now. Try again later.', need: 'An account is needed to play online: sign in or sign up' };
const OB = () => (getLang() === 'ru' ? OB_RU : OB_EN);
function obTexts() {
  const o = OB();
  $('mc-online-l').textContent = o.btn; $('ob-title').textContent = o.title; $('ob-desc').textContent = o.desc;
  $('ob-play-l').textContent = o.play; $('ob-nl').textContent = o.online; $('ob-ml').textContent = o.mode; $('ob-wl').textContent = o.world; $('ob-nick-l').textContent = o.nick;
}
let obJoining = false;
let obRequest = 0;
let obHooks: JoinHooks | null = null;
let obSession: OnlineSession | null = null;
async function refreshServer() {
  if (document.hidden || obJoining || $('online').classList.contains('hidden')) return;
  const request = ++obRequest, start = performance.now();
  let timeout = 0;
  const info = await Promise.race([officialInfo().catch(() => null), new Promise<null>(resolve => {
    timeout = window.setTimeout(() => resolve(null), 8500);
  })]);
  clearTimeout(timeout);
  if (request !== obRequest || obJoining || document.hidden || $('online').classList.contains('hidden')) return;
  $('ob-n').textContent = info ? `${info.online}/${info.max}` : '?';
  $('ob-pill').textContent = info ? `● ${Math.round(performance.now() - start)} ms` : '● ?';
  $('ob-pill').className = 'sv-pill ' + (info ? 'on' : 'off');
  if (!info && !$('ob-status').textContent?.trim()) obStatus(OB().off, 'err');
  if (info && $('ob-status').textContent === OB().off) obStatus('');
}
const iceRefresh=$<HTMLButtonElement>('ice-refresh');
iceRefresh.onclick=async()=>{
  iceRefresh.disabled=true;
  try {await refreshServer();} finally {window.setTimeout(()=>iceRefresh.disabled=false,1200);}
};
setInterval(() => void refreshServer(), 20000);
window.addEventListener('online', () => void refreshServer());
document.addEventListener('visibilitychange', () => void refreshServer());
function obStatus(text: string, cls = '') { const e = $('ob-status'); e.textContent = text || '\u00a0'; e.className = 'dim ' + cls; }
async function openOnlineBeta() {
  if (!getAccount()) { authThen = () => void openOnlineBeta(); openAuth(OB().need); return; }
  syncNickLines(); obTexts(); obStatus('');
  $('ob-n').textContent = '…'; $('ob-pill').textContent = '●'; $('ob-pill').className = 'sv-pill on';
  show('online');
  await refreshServer();
}
function setOnlineBusy(busy:boolean){
  $<HTMLButtonElement>('ob-play').disabled=busy;
  $<HTMLButtonElement>('ob-games').disabled=busy;
  document.querySelector<HTMLButtonElement>('#online .ice-help')!.disabled=busy;
}
async function playOnlineBeta() {
  if (obJoining) return;
  const nick = accountNick();
  if (nick.length < 2) { openAuth(OB().need); return; }
  obRequest++; const hooks: JoinHooks = {}; obHooks = hooks;
  obJoining = true; setOnlineBusy(true); obStatus(t('net.connecting'));
  const gone = () => obHooks !== hooks || mode !== 'title' || $('online').classList.contains('hidden');
  try {
    const sess = await OnlineSession.join(OFFICIAL.addr, OFFICIAL.port, nick, hooks);
    if (gone()) { sess.dispose(); return; }
    obSession = sess;
    obStatus(t('net.loadingWorld'));
    const edits = await sess.loadEdits();
    if (gone()) { sess.dispose(); return; }
    localStorage.setItem('cubemoor.server', JSON.stringify({ addr: OFFICIAL.addr, port: OFFICIAL.port }));
    startGame('', false, { sess, edits });
  } catch (e) {
    if (obHooks !== hooks) return;
    obSession?.dispose();
    const code = e instanceof JoinFail ? e.code : 'network';
    obStatus(t('net.err.' + code), 'err');
  } finally { if (obHooks === hooks) { obHooks = null; obSession = null; obJoining = false; setOnlineBusy(false); } }
}
$('mc-online').onclick = () => void openOnlineBeta();
$('ob-play').onclick = () => void playOnlineBeta();
$('btn-online-back').onclick = () => {
  obRequest++; obHooks?.cancel?.(); obHooks = null; obSession?.dispose(); obSession = null;
  obJoining = false; setOnlineBusy(false);
  show('title');
};
obTexts();
setInterval(() => { try { obTexts(); } catch { /* */ } }, 2000); // follows a language switch

$('btn-m-done').onclick = () => { void joinFromForm(); };
for (const el of [mAddr, mPort]) el.addEventListener('keydown', (e) => { if (e.code === 'Enter') void joinFromForm(); });
$('btn-options').onclick = () => openOptions('title');
// 1.1.3: the Community (news from the developers) took the place of the Discord button
initCommunity({ auth: () => openAuth() });
initSeason({ auth: () => openAuth(), bal: (n) => setBalance(n) });
const keyActions:Record<string,string>={KeyW:'forward',KeyS:'back',KeyA:'left',KeyD:'right',Space:'leap',KeyE:'inv',KeyQ:'drop',F5:'camera'};
const canBind=(code:string)=>/^(Key[ACDEHIJKLNOPQSUWXYZ]|Arrow(Up|Down|Left|Right)|Space|F5)$/.test(code);
const actionIds=Object.keys(keyActions);
const assigned=(id:string)=>settings.bindings[id]||id;
if(!settings.bindings || typeof settings.bindings!=='object' || Array.isArray(settings.bindings) || actionIds.some(k=>!canBind(assigned(k))) || new Set(actionIds.map(assigned)).size!==actionIds.length) settings.bindings={};
function logicalKey(e:KeyboardEvent){
  // Touch controls already dispatch logical actions, not physical keys.
  if(!e.isTrusted) return e.code;
  return actionIds.find(k=>assigned(k)===e.code) ?? (actionIds.includes(e.code)?'Unbound':e.code);
}
let controlOrigin:'title'|'pause'|'options'='title', listening='';
const keyName=(key:string)=>key.replace(/^Key/,'').replace('ArrowUp','↑').replace('ArrowDown','↓').replace('ArrowLeft','←').replace('ArrowRight','→');
function paintKeys(message='ui.hint') {
  $('bind-tip').textContent=t(message);
  const grid=$('bind-grid'); grid.textContent='';
  for(const id of actionIds){
    const row=document.createElement('div'), label=document.createElement('span'), b=document.createElement('button');
    label.textContent=t('ui.'+keyActions[id]);b.className='btn small';b.dataset.action=id;
    b.textContent=listening===id?'› … ‹':keyName(assigned(id));b.setAttribute('aria-label',label.textContent+': '+b.textContent);
    b.classList.toggle('waiting',listening===id);
    b.onclick=()=>{listening=listening===id?'':id;paintKeys(listening?'ui.wait':'ui.hint');grid.querySelector<HTMLButtonElement>(`[data-action="${id}"]`)?.focus();};
    row.append(label,b);grid.append(row);
  }
  const name=(id:string)=>keyName(assigned(id));
  for(const [key,value] of Object.entries({move:['KeyW','KeyA','KeyS','KeyD'].map(name).join(' '),sprint:name('KeyW')+' ×2',jump:name('Space'),fly:name('Space')+' ×2 / F',inv:name('KeyE'),drop:name('KeyQ')})){
    const cell=document.querySelector(`#ctl-kb [data-i18n="ctl.${key}.k"]`);if(cell)cell.textContent=value;
  }
  const view=document.querySelector('#o-view')?.parentElement?.querySelector('span');if(view)view.textContent=t('opt.view').replace('F5',name('F5'));
}
function openControls(from:typeof controlOrigin){controlOrigin=from;listening='';paintKeys();show('controls');document.querySelector('#controls .panel')!.scrollTop=0;}
$('btn-controls').onclick=()=>openControls('title'); $('o-bind').onclick=()=>openControls('options');$('pause-controls').onclick=()=>openControls('pause');
$('btn-controls-back').onclick=()=>{listening='';show(controlOrigin);};
$('bind-reset').onclick=()=>{settings.bindings={};listening='';saveSettings();paintKeys();};
for(const k of ['run','jump','invert','lefty'] as const) $('o-'+k).onclick=()=>{settings[k]=!settings[k];saveSettings();syncOptions();if(k==='lefty')refitTouch();};
function menuInput(e:KeyboardEvent){
  const page=['controls','options','worlds','modes','pause','title'].find(id=>!$(id).classList.contains('hidden'));
  if(!page || e.ctrlKey || e.altKey || e.metaKey) return false;
  const top=document.elementFromPoint(innerWidth/2,innerHeight/2);
  if(top && !$(page).contains(top) && !top.contains($(page))) return false;
  if(page==='controls' && listening){
    e.preventDefault();if(e.repeat)return true;
    const id=listening;
    if(e.code!=='Escape'){
      if(!canBind(e.code)){ $('bind-tip').textContent=t('ui.unavailable');return true; }
      if(actionIds.some(k=>k!==id && assigned(k)===e.code)){ $('bind-tip').textContent=t('ui.busy');return true; }
      settings.bindings[id]=e.code;saveSettings();
    }
    listening='';paintKeys();document.querySelector<HTMLButtonElement>(`#bind-grid [data-action="${id}"]`)?.focus();return true;
  }
  if(e.code==='Escape' && page!=='pause' && page!=='title'){
    e.preventDefault();if(!e.repeat)$('btn-'+page+'-back').click();return true;
  }
  if(e.target instanceof HTMLElement && e.target.matches('input,textarea,select,[contenteditable=true]'))return false;
  if(['title','pause'].includes(page) && /^Arrow/.test(e.code)){
    const choices=Array.from($(page).querySelectorAll<HTMLButtonElement>('.mc-menu button:not(:disabled),.menu button:not(:disabled),.moor-edition button:not(:disabled)')).filter(b=>b.offsetWidth>0);
    if(!choices.length)return false;
    const n=choices.indexOf(document.activeElement as HTMLButtonElement),d=/Up|Left/.test(e.code)?-1:1;
    choices[n<0?0:(n+d+choices.length)%choices.length].focus();e.preventDefault();return true;
  }
  return false;
}
onLanguageChange(()=>paintKeys());paintKeys();

$('btn-worlds-back').onclick = () => show('title');
$('btn-options-back').onclick = () => {
  if (optionsFrom === 'title') show('title');
  else { syncTime(); show('pause'); }
};
function syncMode(){
  $('btn-mode').setAttribute('aria-pressed',String(newMode==='survival'));
  $('solo-creative').setAttribute('aria-pressed',String(newMode==='creative'));
  try{
    const data=readSlot(localStorage,newMode);
    $<HTMLButtonElement>('btn-continue').disabled=!data;
    $<HTMLButtonElement>('btn-new').disabled=false;
    $('save-info').textContent=data?`${t('worlds.saved',{seed:data.seed})} · XYZ: ${[data.p.x,data.p.y,data.p.z].map(Math.floor).join(' / ')}`:t('worlds.noSave');
  }catch{showSlotError();}
}
$('btn-mode').onclick=()=>{newMode='survival';syncMode();};
$('solo-creative').onclick=()=>{newMode='creative';syncMode();};
$('solo-speed').onclick=()=>{
  if(online||gameMode!=='creative'||mode!=='pause')return;
  preciseFlight=!preciseFlight;
  try{localStorage.setItem('cubemoor.precise',preciseFlight?'1':'0');}catch{/* session only */}
  syncSoloPause();
};
syncMode();
$('btn-new').onclick = () => startGame($<HTMLInputElement>('seed').value, false);
$('btn-continue').onclick = () => startGame('', true);
$('btn-fs').onclick = () => { if (isFullscreen()) void exitFullscreen(); else void goFullscreen(isTouch()); };
$('trade').addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('#trade-x')) closeInventory(); });
$('btn-resume').onclick = () => resumeGame();
const timeBtn = $('btn-time');
const syncTime = () => { syncSoloPause(); $('btn-cheat').classList.toggle('hidden', !isDevUser()); $('btn-quit').textContent = online ? t('net.disconnect') : t('pause.quit'); timeBtn.classList.toggle('hidden', gameMode !== 'creative' || !!online); timeBtn.textContent = t('pause.time', { phase: dn.phaseName(), clock: dn.clock() }); };
timeBtn.onclick = () => {
  if (gameMode !== 'creative') return;
  const k = dn.ticks;
  const next = [0, 6000, 12500, 18000].find((v) => v > k + 300);
  dn.set(next ?? 24000 + 0);
  syncTime();
};
// language switcher (i18next)
document.querySelectorAll<HTMLElement>('#o-lang [data-lang]').forEach((b) => {
  b.onclick = () => { void setLang(b.dataset.lang as 'en' | 'ru'); };
});
onLanguageChange(() => {

  syncOptions(); syncMode(); syncTime(); pickSplash();

});
applyStatic();
$('btn-pause-options').onclick = () => openOptions('pause');
$('btn-quit').onclick = ()=>{
  if(!online){
    clearTimeout(pauseSaveT);saveGame();
    if(saveFailed&&!window.confirm(soloText('Мир не сохранён. Выйти и потерять последние изменения?','World not saved. Leave and lose recent changes?')))return;
  }
  toTitle(!online);
};
$('btn-respawn').onclick = respawn;
$('btn-death-title').onclick = () => { hp = MAX_HP; toTitle(); };

// ------------------------------------------------------------------ 1.0.7: developer cheat menu
function openCheat() {
  if (!isDevUser() || !player) return;
  if (mode === 'play') openPause();
  if (mode !== 'pause') return;
  show('cheat'); renderCheat(); renderCheatItems();
}
function cheatToast(text: string) { toast(text); renderCheat(); }
function renderCheat() {
  const tg = $('ch-tg'); tg.replaceChildren();
  const tog = (on: boolean, label: string, fn: () => void) => { const b = document.createElement('button'); b.className = 'btn small ch-t' + (on ? ' on' : ''); b.textContent = (on ? '✔ ' : '') + label; b.onclick = fn; tg.append(b); };
  tog(cheat.god, '🛡 Бессмертие', () => { cheat.god = !cheat.god; cheatToast(cheat.god ? 'Бессмертие ВКЛ' : 'Бессмертие выкл'); });
  tog(cheat.fly, '🕊 Полёт', () => { cheat.fly = !cheat.fly; if (player) { player.flying = cheat.fly; fallPeak = player.y; } cheatToast(cheat.fly ? 'Полёт ВКЛ (F / двойной пробел)' : 'Полёт выкл'); });
  for (const k of [1, 2, 3, 5]) tog(cheat.speed === k, '⚡ x' + k, () => { cheat.speed = k; if (player) player.speedMul = k; cheatToast('Скорость x' + k); });
  const act = $('ch-act'); act.replaceChildren();
  const a = (label: string, fn: () => void, show = true) => { if (!show) return; const b = document.createElement('button'); b.className = 'btn small'; b.textContent = label; b.onclick = fn; act.append(b); };
  a('❤ Вылечить', () => { hp = MAX_HP; food = 20; sat = 5; air = 15; cheatToast('Здоровье и еда восстановлены'); });
  a('☀ День', () => { dn.set(1000); cheatToast('День'); }, !online);
  a('🌙 Ночь', () => { dn.set(14000); cheatToast('Ночь'); }, !online);
  a(gameMode === 'creative' ? '⛏ Выживание' : '🎨 Творческий', () => {
    gameMode = gameMode === 'creative' ? 'survival' : 'creative';
    if (gameMode === 'survival' && !cheat.fly && player) player.flying = false;
    buildHotbar(); cheatToast(gameMode === 'creative' ? 'Творческий режим' : 'Режим выживания');
  }, !online);
  a('⬆ Вверх +20', () => { if (player) { player.teleport(player.x, player.y + 20, player.z); player.flying = true; cheat.fly = true; } cheatToast('Телепорт вверх'); });
  a('🏠 На спавн', () => { if (player) player.teleport(spawnPoint.x, spawnPoint.y, spawnPoint.z); cheatToast('Телепорт на спавн'); }, !bw);
  a('💀 Убрать мобов', () => { mobs.clear(); cheatToast('Мобы убраны'); }, !online);
  a('🗡 Алмазный набор', () => {
    for (const id of [I.TOOLS + 15, I.TOOLS + 12, I.ARMOR + 12, I.ARMOR + 13, I.ARMOR + 14, I.ARMOR + 15]) inv.add(id, 1);
    inv.add(B.PLANKS, 64); inv.add(B.COBBLE, 64);
    buildHotbar(); updateHand(); cheatToast('Алмазный набор выдан');
  });
  a('🗑 Очистить инвентарь', () => { for (let i = 0; i < inv.slots.length; i++) inv.slots[i] = null; buildHotbar(); updateHand(); cheatToast('Инвентарь очищен'); });
}
let cheatList: number[] | null = null;
function renderCheatItems() {
  if (!cheatList) {
    cheatList = [];
    for (let i = 1; i < B.COUNT; i++) if (BLOCKS[i]?.placeable) cheatList.push(i);
    for (let i = 128; i < 512; i++) if (itemDef(i)) cheatList.push(i);
  }
  const q = $<HTMLInputElement>('ch-q').value.trim().toLowerCase();
  const grid = $('ch-items'); grid.replaceChildren();
  for (const id of cheatList) {
    const nm = itemName(id);
    if (q && !nm.toLowerCase().includes(q) && String(id) !== q) continue;
    const b = document.createElement('button'); b.className = 'ch-it'; b.title = nm;
    const im = document.createElement('img'); im.src = iconURL(id); im.alt = ''; b.append(im);
    const give = (n: number) => { const left = inv.add(id, n); buildHotbar(); updateHand(); toast(left >= n ? 'Инвентарь полон' : `+${n - left} ${nm}`); };
    b.onclick = () => give(maxStack(id));
    b.oncontextmenu = (e) => { e.preventDefault(); give(1); };
    let lp = 0; b.ontouchstart = () => { lp = window.setTimeout(() => { lp = -1; give(1); }, 500); };
    b.ontouchend = (e) => { if (lp === -1) e.preventDefault(); else clearTimeout(lp); };
    grid.append(b);
  }
}
$('ch-q').oninput = () => renderCheatItems();
$('ch-x').onclick = () => resumeGame();
$('btn-cheat').onclick = () => openCheat();
// ---- admin panel + maintenance / ban gate
const syncAdminBtn = () => $('t-admin').classList.toggle('hidden', !isDevUser());
initAdmin({ show: (id) => show(id), back: () => show('title') });
initGate({
  onBlock: () => { if (mode !== 'title') toTitle(); },
  openAuth: () => openAuth(),
  onChange: syncAdminBtn,
});
onShop(syncAdminBtn);

// ------------------------------------------------------------------ boot
async function boot() {
  await atlasReady;
  dawnStep(3);
  await new Promise<void>(done=>requestAnimationFrame(()=>done()));
  setAtlas(atlasImg);
  atlasTex = new THREE.Texture(atlasImg);
  atlasTex.magFilter = THREE.NearestFilter;
  // 1.0.1: tile-aware mipmaps (each 16px tile is shrunk on its own, so no colour bleeding between tiles):
  // no more sparkling / noisy far terrain on phones, and the GPU reads far less texture memory
  atlasTex.mipmaps = atlasMipmaps(atlasImg);
  atlasTex.minFilter = atlasTex.mipmaps.length > 1 ? THREE.NearestMipmapLinearFilter : THREE.NearestFilter;
  atlasTex.generateMipmaps = false;
  atlasTex.colorSpace = THREE.NoColorSpace;
  atlasTex.needsUpdate = true;
  solidMat = new THREE.MeshBasicMaterial({ map: atlasTex, vertexColors: true });
  cutMat = new THREE.MeshBasicMaterial({ map: atlasTex, vertexColors: true, alphaTest: 0.5 });
  waterMat = new THREE.MeshBasicMaterial({ map: atlasTex, vertexColors: true, transparent: true, opacity: 0.72, depthWrite: false });
  patchLit(solidMat);
  patchLit(cutMat);
  patchLit(waterMat);
  // Never average transparent neighbours into the opaque edges of the held model.
  const heldAtlas = new THREE.Texture(atlasImg);
  heldAtlas.magFilter = heldAtlas.minFilter = THREE.NearestFilter;
  heldAtlas.generateMipmaps = false;
  heldAtlas.needsUpdate = true;
  handMat = new THREE.MeshBasicMaterial({ map: heldAtlas, vertexColors: true, alphaTest: 0.5, fog: false, side: THREE.DoubleSide });
  hand.material = handMat;
  handGlint.material = glintMaterial(heldAtlas, false);
  camera.add(hand);
  camera.add(arm);
  for (const o of [hand, handGlint, armMesh]) o.layers.set(1);
  arrows = new ArrowManager(scene);
  particles = new Particles(scene);
  remotes = new RemotePlayers(scene);
  pnFx = new PnFx(scene);
  grFx = new GrFx(scene);
  shc = new ShClient({
    scene, camera, remotes,
    block: (x, y, z) => world?.getBlock(x, y, z) ?? 0,
    sparks: (x, y, z, r, g, b, n, sp, l, sz) => particles.sparks(x, y, z, r, g, b, n, sp, l, sz),
    sfx: (n, x, y, z) => sfx(n, x, y, z),
    send: (m) => online?.bwSend(m),
    sendX: (k, d) => online?.sendX(k, d),
    explode: (x, y, z) => explode(x, y, z, 3.4, 21),
    t: (k, v) => t(k, v),
  });
  particles.setAtlas(atlasImg);
  drops = new DropManager(scene, atlasTex);
  remotes.itemMat = drops.mat;
  signs = new SignRenderer(scene, atlasImg);
  tvs = new TvSystem(scene, renderer.domElement);
  mugs = new MugSystem(scene);
  lightFx = new LightFx(scene);
  tvs.share = (k, tile) => shareSign(k, tile as unknown as SignTile);
  furnFx = new FurnaceFX(scene, atlasImg, atlasTex);
  tnt = new TntManager(scene, atlasTex);
  clouds = new Clouds(scene);
  setupFog();
  buildHotbar();
  pickSplash();
  syncOptions();
  dawnStep(4);
  await new Promise<void>(done=>requestAnimationFrame(()=>done()));
  startMenuWorld();
  bootAuth();
  $("menu-loading").classList.add("hidden"); document.querySelector("#title .mc-menu")!.classList.remove("hidden");paintKeys();
  // ------------------------------------------------------------------ touch controls
initTouch({
  active: () => mode === 'play' && !!player,
  look: (dx, dy) => {
    if (mode !== 'play' || !player) return;
    const k = 0.0048 * Math.max(.7,Math.min(1.16,390/Math.max(1,Math.min(innerWidth,innerHeight)))) * (settings.tsens / 100) * shSens();
    player.yaw -= dx * k;
    player.pitch = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, player.pitch - dy * k));
  },
  emote: () => {}, // 1.1.3: emotes are removed from the game — the touch slot stays for layout compatibility
  move: (f, s, sp) => { touchAxis.f = f; touchAxis.s = s; if (sp !== undefined) sprintLatch = sp && f > 0; else if (f > 0.9 && Math.abs(s) < 0.6) sprintLatch = true; else if (f <= 0) sprintLatch = false; },
  key: (code, down) => { window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true })); },
  hold: (on) => {
    if (mode !== 'play') { mouse.left = mouse.right = false; return; }
    if (bw?.sh) return; // Shooter: holding the screen only looks around (the fire button shoots)
    if (on) breakCd = 0;
    if (on && heldId() === I.BOW) mouse.right = true;
    else if (on) {mouse.left = true;mineQueued=true;}
    else { mouse.left = false; mouse.right = false; }
  },
  tap: () => {
    if (mode !== 'play' || !player || !world) return;
    if (bw?.sh) { shTap = true; return; } // Shooter: a tap fires one shot
    camera.getWorldDirection(tmpDir);
    tmpPos.copy(camera.position);
    const mh = mobs.raycast(tmpPos, tmpDir, 3.6);
    const bd = target ? Math.hypot(target.x + 0.5 - tmpPos.x, target.y + 0.5 - tmpPos.y, target.z + 0.5 - tmpPos.z) - 0.55 : Infinity;
    const mt = mh && mh.dist < bd ? mh : null;
    if (bw) {
      if (bw.spec || bw.s?.ph !== 'play') return;
      const ph = bwPlayerTarget(bd);
      if (ph) { if (attackCd <= 0) { attackPlayer(ph.id); attackCd = 0.45; } return; }
    }
    if (mt && mt.mob.type === 'villager') { tradeWith(mt.mob); return; }
    if (mt) { if (attackCd <= 0) { attackMob(mt); attackCd = 0.45; } return; }
    if (heldId() === I.BOW) return;
    if (eating) return;
    breakCd = 0.3;
    useFromTap = true;
    try { useOnTarget(); } finally { useFromTap = false; }
  },
  select: (i) => select(i),
  pause: () => openPause(),
  chat: () => { if (chatOpen) closeChat(true); else openChat(); },
  flying: () => !!player?.flying,
  creative: () => canFly(),
  online: () => !!online,
  btn: (kind, down) => {
    if (mode !== 'play' || !player) { mouse.left = mouse.right = false; return; }
    if (kind === 'mine') { mouse.left = down; if (down) { breakCd = 0; mineQueued = true; } }
    else { mouse.right = down; if (down) { breakCd = 0; useQueued = true; } }
    if (down) buzz(8);
  },
  lefty:()=>settings.lefty,
  btnScale: () => settings.tbtn / 100,
  vibe: (ms) => buzz(ms),
  actions: () => settings.tact,
  dpad: () => settings.tpad,
  shop: () => openBwShop(false),
  bw: () => !!bw && !bw.spec && !bw.sh,
  sh: () => !!bw?.sh && !bw.spec,
  shAim: () => shAim,
  shBtn: (kind, down) => {
    if (mode !== 'play' || !player || !bw?.sh) { mouse.left = false; return; }
    if (kind === 'fire') { mouse.left = down; if (down) mineQueued = true; }
    else if (kind === 'aim' && down) shAim = !shAim;
    else if (kind === 'reload' && down) shc.reload(heldId());
    else if (kind === 'nade' && down) shNade();
    else if (kind === 'swap' && down) {
      const guns = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((i) => shIsGun(inv.slots[i]?.id ?? 0));
      if (guns.length) select(guns[(guns.indexOf(sel) + 1) % guns.length]);
    }
  },
});

requestAnimationFrame(frame);
initUpdates(()=>mode==='title'&&!$('title').classList.contains('hidden')&&!document.pointerLockElement);
requestAnimationFrame(()=>{(window as any).__cmReady=true;dawnStep(5)});
}
void boot().catch(err=>{dawnStep(0);console.error(err);});

// debug/test hook
if(import.meta.env.DEV) (window as any).__game = {
  HOLD, poseHand, remoteDig, set swing(v: number) { swing = v; }, set eatT(v: number) { eating = { t: v, slot: sel, id: heldId(), latched: true, bite: 99 }; },
  start: (seed: string) => startGame(seed, false),
  get mode() { return mode; },
  get online() { return online; },
  get remotes() { return remotes; },
  openMulti, joinFromForm, addChat, useOnTarget, get target() { return target; }, get bobAmt() { return bobAmt; },
  get player() { return player; },
  get world() { return world; },
  get mobs() { return mobs; },
  get drops() { return drops; },
  get tnt() { return tnt; },
  get arrows() { return arrows; },
  get food() { return food; },
  get bw() { return bw; },
  set food(v: number) { food = v; },
  get sat() { return sat; },
  set sat(v: number) { sat = v; },
  get sleepT() { return sleepT; },
  get bowT() { return bowT; },
  soundLog, soundStats, sfx, trySleep, tradeWith, fireBow, throwFireball, openBwShop, victoryFx, mineInfo, saveGame, camera, scene, HT,
  get fireballs() { return fireballs.length; },
  get gameMode() { return gameMode; },
  set gameMode(v: 'survival' | 'creative') { gameMode = v; buildHotbar(); },
  get hp() { return hp; },
  set hp(v: number) { hp = v; },
  settings, mouse, keys,
  look: (yaw: number, pitch: number) => { if (player) { player.yaw = yaw; player.pitch = pitch; } },
  forceLock: () => { if (mode === 'pause') { mode = 'play'; show(null); } },
  pause: () => openPause(),
  give: (id: number, n = 1) => { inv.add(id, n); buildHotbar(); updateHand(); },
  select,
  hurt, die, respawn, explode, damageMob,
  openContainer, closeInventory, openTileContainer,
  openInventory: () => openContainer({ kind: 'inv' }),
  inv, dn, invUI, renderer, iconURL,
};

// ------------------------------------------------------------------ accounts (register / log in / nickname)
function syncNickLines() {
  const n = accountNick() || '?';
  { const acc = getAccount(); if (awEnabled() && acc) markDev(acc.nick, !!acc.admin); } // the badge of the official developer account
  const dev = isDevNick(n);
  document.querySelectorAll('.my-nick').forEach((e) => { e.textContent = n; e.classList.toggle('dev', dev); e.prepend(...creatorEls(n, (c) => t('cr.' + c), 16)); if (isModNick(n)) e.prepend(modBadgeEl(t('mod.badge'), 16)); if (dev) e.prepend(devBadgeEl(t('dev.badge'), 16)); });
}
// my own badge: the shop answer (checked with my session token) says I am the developer
onShop(() => { const n = accountNick(); if (n && shopState?.dev) { markDev(n); syncNickLines(); } });
let authTab: 'reg' | 'in' = 'reg';
let gCred = ''; // Google ID token waiting for a nickname (new Google account)
let authBusy = false;
function authStatus(text: string, cls = '') { const el = $('au-status'); el.textContent = text || '\u00a0'; el.className = 'dim ' + cls; }
const authErr = (e: unknown) => t('auth.err.' + (e instanceof AuthError ? e.code : 'error'));
function clearAuthSecrets(){
  for(const id of ['au-pass','au-repeat']){const field=$<HTMLInputElement>(id);field.value='';field.type='password';}
  $('au-eye').textContent=t('auth.show');
}
function setAuthTab(tab: 'reg' | 'in') {
  const showRepeat=tab==='reg';
  for(const id of ['au-repeat','au-repeat-label'])$(id).classList.toggle('hidden',!showRepeat);
  $('au-repeat-label').textContent=getLang()==='ru'?'Повторите пароль':'Confirm password';
  $<HTMLInputElement>('au-repeat').disabled=!showRepeat;
  $<HTMLInputElement>('au-email').disabled=!showRepeat;
  clearAuthSecrets();
  authTab = tab; gCred = ''; gSb = '';
  $('au-tab-reg').classList.toggle('on', tab === 'reg'); $('au-tab-in').classList.toggle('on', tab === 'in');
  $('au-reg').classList.toggle('hidden', tab !== 'reg'); $('au-in').classList.toggle('hidden', tab !== 'in');
  $('au-pwrap').classList.remove('hidden'); $('au-gnick').classList.add('hidden');
  $('au-hint').classList.toggle('hidden', tab !== 'reg');
  $<HTMLInputElement>('au-pass').autocomplete = tab === 'reg' ? 'new-password' : 'current-password';
  $('au-go').textContent = t(tab === 'reg' ? 'auth.regGo' : 'auth.inGo');
  authStatus('');
}
let authThen: (() => void) | null = null;
function openAuth(msg = '') {
  if(document.querySelector('#cm-release[open]'))return;
  // 1.6.0: the Appwrite build has its own pop-up: only a nickname and a password
  if (awEnabled()) {
    openAuthPopup({msg,goOnline:!!authThen,onCancel:()=>{authThen=null;},onDone:authDone});
    return;
  }
  setAuthTab(getAccount() || localStorage.getItem('cubemoor.hadAcc') ? 'in' : 'reg');
  if (msg) authStatus(msg);
  $('au-skip').classList.toggle('hidden', !!getAccount() || !localStorage.getItem('cubemoor.authSkip'));
  show('auth');
}
function authDone(a: { nick: string }) {
  localStorage.setItem('cubemoor.hadAcc', '1'); localStorage.removeItem('cubemoor.authSkip');
  gCred = ''; gSb = '';
  syncNickLines(); syncAccount();
  show('title');
  toast(t('auth.welcome', { n: a.nick }));
  sfx('trade');clearAuthSecrets();const next=authThen;authThen=null;next?.();
}
async function authSubmit() {
  if (authBusy) return;
  const v = (id: string) => $<HTMLInputElement>(id).value.trim();
  const pass = $<HTMLInputElement>('au-pass').value;
  authBusy = true; $<HTMLButtonElement>('au-go').disabled = true; authStatus(t('auth.wait'));
  try {
    if (gCred || gSb) authDone(await googleLogin(gCred, v('au-gnick-in'), gSb || undefined));
    else if (authTab === 'reg') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v('au-email'))) throw new AuthError('email');
      if (!/^[A-Za-zА-Яа-яЁё0-9_]{3,16}$/.test(v('au-nick'))) throw new AuthError('nick');
      if (pass.length < 6) throw new AuthError('pass');
      const repeated=$<HTMLInputElement>('au-repeat');
      if(mismatch(true,pass,repeated.value)){authStatus(getLang()==='ru'?'Пароли не совпадают':'Passwords do not match','err');repeated.focus();return;}
      authDone(await accRegister(v('au-email'), v('au-nick'), pass));
    } else authDone(await accLogin(v('au-login'), pass));
  } catch (e) {
    authStatus(authErr(e), 'err');
    if (e instanceof AuthError && e.code === 'network') { localStorage.setItem('cubemoor.authSkip', '1'); $('au-skip').classList.remove('hidden'); }
    if (e instanceof AuthError && e.code === 'email_taken') { const em = v('au-email'); setAuthTab('in'); $<HTMLInputElement>('au-login').value = em; authStatus(authErr(e), 'err'); }
  } finally { authBusy = false; $<HTMLButtonElement>('au-go').disabled = false; }
}
let gSb = ''; // Supabase access token after "Sign in with Google" there
// 1.1.3: the Google credential callback is gone together with the registration UI
let gReady = false;
let authCfg: AuthCfg | null = null;
let sbGoogle = false;
// 1.1.3: Google sign-in setup removed together with the registration UI
$('au-tab-reg').onclick=()=>{if(!authBusy&&authTab!=='reg')setAuthTab('reg');};
$('au-tab-in').onclick=()=>{if(!authBusy&&authTab!=='in')setAuthTab('in');};
$('au-form').addEventListener('submit', (e) => { e.preventDefault(); void authSubmit(); });
$('au-eye').onclick = () => { const p = $<HTMLInputElement>('au-pass'); const sh = p.type === 'password'; p.type = sh ? 'text' : 'password'; $<HTMLInputElement>('au-repeat').type=p.type; $('au-eye').textContent = t(sh ? 'auth.hide' : 'auth.show'); };
$('au-gbtn').onclick = () => { if (sbGoogle && authCfg) { authStatus(t('auth.wait')); sbGoogleGo(authCfg); } else if (!gReady) authStatus(t('auth.err.google_off'), 'err'); };
$('au-skip').onclick=()=>{if(!authBusy){authThen=null;clearAuthSecrets();show('title');}};
/** 1.7.0: the owner can switch New Year for everybody (chat command): visitors get it when the site opens, players live */
function applySite(s: SiteSettings) {
  const forced = localStorage.getItem('cubemoor.winter.srv') === '1';
  if (s.newyear === 'on') { localStorage.setItem('cubemoor.winter.srv', '1'); setWinter(true, mode === 'title'); }
  else if (s.newyear === 'off' && forced) { localStorage.removeItem('cubemoor.winter.srv'); setWinter(false, mode === 'title'); }
}
function bootAuth() {
  if (awEnabled()) { void awSettings().then((s) => { if (s) applySite(s); }); awWatchSettings(applySite); }
  // 1.1.3: no registration — go straight to the classic menu
  syncNickLines(); syncAccount();
  show('title');
  void accRefresh().then(() => { syncNickLines(); syncAccount(); offerAccount(); }).catch(() => { offerAccount(); /* offline */ });
}
/** 1.6.1: the Appwrite build asks for an account as soon as the site opens (the player can skip it and play alone) */
function offerAccount() {
  if (!awEnabled() || getAccount()) return;
  window.setTimeout(() => {
    const w = document.getElementById('aw-auth');
    if(mode==='title'&&!$('title').classList.contains('hidden')&&!getAccount()&&!document.querySelector('dialog[open],.pc2:not(.hidden),#dawn')&&!(w&&!w.classList.contains('hidden')))openAuth('');
  }, 900);
}
// ---- Settings -> Nickname
function syncAccount() {
  if (!document.getElementById('o-nick')) return; // 1.1.3: the account page is gone from Options
  void loadShop();
  const a = getAccount();
  $<HTMLInputElement>('o-nick').value = a?.nick ?? '';
  $<HTMLInputElement>('o-nick').disabled = !a; $<HTMLButtonElement>('o-nick-save').disabled = !a;
  $('o-acc-mail').textContent = a ? t(a.google ? 'opt.accGoogle' : 'opt.accMail', { e: a.email }) : t('opt.noAcc');
  $('o-logout').textContent = t(a ? 'opt.logout' : 'opt.login');
}
function nickStatus(text: string, cls = '') { const el = document.getElementById('o-nick-st'); if (!el) return; el.textContent = text || '\u00a0'; el.className = 'dim ' + cls; }
// 1.1.3: nickname editing / logout handlers removed together with the account page

// ------------------------------------------------------------------ camera views (1st / 2nd / 3rd person) and emotes
const _eyeP = new THREE.Vector3(), _eyeQ = new THREE.Quaternion(), _vd = new THREE.Vector3(), _vp = new THREE.Vector3();
let meSkinKey = '', meSwingPrev = 0;
const skinKeyNow = () => `${hasCustomSkin() ? 1 : 0}|${JSON.stringify(mySkinOpts())}|${accountNick()}`;
onSkinChange(() => { meSkinKey = ''; });
/** 0 = 1st person, 1 = 2nd person (camera in front, looking at you), 2 = 3rd person (behind) */
// 1.1.1: all switched-on speakers of the world (they are always player edits, so the whole server is known)
let speakers: [number, number, number][] = [], spScanT = 0;
function scanSpeakers(): [number, number, number][] {
  const out: [number, number, number][] = [];
  if (!world) return out;
  for (const [k, m] of world.edits) {
    let cx = 0, cz = 0, got = false;
    for (const [i, id] of m) {
      if (id !== B.SPEAKER_ON) continue;
      if (!got) { cx = Math.floor(k / 0x10000) - 0x8000; cz = (k % 0x10000) - 0x8000; got = true; }
      out.push([cx * 16 + (i & 15), Math.floor(i / 256), cz * 16 + ((i >> 4) & 15)]);
      if (out.length > 64) return out;
    }
  }
  return out;
}
function toggleSpeaker(x: number, y: number, z: number) {
  if (!world) return;
  const on = world.getBlock(x, y, z) === B.SPEAKER_ON;
  world.setBlock(x, y, z, on ? B.SPEAKER : B.SPEAKER_ON);
  spScanT = 0; swing = 1; sfx('click');
  toast(t(on ? 'toast.speakerOff' : 'toast.speakerOn'));
}
function viewNow(): number {
  const v = settings.view === 1 || settings.view === 2 ? settings.view : 0;
  if (v === 0 && remotes?.me?.emo) return 1; // emotes are watched from the front, like Bedrock
  return v;
}
function cycleView() {
  settings.view = ((settings.view | 0) + 1) % 3;
  saveSettings(); syncOptions();
  toast(t('view.' + settings.view));
}
const solidAt = (x: number, y: number, z: number) => {
  const b = world!.getBlock(Math.floor(x), Math.floor(y), Math.floor(z));
  return b > 0 && !isLiquid(b) && b !== B.TALLGRASS && !isTorch(b) && !isSign(b);
};
/** moves the camera behind / in front of the player for drawing; walls pull it closer */
function placeViewCam(v: number) {
  camera.getWorldDirection(_vd);
  if (v === 2) _vd.negate();
  const want = 4;
  let d = want;
  for (let st = 0.25; st <= want; st += 0.1) {
    _vp.copy(_eyeP).addScaledVector(_vd, st);
    if (solidAt(_vp.x, _vp.y, _vp.z) || solidAt(_vp.x + 0.18, _vp.y, _vp.z) || solidAt(_vp.x - 0.18, _vp.y, _vp.z) || solidAt(_vp.x, _vp.y + 0.18, _vp.z) || solidAt(_vp.x, _vp.y - 0.18, _vp.z) || solidAt(_vp.x, _vp.y, _vp.z + 0.18) || solidAt(_vp.x, _vp.y, _vp.z - 0.18)) { d = Math.max(0.3, st - 0.25); break; }
  }
  camera.position.copy(_eyeP).addScaledVector(_vd, d);
  if (v === 1) { camera.lookAt(_eyeP); } // 2nd person: looking back at the face
}
function moveIntent(): boolean {
  return keys.has('KeyW') || keys.has('KeyA') || keys.has('KeyS') || keys.has('KeyD') || keys.has('Space') || keys.has('ArrowUp') || keys.has('ArrowDown') || keys.has('ArrowLeft') || keys.has('ArrowRight') || touchMoving();
}
const touchMoving = () => Math.abs(touchAxis.f) > 0.2 || Math.abs(touchAxis.s) > 0.2;
function stopEmote(send: boolean) {
  const me = remotes?.me;
  if (!me?.emo) return;
  me.emo = null;
  if (send) online?.sendX('emo', { e: '' });
}
// 1.1.3: the emote menu (wave / dance / flips) is removed from the game along with its keys and buttons
/** 1.1.2: the drinks bar under the survival inventory (official server only; creative has them in the palette) */
let barT = 0, barOn = false;
function tickBar() {
  const on = isOfficial() && mode === 'inv' && invUI.isOpen && gameMode !== 'creative' && !$('inventory').classList.contains('hidden');
  if (on === barOn) return;
  barOn = on; $('bar-row').classList.toggle('hidden', !on);
  if (on) syncBar();
}
function syncBar() {
  const box = $('bar-btns');
  box.replaceChildren(...[0, 1, 2, 3, 4].map((k) => {
    const id = I.DRINK + k, b = document.createElement('button'), im = document.createElement('img');
    im.src = iconURL(id); im.alt = ''; b.append(im, itemName(id)); b.title = itemName(id);
    b.onclick = (e) => {
      e.stopPropagation();
      if (performance.now() - barT < 1500) { toast(t('drink.wait')); return; }
      barT = performance.now();
      if (inv.add(id, 1) > 0) { toast(t('drink.wait')); return; }
      const i = inv.slots.findIndex((x, n) => n < 9 && x && x.id === id); if (i >= 0) select(i);
      buildHotbar(); updateHand(); sfx('pop');
      toast(t('drink.got', { n: itemName(id) }));
      invUI.refresh();
    };
    return b;
  }));
}
document.querySelectorAll<HTMLButtonElement>('#o-view button').forEach((b) => { b.onclick = () => { settings.view = Number(b.dataset.v) || 0; saveSettings(); syncOptions(); }; });

// ------------------------------------------------------------------ shop (1.0.3): murites + cosmetics
{
  // pixel gem icon used everywhere as the murite symbol
  const cv = document.createElement('canvas'); cv.width = cv.height = 9;
  const g = cv.getContext('2d')!;
  const rows = ['...aaa...', '..abbba..', '.abccbba.', 'abcccbbba', 'adbbbbbea', '.adbbbea.', '..adbea..', '...aea...', '....a....'];
  const col: Record<string, string> = { a: '#2a1660', b: '#9b6cff', c: '#e7dcff', d: '#6a3fd6', e: '#c08bff' };
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (col[ch]) { g.fillStyle = col[ch]; g.fillRect(x, y, 1, 1); } }));
  document.documentElement.style.setProperty('--mur', `url(${cv.toDataURL()})`);
  document.documentElement.style.setProperty('--candy', `url(${candyIcon()})`);
}
let storeView: CharView | null = null;
let storeSel = SHOP_ITEMS[0].id;
const SHOP_CATS = ['all', 'free', 'hw', 'reg', 'new', 'skin', 'outfit', 'hair', 'nick', 'nfr', 'join', 'head', 'neck', 'shoulder', 'back', 'arm', 'feet', 'aura', 'emote', 'ring', 'mbg', 'mine'];
// 1.1.2: every category has its own hand-drawn pixel icon (it used to be a mix of emoji, symbols and nothing)
const CAT_IC: Record<string, string> = { all: 'c_all', free: 'c_free', hw: 'pumpkin', reg: 'c_reg', new: 'star', skin: 'c_skin', outfit: 'shirt', hair: 'c_hair', nick: 'c_nick', nfr: 'r_crown', join: 'c_join', head: 'c_head', neck: 'c_neck', shoulder: 'c_shoulder', back: 'c_back', arm: 'c_arm', feet: 'c_feet', aura: 'c_aura', emote: 'wave', ring: 'c_ring', mbg: 'm_photo', mine: 'c_mine' };
/** worn right now (1.0.9: Halloween skins are worn as the player skin, not as a cosmetic) */
const itemOn = (it: { id: string; slot: string }) => (isHwSkin(it.id) ? wornHwSkin() === it.id : shopState?.eq[it.slot] === it.id);
/** 1.0.8: Halloween items are on sale only while the theme is on; the ones I own stay visible (and wearable) always */
const shopVisible = (it: typeof SHOP_ITEMS[number]) => !it.cur || isHalloween() || (!shopState?.dev && !!shopState?.own.includes(it.id)) || Object.values(shopState?.eq ?? {}).includes(it.id);
const curIc = (it: { cur?: string }) => (it.cur === 'candy' ? '<i class="candy-ic"></i>' : '<i class="mur-ic"></i>');
/** 1.0.8: paid emote of a shop item */
const emoteOfItem = (id: string) => EMOTES.find((e) => e.item === id)?.k ?? null;
// 1.1.3: emote ownership checks removed with the emote UI; drinks (d0-d4) keep the EmoteKind typing
let storeCat = SHOP_CATS.includes(localStorage.getItem('cubemoor.shopcat') ?? '') ? localStorage.getItem('cubemoor.shopcat')! : 'all';
let storeSort: 'def' | 'up' | 'down' = 'def';
let storeEmoWait = 0.3;
let storeSpin = Math.PI * 0.85, storeSpinT = Math.PI * 0.85, storeFlapT = 0, storeDrag: { x: number; s: number } | null = null;
function storeMsg(key: string, cls = '') { const m = $('shop-msg'); m.textContent = key ? t(key) : ''; m.className = 'skin-msg' + (cls ? ' ' + cls : ''); }
/** 1.0.8: the item needs a higher rank than mine (developers are not limited) */
const rankLocked = (it: { rank?: number }) => !shopState?.dev && (it.rank ?? 1) > (shopState?.rank ?? 1);
const wornCount = () => Object.keys(shopState?.eq ?? {}).filter((k) => !!shopState!.eq[k] && k !== 'ring' && k !== 'mbg' && k !== 'nick' && k !== 'join' && k !== 'nfr').length;
function syncDaily() {
  const a = shopState?.act, d = $<HTMLButtonElement>('shop-daily');
  d.classList.toggle('hidden', !a || !!shopState?.dev);
  if (a) {
    d.disabled = a.claimed;
    d.textContent = a.claimed ? '✔ ' + t('shop.dailyDone') : '🎁 ' + t('shop.daily') + ' +' + DAILY_MUR[a.streak % 7];
    d.title = t('shop.dailyStreak', { n: a.streak });
    d.classList.toggle('pulse', !a.claimed);
  }
}
$('shop-cases').onclick = () => openCases(); // 1.1.2 cases
window.addEventListener('cm-rankup', () => { void fetchProfile().then((p) => { profData = p; markRank(p.nick, p.rank); syncProfileChip(); }).catch(() => {}); });
$('shop-daily').onclick = async () => {
  const j = await claimDaily();
  if (j?.ok) { toast(t('shop.dailyGot', { n: j.got }) + (j.gotC ? ' · ' + t('shop.candyWin', { n: j.gotC }) : '') + ' · ' + t('shop.dailyStreak', { n: j.streak })); sfx('trade'); }
  syncDaily(); if (!$('shop').classList.contains('hidden')) renderStore();
};
// 1.1.1: a little reward for time on online servers (the server gives one per ~8 minutes, up to 6 a day)
let onSec = 0;
setInterval(() => {
  if (!online || mode !== 'play' || document.hidden || !getAccount()) return;
  onSec += 60;
  if (onSec < 480) return;
  onSec = 0;
  void playTick().then((j) => { if (j?.ok && j.got > 0) toast(t('shop.tickGot', { n: j.got }) + (j.gotC ? ' · ' + t('shop.candyWin', { n: j.gotC }) : '')); });
}, 60_000);
function renderStore() {
  syncDaily();
  $('shop-bal').textContent = shopState?.dev ? '∞' : String(shopState?.bal ?? 0);
  $('shop-cbal').textContent = shopState?.dev ? '∞' : String(shopState?.candy ?? 0);
  if (!shopVisible(SHOP_ITEMS.find((x) => x.id === storeSel)!)) storeSel = SHOP_ITEMS[0].id;
  if (storeCat === 'hw' && !isHalloween()) storeCat = 'all';
  const q = ($<HTMLInputElement>('shop-q').value || '').trim().toLowerCase();
  const grid = $('shop-grid');
  grid.textContent = '';
  // 1.0.8: categories (by slot + mine + new) and sorting
  const inCat = (it: typeof SHOP_ITEMS[number], c: string) => shopVisible(it) && (c === 'all' || (c === 'new' ? !!it.isNew : c === 'free' ? !!it.free : c === 'reg' ? !it.cur && !it.free : c === 'hw' ? it.cur === 'candy' : c === 'mine' ? !!shopState?.own.includes(it.id) : it.slot === c));
  const cats = $('shop-cats'); cats.textContent = '';
  for (const c of SHOP_CATS) {
    const n = SHOP_ITEMS.filter((it) => inCat(it, c)).length;
    if (!n && c !== 'all' && c !== storeCat) continue;
    if (c === 'hw' && !isHalloween()) continue;
    const b = document.createElement('button'); b.className = 'shop-cat' + (c === storeCat ? ' on' : '') + (c === 'new' ? ' new' : '') + (c === 'hw' ? ' hwc' : '') + (c === 'free' ? ' frc' : '');
    b.innerHTML = CAT_IC[c] ? `<i class="cpx">${pix(CAT_IC[c])}</i>` : ''; b.append(t('shop.c.' + c), Object.assign(document.createElement('b'), { textContent: String(n) }));
    b.onclick = () => { storeCat = c; localStorage.setItem('cubemoor.shopcat', c); renderStore(); };
    cats.append(b);
  }
  $('shop-sort').textContent = t('shop.sort.' + storeSort);
  let list = SHOP_ITEMS.filter((it) => inCat(it, storeCat) && (!q || (t('shopi.' + it.id) + ' ' + it.tags).toLowerCase().includes(q)));
  if (storeSort === 'up') list = [...list].sort((a, b) => a.price - b.price);
  else if (storeSort === 'down') list = [...list].sort((a, b) => b.price - a.price);
  $('shop-empty').classList.toggle('hidden', list.length > 0);
  for (const it of list) {
    const b = document.createElement('button');
    b.className = 'shop-card' + (it.id === storeSel ? ' sel' : '');
    const c = document.createElement('canvas'); c.width = 104; c.height = 52; drawCosIcon(it.id, c);
    const own = shopState?.own.includes(it.id), on = itemOn(it);
    b.append(c);
    if (it.isNew && !own) { const nw = document.createElement('span'); nw.className = 'nw'; nw.textContent = t('shop.new'); b.append(nw); }
    const n = document.createElement('span'); n.textContent = t('shopi.' + it.id); b.append(n);
    const pr = document.createElement('span'); pr.className = 'pr' + (it.cur ? ' c' : '') + (it.free ? ' fr' : ''); if (it.free) pr.textContent = '🎁 ' + t('shop.freePrice'); else { pr.innerHTML = curIc(it); pr.append(String(it.price)); } b.append(pr);
    if (it.cur) b.classList.add('hwcard');
    if (it.rare) { b.classList.add('rare'); n.classList.add('nm'); const rr = document.createElement('span'); rr.className = 'rr'; rr.textContent = '★ ' + t('shop.rare'); b.append(rr); }
    if (it.old && !own) { const o = document.createElement('s'); o.className = 'old'; o.textContent = String(it.old); pr.append(o); const sl = document.createElement('span'); sl.className = 'sale'; sl.textContent = '-' + Math.round(100 - it.price * 100 / it.old) + '%'; b.append(sl); }
    if (own) { const st = document.createElement('span'); st.className = 'st'; st.textContent = on ? '✔ ' + t('shop.on') : t('shop.owned'); b.append(st); }
    else if (it.rank && it.rank > 1) {
      // 1.0.8: rank-locked items show the rank emblem (with a lock while the rank is too low)
      const lk = document.createElement('span'); lk.className = 'lk' + (rankLocked(it) ? ' on' : '');
      lk.append(emblemEl(it.rank, t('shop.needRank', { r: rankDef(it.rank).name[getLang()] }), 18));
      if (rankLocked(it)) lk.append('🔒');
      b.append(lk);
    }
    b.onclick = () => {
      storeSel = it.id; storeMsg(''); renderStore();
      // 1.0.8: on portrait phones the preview is above the list - bring it into view
      if (matchMedia('(max-width: 600px) and (orientation: portrait)').matches) $('shop-detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    grid.append(b);
  }
  const it = SHOP_ITEMS.find((x) => x.id === storeSel)!;
  $('shop-name').textContent = t('shopi.' + it.id);
  $('shop-desc').textContent = t('shopd.' + it.id);
  // which slot it goes to, and what it would replace there
  const cur = shopState?.eq[it.slot];
  $('shop-slot').textContent = it.slot === 'emote' ? t('shop.emoteHint') : it.slot === 'skin' ? t('shop.skinHint') : it.slot === 'ring' || it.slot === 'mbg' || it.slot === 'nick' || it.slot === 'join' || it.slot === 'nfr' ? t('shop.msgHint.' + it.slot) : t('shop.slot') + ': ';
  if (it.slot !== 'emote' && it.slot !== 'skin' && it.slot !== 'ring' && it.slot !== 'mbg' && it.slot !== 'nick' && it.slot !== 'join' && it.slot !== 'nfr') $('shop-slot').append(t('shop.c.' + it.slot) + (cur && cur !== it.id ? ' · ' + t('shop.replaces', { i: t('shopi.' + cur) }) : ''));
  const own = shopState?.own.includes(it.id), on = itemOn(it);
  $('shop-price').textContent = own ? t('shop.owned') : it.free ? '🎁 ' + t('shop.freePrice') : String(it.price);
  if (it.old && !own) $('shop-price').insertAdjacentHTML('beforeend', ` <s class="old">${it.old}</s> <span class="sale-d">-${Math.round(100 - it.price * 100 / it.old)}%</span>`);
  $('shop-price-ic').classList.toggle('hidden', !!own);
  const frHave = it.free ? Math.min(it.free.n, shopState?.act[it.free.k] ?? 0) : 0, frOk = !!it.free && (frHave >= it.free.n || !!shopState?.dev);
  $('shop-price-ic').className = (it.cur === 'candy' ? 'candy-ic' : 'mur-ic') + (own || it.free ? ' hidden' : '');
  const act = $<HTMLButtonElement>('shop-act');
  act.textContent = on ? t(it.slot === 'skin' ? 'shop.skinOff' : 'shop.unequip') : own ? (it.slot === 'emote' ? '▶ ' + t('shop.play') : it.slot === 'skin' ? t('shop.skinWear') : t('shop.equip')) : shopState?.dev ? t('shop.free') : t('shop.buyFor', { p: it.price });
  if (!on && !own && it.free) act.textContent = (frOk ? '🎁 ' + t('shop.claim') : '🔒 ' + t('shop.locked'));
  else if (!on && !own && !shopState?.dev) act.insertAdjacentHTML('beforeend', ' ' + curIc(it));
  act.disabled = !shopState || (!!it.free && !own && !frOk);
  const lock = rankLocked(it), req = $('shop-req');
  req.textContent = '';
  if (it.rank && it.rank > 1) {
    req.append(emblemEl(it.rank, '', 20), ' ', t(lock ? 'shop.needRank' : 'shop.rankItem', { r: rankDef(it.rank).name[getLang()] }));
    req.style.color = rankDef(it.rank).color;
  }
  if (!own && it.free && !shopState?.dev) { req.textContent = t('shop.fr.' + it.free.k, { n: it.free.n }) + ' — ' + frHave + '/' + it.free.n; req.style.color = frOk ? '#7dff9a' : '#ffd25e'; }
  else if (it.rare) { req.textContent = '★ ' + t('shop.rareNote'); req.style.color = '#ffd25e'; }
  req.classList.toggle('hidden', !((it.rank && it.rank > 1) || (it.free && !own && !shopState?.dev) || it.rare));
  req.classList.toggle('lock', lock);
  if (lock) act.textContent = '🔒 ' + t('shop.toRanks');
  act.classList.toggle('lock', lock);
  const n = wornCount();
  $('shop-worn').textContent = shopState?.dev ? String(n) : `${n}/${shopState?.lim ?? 3}`;
  // the preview wears what I have on, with the selected item in its slot
  storeView?.setCos(it.slot === 'skin' ? { ...(shopState?.eq ?? {}) } : { ...(shopState?.eq ?? {}), [it.slot]: it.id });
  storeView?.previewSkin(isHwSkin(it.id) ? hwSkinCanvas(it.id) : null, !!HW_SKINS[it.id]?.slim);
  $('shop-flap').classList.toggle('hidden', it.slot !== 'back');
  // 1.1.2: name colours - my nick over the preview, in the selected colour
  let np = document.getElementById('shop-nickprev');
  if (!np) { np = document.createElement('div'); np.id = 'shop-nickprev'; $('shop-view').append(np); }
  const nfx = it.slot === 'nick' ? it.id : shopState?.eq.nick, nfr = it.slot === 'nfr' ? it.id : shopState?.eq.nfr;
  np.className = nfx || nfr ? '' : 'hidden';
  np.textContent = '';
  const ns = document.createElement('span'); ns.className = 'nkfx ' + (nfx ?? ''); ns.textContent = getAccount()?.nick ?? 'Nick';
  if (nfr) { const fr = document.createElement('span'); fr.className = 'nfr ' + nfr; fr.append(ns); np.append(fr); np.classList.add('fr'); } else np.append(ns);
  // 1.1.3: avatar rings - my Messenger avatar with the ring
  let ap = document.getElementById('shop-ringprev');
  if (!ap) { ap = document.createElement('div'); ap.id = 'shop-ringprev'; $('shop-view').append(ap); }
  ap.textContent = ''; ap.className = it.slot === 'ring' ? '' : 'hidden';
  if (it.slot === 'ring') ap.append(msgAvatarPreview(it.id, 84));
  // 1.1.2: join banners - the banner plays over the preview again and again
  if (it.slot === 'join') np.className = 'hidden';
  joinPrev(it.slot === 'join' ? it.id : null);
}
let jpId: string | null = null, jpT = 0;
function joinPrev(id: string | null) {
  if (id === jpId && (id === null || $('shop-view').querySelector('.jb-prev'))) return;
  jpId = id; clearInterval(jpT); $('shop-view').querySelectorAll('.jb-prev').forEach((e) => e.remove());
  if (!id) return;
  const play = () => {
    if ($('shop').classList.contains('hidden')) { joinPrev(null); return; }
    $('shop-view').querySelectorAll('.jb-prev').forEach((e) => e.remove());
    const el = joinBanner(getAccount()?.nick ?? 'Nick', id); if (!el) return;
    el.classList.add('jb-prev'); $('shop-view').append(el);
    window.setTimeout(() => el.classList.add('jb-out'), 4300);
  };
  play(); jpT = window.setInterval(play, 5600);
}
onShop(() => { syncDaily(); if (!$('shop').classList.contains('hidden')) renderStore(); skinView?.setCos(myCos()); if (!$('skins').classList.contains('hidden')) refreshSkins(); });
// 1.1.3-clean: the shop has no entry point in the menu any more, but the screen code stays intact (kept for dev builds)
export async function openStore() {
  if (!getAccount()) { openAuth(); return; }
  if (!storeView) {
    storeView = new CharView();
    storeView.setCam(7.4, 0x241d3a);
    $('shop-view').prepend(storeView.canvas);
    const v = $('shop-view');
    v.addEventListener('pointerdown', (e) => { if ((e.target as HTMLElement).closest('button')) return; storeDrag = { x: e.clientX, s: storeSpinT }; v.setPointerCapture(e.pointerId); });
    v.addEventListener('pointermove', (e) => { if (storeDrag) storeSpinT = storeDrag.s + (e.clientX - storeDrag.x) * 0.012; });
    v.addEventListener('pointerup', () => { storeDrag = null; });
    v.addEventListener('pointercancel', () => { storeDrag = null; });
    new ResizeObserver(() => { const r = v.getBoundingClientRect(); if (r.width > 1 && r.height > 1) storeView!.setSize(r.width, r.height); }).observe(v);
  }
  show('shop');
  const r = $('shop-view').getBoundingClientRect();
  storeView.setSize(Math.max(1, r.width), Math.max(1, r.height));
  storeMsg('');
  renderStore();
  await loadShop();
  renderStore();
}
function storeTick(dt: number) {
  const v = storeView!;
  if (!storeDrag) storeSpinT += dt * 0.25; // slow showcase turn
  // 1.0.8: emotes in the shop play on the preview again and again
  const ek = emoteOfItem(storeSel);
  if (ek && v.emoting !== ek) { storeEmoWait -= dt; if (storeEmoWait <= 0) { v.emote(ek); storeEmoWait = 0.8; } } else if (!ek) storeEmoWait = 0.3;
  storeSpin += (storeSpinT - storeSpin) * Math.min(1, dt * 6);
  v.spin = storeSpin;
  storeFlapT = Math.max(0, storeFlapT - dt);
  v.wingFlap = storeFlapT > 0 ? 6 : 0;
  const r = v.canvas.getBoundingClientRect();
  v.update(dt, r.left + r.width / 2 + (ptrX - (r.left + r.width / 2)) * 0.3, r.top + r.height * 0.3 + (ptrY - (r.top + r.height * 0.3)) * 0.3);
}
$('btn-shop-back').onclick = () => show('title');
$<HTMLInputElement>('shop-q').oninput = () => renderStore();
$('shop-sort').onclick = () => { storeSort = storeSort === 'def' ? 'up' : storeSort === 'up' ? 'down' : 'def'; renderStore(); };
$('shop-turn').onclick = () => { storeSpinT += Math.PI; };
$('shop-flap').onclick = () => { storeFlapT = 2.2; };
$('shop-act').onclick = async () => {
  const it = SHOP_ITEMS.find((x) => x.id === storeSel)!;
  const own = shopState?.own.includes(it.id), on = itemOn(it);
  // 1.0.9: Halloween skins - buy once, then wear / take off here or in the wardrobe
  if (isHwSkin(it.id)) {
    if (on) { useSkin(false); storeMsg('shop.skinOffOk', 'ok'); renderStore(); return; }
    const btn = $<HTMLButtonElement>('shop-act'); btn.disabled = true;
    const j = own ? { ok: true } : await buyItem(it.id);
    if (!j?.ok) { btn.disabled = false; storeMsg(j?.error === 'candy' ? 'shop.candyFunds' : j?.error === 'funds' ? 'shop.funds' : j?.error === 'season' ? 'shop.season' : 'shop.err', 'err'); renderStore(); return; }
    const err = await wearHwSkin(it.id);
    btn.disabled = false;
    storeMsg(err ?? 'shop.skinOk', err ? 'err' : 'ok');
    renderStore(); return;
  }
  if (!on && !own && rankLocked(it)) { const want = Math.min(it.rank!, (shopState?.rank ?? 1) + 1); setProfTab('ranks'); void openProfile().then(() => { rkSel = want; renderRanks(); }); return; }
  // wear limit: a free slot is needed unless this item replaces one that is already on
  const ek = emoteOfItem(it.id);
  if (ek && own) { storeView?.emote(ek); $('shop-msg').textContent = t('shop.emoteOwn'); $('shop-msg').className = 'skin-msg ok'; return; }
  const full = !ek && !on && !shopState?.dev && it.slot !== 'ring' && it.slot !== 'mbg' && it.slot !== 'nick' && it.slot !== 'join' && it.slot !== 'nfr' && !shopState?.eq[it.slot] && wornCount() >= (shopState?.lim ?? 3);
  if (full && own) { storeMsg(''); $('shop-msg').textContent = t('shop.limit', { n: shopState?.lim ?? 3 }); $('shop-msg').className = 'skin-msg err'; return; }
  const btn = $<HTMLButtonElement>('shop-act'); btn.disabled = true;
  const j = on ? await equipItem(it.slot, null) : own ? await equipItem(it.slot, it.id) : await buyItem(it.id);
  btn.disabled = false;
  if (j?.ok && j.worn === false) { $('shop-msg').textContent = t('shop.boughtFull', { n: shopState?.lim ?? 3 }); $('shop-msg').className = 'skin-msg ok'; }
  else if (j?.ok && ek) { $('shop-msg').textContent = t('shop.emoteOwn'); $('shop-msg').className = 'skin-msg ok'; storeView?.emote(ek); }
  else if (j?.ok) { storeMsg(on ? '' : it.free && !own ? 'shop.freeOk' : 'shop.bought', 'ok'); if (!on) storeFlapT = 2.2; }
  else if (j?.error === 'wear_limit') { $('shop-msg').textContent = t('shop.limit', { n: shopState?.lim ?? 3 }); $('shop-msg').className = 'skin-msg err'; }
  else storeMsg(j?.error === 'locked' ? 'shop.locked' : j?.error === 'funds' ? 'shop.funds' : j?.error === 'candy' ? 'shop.candyFunds' : j?.error === 'season' ? 'shop.season' : j?.error === 'rank_low' ? 'shop.rankLow' : 'shop.err', 'err');
  renderStore();
};
// 1.0.8: candy exchange (only while Halloween is on)
function swapSync() {
  const a = Math.max(0, Math.trunc(Number($<HTMLInputElement>('sw-in').value) || 0)), b = Math.max(0, Math.trunc(Number($<HTMLInputElement>('sw-out').value) || 0));
  $('sw-in-r').textContent = String(a * CANDY_IN); $('sw-out-r').textContent = String(Math.floor(b / CANDY_OUT));
  $('sw-note').textContent = t('shop.swapNote', { a: CANDY_IN, b: CANDY_OUT, m: shopState?.bal ?? 0, c: shopState?.candy ?? 0 });
}
function openSwap() { if (!isHalloween()) return; $('sw-msg').textContent = ''; swapSync(); $('shop-swapbox').classList.remove('hidden'); }
$('shop-swap').onclick = openSwap;
$('sw-close').onclick = () => $('shop-swapbox').classList.add('hidden');
$('shop-swapbox').onclick = (e) => { if (e.target === e.currentTarget) $('shop-swapbox').classList.add('hidden'); };
$('sw-in').oninput = swapSync; $('sw-out').oninput = swapSync;
for (const dir of ['in', 'out'] as const) {
  $('sw-' + dir + '-b').onclick = async () => {
    let n = Math.trunc(Number($<HTMLInputElement>('sw-' + dir).value) || 0);
    if (dir === 'out') n -= n % CANDY_OUT;
    const m = $('sw-msg');
    if (n < (dir === 'in' ? 1 : CANDY_OUT)) { m.textContent = t('shop.swapMin', { n: dir === 'in' ? 1 : CANDY_OUT }); m.className = 'skin-msg err'; return; }
    const j = await swapCandy(dir, n);
    if (j?.ok) { m.textContent = t('shop.swapOk', { m: j.bal, c: j.candy }); m.className = 'skin-msg ok'; sfx('trade'); }
    else { m.textContent = t(j?.error === 'funds' ? 'shop.funds' : j?.error === 'candy' ? 'shop.candyLow' : j?.error === 'season' ? 'shop.season' : 'shop.err'); m.className = 'skin-msg err'; }
    swapSync(); renderStore();
  };
}
// load my cosmetics after start / login so others (and my 3rd-person avatar) see them
setTimeout(() => { void loadShop(); }, 1500);

// main menu: glowing embers / pollen drifting up over the panorama
{
  const box = document.getElementById('t-motes');
  if (box) for (let i = 0; i < 22; i++) {
    const d = document.createElement('i');
    d.style.left = (Math.random() * 100).toFixed(1) + '%';
    d.style.setProperty('--s', (3 + Math.random() * 5).toFixed(1) + 'px');
    d.style.setProperty('--x', ((Math.random() - 0.5) * 120).toFixed(0) + 'px');
    d.style.animationDuration = (9 + Math.random() * 10).toFixed(1) + 's';
    d.style.animationDelay = (-Math.random() * 18).toFixed(1) + 's';
    if (Math.random() < 0.35) d.className = 'g';
    box.append(d);
  }
}

// ------------------------------------------------------------------ profile (1.0.7)
// The chip in the top corner of the main menu opens it: nickname, character, days in Cubemoor, balance, rank, time in game, wins, items.
const PLAYT_KEY = 'cubemoor.playt';
setInterval(() => {
  if (mode === 'play' && document.visibilityState === 'visible') localStorage.setItem(PLAYT_KEY, String((Number(localStorage.getItem(PLAYT_KEY)) || 0) + 5));
}, 5000);
let profView: CharView | null = null, profData: Profile | null = null;
let profSpin = 0, profSpinT = 0, profDrag: { x: number; s: number } | null = null;
const fmtPlay = (sec: number) => { const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60); return h ? t('prof.hm', { h, m }) : t('prof.m', { m }); };
const ownSkinOn = () => skinState().useOwn && hasOwnSkin();
const myRank = () => profData?.rank ?? (getAccount() ? rankOf(getAccount()!.nick) : 1);
const rkName = (n: number) => rankDef(n).name[getLang()];
function syncProfileChip() {
  if (!document.getElementById('btn-profile')) return; // 1.1.3: registration is gone from the menu
  const a = getAccount(), b = $('btn-profile'), rk = myRank();
  drawFace(b.querySelector('canvas')!, ownSkinOn());
  b.querySelector('.pc-n')!.textContent = a ? a.nick : t('prof.login');
  const r = b.querySelector<HTMLElement>('.pc-r')!;
  r.textContent = a ? `${t('prof.rank', { n: rk })} · ${rkName(rk)}` : t('prof.title');
  r.style.color = a ? rankDef(rk).color : '';
  const em = b.querySelector<HTMLImageElement>('.pc-em')!;
  em.src = emblemURL(rk); em.classList.toggle('hidden', !a);
  b.classList.toggle('guest', !a);
  b.dataset.rk = String(a ? rk : 0);
  b.setAttribute('aria-label', t('prof.title'));
  syncHero();
}
function renderProfile() {
  const a = getAccount(); if (!a) return;
  const d = profData;
  drawFace($<HTMLCanvasElement>('prof-face'), ownSkinOn());
  $('prof-nick').textContent = d?.nick ?? a.nick;
  const dev = d?.dev ?? (shopState?.dev || isDevNick(a.nick));
  if (d?.nick) { markMod(d.nick, !!d.mod); markCreators(d.nick, d.cr ?? ''); }
  $('prof-dev').replaceChildren(...(dev ? [devBadgeEl(t('prof.dev'), 22)] : []), ...(d?.mod ? [modBadgeEl(t('mod.badge'), 22)] : []), ...(d?.nick ? creatorEls(d.nick, (c) => t('cr.' + c), 22) : []));
  $('prof-sub').textContent = dev ? t('prof.dev') : d?.mod ? t('mod.badge') : t((d?.google ?? a.google) ? 'prof.accGoogle' : 'prof.accMail');
  const rk = myRank(), rd = rankDef(rk);
  $('prof-rank').textContent = t('prof.rank', { n: rk });
  $('prof-rank-name').textContent = rkName(rk);
  $<HTMLImageElement>('prof-rank-em').src = emblemURL(rk);
  $<HTMLImageElement>('prof-tab-em').src = emblemURL(rk);
  $('prof-rankbtn').style.setProperty('--rc', rd.color); $('prof-rankbtn').style.setProperty('--rg', rd.glow);
  $('profile').dataset.rk = String(rk);
  { const nx = nextRank(rk); $('prof-next').textContent = !nx ? t('rk.max') : t('rk.next', { name: `${t('prof.rank', { n: nx })} · ${rkName(nx)}` }); }
  renderRanks();
  const bal = dev ? '\u221e' : String(d?.bal ?? shopState?.bal ?? '\u2026');
  const own = d ? `${d.own}/${d.total}` : shopState ? `${shopState.own.length}/${SHOP_ITEMS.length}` : '\u2026';
  const cards: [string, string, string][] = [
    ['cal', d ? String(d.days) : '\u2026', 'prof.days'],
    ['mur', bal, 'prof.bal'],
    ['clock', fmtPlay(Number(localStorage.getItem(PLAYT_KEY)) || 0), 'prof.time'],
    ['trophy', d ? String(d.wins) : '\u2026', 'prof.wins'],
    ['shop', own, 'prof.items'],
    ['shirt', t(ownSkinOn() ? 'prof.skinOwn' : 'prof.skinOrig'), 'prof.skin'],
  ];
  $('prof-stats').replaceChildren(...cards.map(([ic, v, k]) => {
    const c = document.createElement('div'); c.className = 'prof-card';
    const i = document.createElement('i'); i.className = ic === 'mur' ? 'mur-ic' : 'pc-ic'; if (ic !== 'mur') i.innerHTML = pix(ic);
    const b = document.createElement('b'); b.textContent = v;
    const l = document.createElement('span'); l.textContent = t(k);
    c.append(i, b, l); return c;
  }));
  $('prof-since').textContent = d ? t('prof.since', { d: new Date(d.created).toLocaleDateString(getLang() === 'ru' ? 'ru-RU' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' }) }) : '';
}
async function openProfile() {
  if (!getAccount()) { openAuth(); return; }
  if (!profView) {
    profView = new CharView();
    profView.setCam(7.4, 0x241d3a);
    const v = $('prof-view');
    v.prepend(profView.canvas);
    new ResizeObserver(() => { const r = v.getBoundingClientRect(); if (r.width > 1 && r.height > 1) profView!.setSize(r.width, r.height); }).observe(v);
    v.addEventListener('pointerdown', (e) => { profDrag = { x: e.clientX, s: profSpinT }; v.setPointerCapture(e.pointerId); });
    v.addEventListener('pointermove', (e) => { if (profDrag) profSpinT = profDrag.s + (e.clientX - profDrag.x) * 0.012; });
    v.addEventListener('pointerup', () => { profDrag = null; });
    v.addEventListener('pointercancel', () => { profDrag = null; });
  }
  profView.setCos(myCos());
  show('profile');
  const r = $('prof-view').getBoundingClientRect();
  profView.setSize(Math.max(1, r.width), Math.max(1, r.height));
  $('prof-msg').textContent = ''; $('prof-msg').className = 'skin-msg';
  rkSel = 0;
  renderProfile();
  try { profData = await fetchProfile(); markRank(profData.nick, profData.rank); }
  catch (e) {
    if (e instanceof AuthError && e.code === 'auth') { await accLogout(); show('title'); openAuth(); return; }
    $('prof-msg').textContent = t('prof.err'); $('prof-msg').className = 'skin-msg err';
  }
  if (!$('profile').classList.contains('hidden')) { renderProfile(); profView.setCos(myCos()); }
}
function profTick(dt: number) {
  const v = profView!;
  if (!profDrag) profSpinT += dt * 0.3;
  profSpin += (profSpinT - profSpin) * Math.min(1, dt * 6);
  v.spin = profSpin;
  const r = v.canvas.getBoundingClientRect();
  v.update(dt, r.left + r.width / 2 + (ptrX - (r.left + r.width / 2)) * 0.3, r.top + r.height * 0.3 + (ptrY - (r.top + r.height * 0.3)) * 0.3);
}
// 1.1.3: the profile button is gone from the menu — the wiring removed with it

// ------------------------------------------------------------------ main menu (1.0.7, lobby style)
// top bar: profile chip, murites, news, settings · centre: your character · right: game cards + a big Play · bottom: navigation
type TGame = 'bedwars' | 'lava' | 'skywars' | 'hunger' | 'night' | 'granny' | 'shooter' | 'single' | 'survival';
const TGAME_KEY = 'cubemoor.tgame';
let tGame: TGame = (['bedwars', 'lava', 'skywars', 'hunger', 'night', 'granny', 'shooter', 'single', 'survival'] as const).find((g) => g === localStorage.getItem(TGAME_KEY)) ?? 'bedwars';
if (tGame === 'night' && !isHalloween()) tGame = 'bedwars';
let heroView: CharView | null = null, heroSpin = 0, heroSpinT = 0, heroDrag: { x: number; s: number; moved: boolean } | null = null;
const openWorlds = () => openWorldsScreen();
function syncHero() {
  if (!document.getElementById('t-play-g')) return; // 1.1.3: classic Minecraft menu — no lobby widgets left
  const a = getAccount(), rk = myRank();
  // menu without shop/cosmetics: the character panel and the currency chips are removed from index.html — guard them
  const heroN = document.getElementById('t-hero-n');
  if (heroN) {
    heroN.textContent = a ? a.nick : t('prof.login');
    heroN.style.color = a ? rankDef(rk).color : '';
    const em = $<HTMLImageElement>('t-hero-em'); em.src = emblemURL(rk); em.classList.toggle('hidden', !a);
    $('t-bal').textContent = !a ? '0' : shopState?.dev ? '\u221e' : String(shopState?.bal ?? '\u2026');
    $('t-cbal').textContent = !a ? '0' : shopState?.dev ? '\u221e' : String(shopState?.candy ?? '\u2026');
  }
  // 1.0.8: on Halloween "Pumpkin Night" is the big card (Hunger Games gets small, Rising Lava waits in "All modes")
  if (tGame === 'night' && !isHalloween()) tGame = 'bedwars';
  // 1.1.0: no big card any more (on Halloween Pumpkin Night stays big): the survival servers card took a place in the grid
  document.querySelectorAll<HTMLElement>('#title .bm-card').forEach((c) => c.classList.toggle('on', c.dataset.g === tGame));
  const nm = tGame === 'shooter' ? t('sh.name') : tGame === 'granny' ? t('gr.name') : tGame === 'night' ? t('pn.name') : tGame === 'bedwars' ? 'BedWars' : tGame === 'skywars' ? 'SkyWars' : tGame === 'hunger' ? t('hg.name') : tGame === 'lava' ? t('lv.name') : tGame === 'survival' ? t('bm.surv') : t('menu.single');
  $('t-play-g').textContent = nm;
  const art = $('t-lv-art');
  if (!art.firstChild) { try { const im = document.createElement('img'); im.src = iconURL(B.LAVA); im.alt = ''; art.append(im); } catch { setTimeout(syncHero, 800); /* block atlas not loaded yet */ } }
  if (!heroView && $('t-view')) {
    heroView = new CharView(true);
    heroView.setCam(7.4);
    const v = $('t-view');
    v.append(heroView.canvas);
    // 1.0.9: the canvas is wider than the pedestal column so big wings are not cut off at the sides
    heroView.canvas.style.cssText = 'position:absolute;top:0;left:-25%;width:150%;height:100%;display:block;pointer-events:none';
    new ResizeObserver(() => { const r = v.getBoundingClientRect(); if (r.width > 1 && r.height > 1) heroView!.setSize(r.width * 1.5, r.height); }).observe(v);
    v.addEventListener('pointerdown', (e) => { heroDrag = { x: e.clientX, s: heroSpinT, moved: false }; v.setPointerCapture(e.pointerId); });
    v.addEventListener('pointermove', (e) => { if (heroDrag) { const d = e.clientX - heroDrag.x; if (Math.abs(d) > 6) heroDrag.moved = true; heroSpinT = heroDrag.s + d * 0.012; } });
    v.addEventListener('pointerup', () => { const tap = heroDrag && !heroDrag.moved; heroDrag = null; if (tap) openSkins(); });
    v.addEventListener('pointercancel', () => { heroDrag = null; });
  }
  heroView?.setCos(myCos());
}
function heroTick(dt: number) {
  const v = heroView!;
  if (!heroDrag) heroSpinT += (Math.round(heroSpinT / (Math.PI * 2)) * Math.PI * 2 - heroSpinT) * Math.min(1, dt * 2);
  heroSpin += (heroSpinT - heroSpin) * Math.min(1, dt * 6);
  v.spin = heroSpin;
  v.update(dt, ptrX, ptrY);
}
// 1.1.3: classic Minecraft-style menu — worlds, controls, options, quit
$('mc-play').onclick = () => openWorlds();
try { initMenuCard($('title')); } catch (e) { console.warn('menu card', e); } // 1.3.2: character + nickname card
// 1.0.9 Messenger (beta)
initMessenger({
  game: () => (mode === 'title' || !player ? '' : bw ? modeKind : online ? 'server' : 'single'),
  play: (g) => { if (mode !== 'title') toTitle(); void startBedWars(g as ModeKind); },
  auth: () => openAuth(),
  modes: () => ['shooter', 'bedwars', 'skywars', 'hunger', 'lava', 'granny', ...(isHalloween() ? ['night'] : [])],
});

$('btn-sp-play').onclick = () => openWorlds();
// a yellow "back" arrow in the corner of every menu screen (it presses the screen's own Done / Cancel)
for (const [sc, bk] of [['online', 'btn-online-back'], ['skins', 'btn-skins-back'], ['profile', 'btn-profile-back'], ['shop', 'btn-shop-back'], ['modes', 'btn-modes-back'], ['worlds', 'btn-worlds-back'], ['options', 'btn-options-back'], ['updates', 'btn-updates-back'], ['controls', 'btn-controls-back'], ['multi', 'btn-m-back'], ['admin', 'btn-admin-back']]) {
  const b = document.createElement('button'); b.className = 'bm-back'; b.setAttribute('aria-label', t('bm.back'));
  b.innerHTML = '<svg viewBox="0 0 8 8" shape-rendering="crispEdges" aria-hidden="true"><path fill="#5a2600" d="M4 1h1v1H4zM3 2h1v1H3zM2 3h5v2H2zM3 5h1v1H3zM4 6h1v1H4z"/></svg>';
  b.onclick = () => $(bk).click();
  $(sc).prepend(b);
}
onShop(() => { if (!$('title').classList.contains('hidden')) syncHero(); });
// ---- ranks tab
let rkSel = 0, rkBusy = false;
function setProfTab(tb: 'main' | 'ranks') {
  document.querySelectorAll<HTMLElement>('#profile .prof-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.pt === tb));
  document.querySelectorAll<HTMLElement>('#profile .prof-page').forEach((p) => p.classList.toggle('hidden', p.dataset.pp !== tb));
}
document.querySelectorAll<HTMLElement>('#profile .prof-tabs button').forEach((b) => { b.onclick = () => setProfTab(b.dataset.pt as 'main' | 'ranks'); });
$('prof-rankbtn').onclick = () => setProfTab('ranks');
$('prof-next').onclick = () => { rkSel = Math.min(MAX_RANK, myRank() + 1); setProfTab('ranks'); renderRanks(); };
function rkMsg(text: string, cls = '') { $('prof-msg').textContent = text; $('prof-msg').className = 'skin-msg' + (cls ? ' ' + cls : ''); }
const murIc = () => { const i = document.createElement('i'); i.className = 'mur-ic'; return i; };
const candyIc = () => { const i = document.createElement('i'); i.className = 'candy-ic'; return i; };
function renderRanks() {
  const cur = myRank(), d = profData, dev = !!(d?.dev ?? shopState?.dev);
  if (!rkSel) rkSel = nextRank(cur) || cur;
  // activity reward
  const act = $('rk-act'); act.replaceChildren(); act.dataset.state = '';
  if (cur < 2) { act.dataset.state = 'none'; const s = document.createElement('span'); s.textContent = t('rk.none'); act.append(emblemEl(2, rkName(2), 30), s); }
  else {
    const def = rankDef(cur), left = d?.pool ?? 0;
    const tx = document.createElement('div'); tx.className = 'rk-act-t';
    const h = document.createElement('b'); h.textContent = t('rk.act');
    const inf = document.createElement('span'); inf.append(murIc(), document.createTextNode(t('rk.actInfo', { d: def.daily, left })));
    if (def.candy) inf.append(document.createTextNode(' · +' + def.candy + ' '), candyIc());
    tx.append(h, inf);
    const btn = document.createElement('button'); btn.className = 'btn small rk-claim';
    if (!d) { btn.textContent = '\u2026'; btn.disabled = true; }
    else if (left <= 0) { btn.textContent = t('rk.empty'); btn.disabled = true; act.dataset.state = 'empty'; }
    else if (d.claimed) { btn.textContent = t('rk.claimed'); btn.disabled = true; act.dataset.state = 'done'; }
    else { btn.textContent = t('rk.claim', { d: Math.min(def.daily, left) }); act.dataset.state = 'ready'; btn.onclick = () => void doClaim(); }
    act.append(emblemEl(cur, rkName(cur), 34), tx, btn);
  }
  // ladder
  $('rk-ladder').replaceChildren(...RANKS.map((r) => {
    const c = document.createElement('button'); c.className = 'rk-card' + (r.n === rkSel ? ' sel' : '') + (r.n <= cur ? ' got' : '') + (r.n === cur ? ' cur' : '');
    c.style.setProperty('--rc', r.color); c.style.setProperty('--rg', r.glow); c.dataset.n = String(r.n);
    const nm = document.createElement('span'); nm.className = 'rk-n'; nm.textContent = rkName(r.n);
    const st = document.createElement('span'); st.className = 'rk-st';
    if (r.n === cur) st.textContent = t('rk.your');
    else if (r.n < cur) st.textContent = '\u2713 ' + t('rk.got');
    else st.append(r.cur === 'candy' ? candyIc() : murIc(), document.createTextNode(String(r.price)));
    if (r.hw) c.classList.add('hw');
    const no = document.createElement('i'); no.className = 'rk-no'; no.textContent = String(r.n);
    c.append(no, emblemEl(r.n, rkName(r.n), 40), nm, st);
    c.onclick = () => { rkSel = r.n; rkMsg(''); renderRanks(); };
    return c;
  }));
  // details of the selected rank
  const r = rankDef(rkSel), det = $('rk-detail');
  det.style.setProperty('--rc', r.color); det.style.setProperty('--rg', r.glow); det.dataset.n = String(r.n);
  const head = document.createElement('div'); head.className = 'rk-dh';
  const big = emblemEl(r.n, rkName(r.n), 64); big.classList.add('rk-big');
  const ht = document.createElement('div');
  const h3 = document.createElement('b'); h3.className = 'rk-dn'; h3.textContent = rkName(r.n);
  const sub = document.createElement('span'); sub.textContent = t('prof.rank', { n: r.n });
  ht.append(h3, sub); head.append(big, ht);
  const ul = document.createElement('ul'); ul.className = 'rk-perks';
  const li = (txt: string, ic: string) => { const e = document.createElement('li'); const i = document.createElement('i'); i.className = 'pc-ic'; i.innerHTML = pix(ic); e.append(i, document.createTextNode(txt)); ul.append(e); };
  // 1.0.8: wear limit and the shop items this rank opens
  const unlock = SHOP_ITEMS.filter((x) => x.rank === r.n).map((x) => t('shopi.' + x.id));
  const wear = t('rk.p.wear', { n: WEAR_LIMIT[r.n - 1] }) + (unlock.length ? ' · ' + t('rk.p.unlock', { i: unlock.join(', ') }) : '');
  if (r.n === 1) { li(t('rk.p.r1'), 'users'); li(wear, 'shirt'); }
  else {
    li(wear, 'shirt');
    li(t('rk.p.pool', { pool: r.pool, daily: r.daily }), 'cal');
    li(t('rk.p.bw', { pc: Math.round((r.bw - 1) * 100) }), 'trophy');
    li(t('rk.p.badge'), 'star');
    li(t('rk.p.r' + r.n), 'c_nick');
    if (r.candy) li(t('rk.p.candy', { c: r.candy, pc: Math.round((r.bw - 1) * 100) }), 'pumpkin');
    if (r.hw) li(t('rk.p.hwOnly'), 'cal');
  }
  const foot = document.createElement('div'); foot.className = 'rk-df';
  if (r.n > 1) { const pays = document.createElement('div'); pays.className = 'rk-pays'; pays.textContent = r.cur === 'candy' ? t('rk.paysC', { p: r.price, pool: r.pool }) : t('rk.pays', { p: r.price, pool: r.pool }); foot.append(pays); }
  const buy = document.createElement('button'); buy.className = 'btn rk-buy';
  const candy = r.cur === 'candy', bal = candy ? shopState?.candy ?? 0 : shopState?.bal ?? d?.bal ?? 0;
  if (r.n <= cur) { buy.textContent = r.n === cur ? t('rk.your') : '\u2713 ' + t('rk.got'); buy.disabled = true; }
  else if (cur < prevRank(r.n)) { buy.textContent = t('rk.needPrev', { n: prevRank(r.n) }); buy.disabled = true; }
  else if (r.hw && !dev && !shopState?.hw) { buy.textContent = t('rk.hwOff'); buy.disabled = true; }
  else if (!dev && bal < r.price) { buy.textContent = t(candy ? 'rk.fundsC' : 'rk.funds', { p: r.price }); buy.disabled = true; }
  else { buy.append(document.createTextNode(dev ? t('rk.buyFree') : t('rk.buy', { p: r.price })), ...(dev ? [] : [candy ? candyIc() : murIc()])); buy.onclick = () => void doBuyRank(r.n); }
  foot.append(buy);
  if (r.n > 1) { const sp = document.createElement('div'); sp.className = 'rk-sup'; sp.textContent = t('rk.support'); foot.append(sp); }
  det.replaceChildren(head, ul, foot);
}
async function doBuyRank(n: number) {
  if (rkBusy) return; rkBusy = true;
  try { profData = await buyRank(n); markRank(profData.nick, profData.rank); if (shopState) setBalance(profData.bal, profData.candy); await loadShop(); rkSel = nextRank(profData.rank) || profData.rank; rkMsg(t('rk.bought', { n }), 'ok'); burstRank(n); }
  catch (e) { const c = e instanceof AuthError ? e.code : ''; rkMsg(c === 'funds' ? t(rankDef(n).cur === 'candy' ? 'rk.fundsC' : 'rk.funds', { p: rankDef(n).price }) : c === 'season' ? t('rk.hwOff') : t('rk.err'), 'err'); }
  rkBusy = false; renderProfile(); syncProfileChip();
}
async function doClaim() {
  if (rkBusy) return; rkBusy = true;
  try { profData = await claimRank(); if (shopState) setBalance(profData.bal, profData.candy); rkMsg(t('rk.got1', { n: profData.got ?? 0 }) + (profData.gotC ? ' · ' + t('shop.candyWin', { n: profData.gotC }) : ''), 'ok'); }
  catch { rkMsg(t('rk.err'), 'err'); try { profData = await fetchProfile(); } catch { /* */ } }
  rkBusy = false; renderProfile();
}
/** a short burst of rank-coloured sparkles over the details card */
function burstRank(n: number) {
  const det = $('rk-detail'), c = rankDef(n).color;
  for (let i = 0; i < 18; i++) {
    const s = document.createElement('i'); s.className = 'rk-spark';
    s.style.cssText = `left:${10 + Math.random() * 80}%;top:${20 + Math.random() * 50}%;background:${c};--dx:${(Math.random() - 0.5) * 120}px;--dy:${-40 - Math.random() * 90}px;animation-delay:${Math.random() * 0.25}s`;
    det.append(s); setTimeout(() => s.remove(), 1400);
  }
}
$('btn-profile-back').onclick = () => show('title');
$('prof-skins').onclick = () => openSkins();
onSkinChange(() => { syncProfileChip(); if (!$('profile').classList.contains('hidden')) renderProfile(); });
onShop(() => { if (!$('profile').classList.contains('hidden')) { renderProfile(); profView?.setCos(myCos()); } });
onLanguageChange(() => { syncProfileChip(); if (!$('profile').classList.contains('hidden')) renderProfile(); });
document.querySelectorAll<HTMLElement>('#profile [data-pix]').forEach((el) => { el.innerHTML = pix(el.dataset.pix!); });
syncProfileChip();
if (getAccount()) void fetchProfile().then((p) => { profData = p; markRank(p.nick, p.rank); syncProfileChip(); }).catch(() => {});
// dev builds only: test hooks for Granny's Forest (stripped from production)
if (import.meta.env.DEV) (window as any).__gr = { me: () => online?.pid, ev: (m: any) => pnEvent(m), st: () => grS, pl: () => player, rp: () => remotes, ui: grUi, fx: () => grFx, spec: () => bw?.spec };

// 1.1.0 fix: the game cards on the title screen must never overlap - flatter cards, then 3 columns, then scrolling
{
  const grid = document.querySelector<HTMLElement>('#title .bm-grid');
  if (grid) {
    let busyFit = false;
    const fit = () => {
      if (busyFit) return; busyFit = true;
      grid.classList.remove('t1', 't2');
      const sv = grid.querySelector<HTMLElement>('.g-sv'); sv?.classList.remove('w2', 'w3');
      const over = () => grid.scrollHeight > grid.clientHeight + 2;
      if (innerHeight > 560 && over()) {
        grid.classList.add('t1');
        if (over() && grid.clientWidth >= 460) { grid.classList.remove('t1'); grid.classList.add('t2');
          // fill the rows: the survival servers card gets wider when the cards do not split into full rows of 3
          const n = [...grid.querySelectorAll<HTMLElement>('.bm-card:not(.feat)')].filter((e) => e.offsetParent).length;
          if (n % 3) sv?.classList.add(n % 3 === 2 ? 'w2' : 'w3');
          if (over()) grid.classList.add('t1'); }
      }
      requestAnimationFrame(() => { busyFit = false; });
    };
    new ResizeObserver(fit).observe(grid.parentElement ?? grid);
    addEventListener('resize', fit);
    new MutationObserver(fit).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    setTimeout(fit, 500);
  }
}
// dev builds only: test hook (stripped from production)
if (import.meta.env.DEV) (window as any).__cm = { start: (s: string) => startGame(s, false), hp: () => hp, food: () => food, mode: () => mode, pl: () => player, keys, cheat, die: () => hp, world: () => world, bw: (k: string) => startBedWars(k as any), isBw: () => !!bw, term: (x: number, y: number, z: number) => openTerm(x, y, z), use: () => { useQueued = true; }, tgt: () => target, held: () => heldStack(), give: (id: number) => { inv.slots[sel] = { id, count: 1 }; buildHotbar(); updateHand(); }, off: () => isOfficial(), join: (a: string, pt: number) => { mAddr.value = a; mPort.value = String(pt); void joinFromForm(); }, setHp: (v: number) => { hp = v; }, sceneRef: () => scene, show: (s: string) => show(s), info: () => ({ mem: renderer.info.memory, ren: renderer.info.render, prog: renderer.info.programs?.length, chunks: world ? (world as any).chunks.size : 0, heap: (performance as any).memory?.usedJSHeapSize, scene: scene.children.length, tr: (() => { const m: Record<string, number> = {}; scene.traverse((o: any) => { if (o.geometry) { const k = o.geometry.type + ':' + (o.parent?.type ?? '') + ':' + (o.parent?.parent ? o.parent.parent.type : ''); m[k] = (m[k] || 0) + 1; } }); return m; })() }) };

// ---- 1.1.1: temporary notice - accounts / shop / admin are down until the daily Cloudflare limit resets (00:00 UTC = 03:00 MSK)
{
  const UNTIL = Date.parse('2026-10-11T00:10:00Z');
  if (Date.now() < UNTIL && !localStorage.getItem('cubemoor.restSeen')) {
    const ru = getLang() === 'ru';
    const o = document.createElement('div'); o.className = 'outage-ov';
    const b = document.createElement('div'); b.className = 'outage-box';
    const h = document.createElement('h2'); h.textContent = ru ? '💜 Данные в сохранности' : '💜 Your data is safe';
    const p = document.createElement('div'); p.className = 'outage-txt';
    p.innerHTML = ru
      ? '<p><b>Ничего не потеряно!</b> Ваши аккаунты, мурики, покупки, друзья и сообщения в сохранности.</p>'
        + '<p>До <b>03:00 по Москве</b> старый сервер аккаунтов отдыхает (дневной лимит). Пока можно играть на <b>временном аккаунте</b> - он нужен только до 03:00.</p>'
        + '<p>После 03:00 всё вернётся <b>само</b>: войдите в свой старый аккаунт, официальный сервер снова будет со старым миром и спавном.</p>'
        + '<p>Спасибо за терпение! 💜</p>'
      : '<p><b>Nothing is lost!</b> Your accounts, murites, purchases, friends and messages are safe.</p>'
        + '<p>Until <b>00:00 UTC</b> the old account server is resting (daily limit). Meanwhile you can play on a <b>temporary account</b> - it is only needed until then.</p>'
        + '<p>After that everything comes back <b>by itself</b>: log in to your old account, the official server gets its old world with the spawn back.</p>'
        + '<p>Thanks for your patience! 💜</p>';
    const go = document.createElement('button'); go.className = 'btn'; go.textContent = ru ? 'Понятно' : 'Got it';
    go.onclick = () => { localStorage.setItem('cubemoor.restSeen', '1'); o.remove(); };
    b.append(h, p, go); o.append(b); document.body.append(o);
  }
}

// Frost: do not replace the current screen, including an active pause menu.
function mountFrost(){
 const dialog=$<HTMLDialogElement>('ice-contact'),status=dialog.querySelector('output')!;
 const ru=()=>getLang()==='ru';
 function labels(){
   document.querySelectorAll<HTMLElement>('[data-frost-ru]').forEach(el=>el.textContent=(ru()?el.dataset.frostRu:el.dataset.frostEn) || '');
   iceRefresh.title=ru()?'Обновить статус сервера':'Refresh server status';
   iceRefresh.setAttribute('aria-label',iceRefresh.title);
 }
 labels();onLanguageChange(labels);
 document.querySelectorAll<HTMLButtonElement>('#online .ice-help').forEach(btn=>btn.onclick=()=>{
   if(obJoining||$('online').classList.contains('hidden')||dialog.hasAttribute('open')||document.querySelector('#cm-release[open]'))return;
   status.textContent='';if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
 });
 $('ice-close').onclick=()=>{if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');};
 window.addEventListener('keydown',e=>{if(dialog.hasAttribute('open')){e.stopImmediatePropagation();if(e.key==='Escape'){e.preventDefault();$('ice-close').click();}}},true);
 $('ice-copy').onclick=async()=>{
   try{await navigator.clipboard.writeText('cubemoor@proton.me');status.textContent=ru()?'Адрес скопирован':'Address copied';}
   catch{const r=document.createRange();r.selectNodeContents(dialog.querySelector('strong')!);const sel=window.getSelection();sel?.removeAllRanges();sel?.addRange(r);status.textContent=ru()?'Скопируйте выделенный адрес':'Copy the selected address';}
 };
 document.querySelectorAll('#options .otab').forEach(t=>t.setAttribute('aria-pressed',String(t.classList.contains('on'))));
}
mountFrost();

// Separate browsing context keeps the beta controls out of the world input handlers.
$('ob-games').onclick = () => {
  if (obJoining || document.getElementById('beta-room')) return;
  const room = document.createElement('dialog'); room.id = 'beta-room';
  const frame = document.createElement('iframe'); frame.title = 'Игры BETA';
  frame.src = './signal.html'; room.append(frame); document.body.append(room);
  const leave = () => { if(room.open) room.close(); };
  const receive = (ev: MessageEvent) => {
    if (ev.source === frame.contentWindow && ev.origin === location.origin && ev.data === 'signal:back') leave();
  };
  window.addEventListener('message',receive);
  room.onclose = () => {window.removeEventListener('message', receive); room.remove(); $('ob-games').focus();};
  room.showModal(); frame.focus();
};
