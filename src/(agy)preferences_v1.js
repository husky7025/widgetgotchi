// (agy) preferences v1
const DecorFit = require('./renderer/(agy)decorFit_v1');
const flags = ['autoHide','lowPower','shortcuts','breaks','footprints','house','rare','talk'];
const MENU_IDS = ['timer', 'todo', 'calendar', 'capture', 'favorites', 'calc', 'memo', 'clipboard'];
const CHARACTERS = [...Object.keys(require('./renderer/(agy)zodiac_v1')), 'custom'];
const legacy = {cat:'rat',bot:'ox',slime:'snake',puppy:'dog',panda:'sheep',otter:'monkey'};

function sanitize(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  if (require('./renderer/(agy)todoReminder_v1').modes.includes(raw.todoReminder)) out.todoReminder = raw.todoReminder;
  for (const key of flags.concat('alwaysOnTop')) if (typeof raw[key] === 'boolean') out[key] = raw[key];
  if (typeof raw.petName === 'string' && raw.petName.trim()) out.petName = raw.petName.trim().slice(0,6);
  if ([.85,1,1.25,1.5,2].includes(raw.scale)) out.scale = raw.scale;
  if (['taskbar','stay','free'].includes(raw.roamMode)) out.roamMode = raw.roamMode;
  if (CHARACTERS.includes(raw.character)) out.character = raw.character;
  else if (typeof raw.character === 'string' && Object.hasOwn(legacy, raw.character)) out.character = legacy[raw.character];
  if (['위젯냥','위젯봇','위젯젤리'].includes(out.petName)) out.petName = '띠동이';
  if (/^custom-character-\d+\.(png|jpe?g|gif|webp)$/.test(raw.customImage) && typeof raw.customImage==='string') out.customImage = raw.customImage;
  if (Array.isArray(raw.images)) out.images=raw.images.filter(i=>typeof i?.file==='string' && /^custom-character-\d+\.(png|jpe?g|gif|webp)$/.test(i.file)).map(i=>({file:i.file,label:String(i.label||'내 이미지').slice(0,32)}));
  if (Array.isArray(raw.menuItems)) {
    const legacy = raw.menuItems.some(id=>['web','kakao','app'].includes(id));
    const ids = legacy ? [...MENU_IDS] : [...new Set(raw.menuItems.filter(id => MENU_IDS.includes(id)))];
    if (ids.length) out.menuItems = ids;
  }
  if (Number.isFinite(raw.opacity)) out.opacity = Math.max(.35, Math.min(1,raw.opacity));
  if (typeof raw.monitorId==='string') out.monitorId = raw.monitorId;
  if (raw.wardrobe && typeof raw.wardrobe === 'object') out.wardrobe = Object.fromEntries(Object.entries(raw.wardrobe).filter(([k,v])=>/^[a-zA-Z]+$/.test(k) && (v===null || Number.isInteger(v))));
  if (raw.decorFit !== undefined) out.decorFit = DecorFit.sanitize(raw.decorFit);
  return out;
}
const { createTransfer } = require('./(agy)backup_v1');
const transfer = createTransfer(raw => {
  const next = sanitize(raw);
  if (!next.menuItems) next.menuItems = [...MENU_IDS];
  next.menuVersion = 2;
  if (!next.character) next.character = 'rat';
  return next;
});
module.exports = {sanitize, transfer, MENU_IDS};
