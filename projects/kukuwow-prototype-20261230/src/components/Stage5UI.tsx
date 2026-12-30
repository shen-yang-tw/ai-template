'use client';

import { useMemo, useState } from 'react';
import type { Customization } from '@/lib/customize';
import {
  AGES, BODY_TYPES, GROWTH_SPEEDS, HAIR_COLORS, HAIR_STYLES, OUTFITS, PET_FUR_COLORS, PET_PATTERNS, PET_SOUNDS,
  PET_SPECIES, PLANT_SPECIES, POT_STYLES, SKIN_TONES, VOICES,
} from '@/lib/customize';
import type { InstalledPackage, ProductPackage } from '@/lib/packages';

export function RoundIcon({ name }: { name: string }) {
  const common = { width: 32, height: 32, viewBox: '0 0 32 32', fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  if (name === 'ai') return (<svg {...common} data-icon="ai"><circle cx="16" cy="11" r="5" /><path d="M6 27c1-6 5-9 10-9s9 3 10 9" /><path d="M24 5l1.5 3 3 1.5-3 1.5L24 14l-1.5-3-3-1.5 3-1.5z" strokeWidth={1.6}/></svg>);
  if (name === 'engineer') return (<svg {...common} data-icon="engineer"><rect x="4" y="6" width="24" height="20" rx="3" /><path d="M9 13l3 3-3 3M15 19h7" /></svg>);
  if (name === 'sound') return (<svg {...common} data-icon="sound"><path d="M5 13h5l6-5v16l-6-5H5z" /><path d="M21 11c2 2 2 8 0 10M25 8c4 4 4 12 0 16" /></svg>);
  if (name === 'replay') return (<svg {...common} data-icon="replay"><path d="M7 8v6h6" /><path d="M7 14a10 10 0 1 1 2 8" /></svg>);
  if (name === 'caps') return (<svg {...common} data-icon="caps"><path d="M6 18a10 10 0 1 1 20 0" /><path d="M9 18h14v4H9z" /><path d="M13 22v4M19 22v4" /></svg>);
  if (name === 'shop') return (<svg {...common} data-icon="shop"><path d="M5 11l2-5h18l2 5" /><path d="M5 11v14h22V11" /><path d="M11 25v-7h10v7" /><path d="M5 11c2 3 6 3 8 0 2 3 6 3 8 0 2 3 6 3 8 0" /></svg>);
  return (<svg {...common} data-icon="more"><circle cx="16" cy="8" r="2" /><circle cx="16" cy="16" r="2" /><circle cx="16" cy="24" r="2" /></svg>);
}

export function ShopModal({
  lang, store, installed, onClose, onInstall, onUninstall, onUpdate, onRollback,
}: {
  lang: 'zh' | 'en';
  store: ProductPackage[];
  installed: InstalledPackage[];
  onClose: () => void;
  onInstall: (id: string, consent: boolean) => void;
  onUninstall: (id: string) => void;
  onUpdate: (id: string) => void;
  onRollback: (id: string, version: string) => void;
}) {
  const [tab, setTab] = useState<'official' | 'user'>('official');
  const [q, setQ] = useState('');
  const [consentId, setConsentId] = useState<string | null>(null);
  const zh = lang === 'zh';
  const official = [
    { id: 'official-home-pack', name: zh ? '官方暖居主題包' : 'Official Cozy Home Theme', type: 'theme', author: 'Kukuwow Official', version: '1.0.0', desc: zh ? '暖米色水彩首頁風格與角色預設。' : 'Warm watercolor home theme and character presets.' },
    { id: 'official-voice-pack', name: zh ? '官方語音角色包' : 'Official Voice Pack', type: 'widget-config', author: 'Kukuwow Official', version: '1.0.0', desc: zh ? '語音聲線與語速預設。' : 'Voice presets for characters.' },
    { id: 'official-garden-pack', name: zh ? '官方花園植物包' : 'Official Garden Pack', type: 'plant-preset', author: 'Kukuwow Official', version: '1.0.0', desc: zh ? '五種植物與盆器預設。' : 'Five plant species and pot presets.' },
  ];
  const list = store.filter((p) => !q.trim() || `${p.name} ${p.description} ${p.author}`.toLowerCase().includes(q.trim().toLowerCase()));
  const installedIds = new Set(installed.map((i) => i.id));
  const i18n = zh
    ? { title: '平台商店', official: '官方商品區', user: '使用者創作區', search: '搜尋商品或作者…', install: '安裝', uninstall: '移除', update: '更新', rollback: '回復舊版', installed: '已安裝', consentTitle: '安裝權限說明', consentBody: '這個成品包只會讀寫自己的範圍（kw_pkg_<id>_），不會讀取你的專案檔案或其他物件資料。', agree: '同意並安裝', cancel: '取消', empty: '目前沒有符合的商品；小精靈完成任務後會自動上架到這裡。', version: '版本', author: '作者', perms: '權限', skeleton: '商店頁面骨架已就緒，正式商品陸續上架。' }
    : { title: 'Platform Store', official: 'Official items', user: 'User creations', search: 'Search items or authors…', install: 'Install', uninstall: 'Uninstall', update: 'Update', rollback: 'Rollback', installed: 'Installed', consentTitle: 'Install permission notice', consentBody: 'This package can only read/write its own scope (kw_pkg_<id>_) and cannot access your project files or other items.', agree: 'Agree & install', cancel: 'Cancel', empty: 'No matching items yet. Items made by the sprite appear here automatically.', version: 'Version', author: 'Author', perms: 'Permissions', skeleton: 'Store skeleton is ready; official items coming soon.' };
  return (
    <div className="modal-backdrop shop-backdrop" data-testid="shop-modal" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="modal-panel shop-panel" role="dialog" aria-label={i18n.title}>
        <div className="card-head">
          <span className="card-head-title">🛍️ {i18n.title}</span>
          <button type="button" className="icon-close" data-testid="shop-close" aria-label="close" onClick={onClose}>✕</button>
        </div>
        <div className="shop-tabs">
          <button type="button" className={`chip-btn${tab === 'official' ? ' chip-primary' : ''}`} data-testid="shop-tab-official" onClick={() => setTab('official')}>{i18n.official}</button>
          <button type="button" className={`chip-btn${tab === 'user' ? ' chip-primary' : ''}`} data-testid="shop-tab-user" onClick={() => setTab('user')}>{i18n.user} ({store.length})</button>
        </div>
        <input className="text-input shop-search" data-testid="shop-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={i18n.search} aria-label={i18n.search} />
        {tab === 'official' ? (
          <div className="shop-list" data-testid="shop-official-list">
            {official.filter((o) => !q.trim() || `${o.name} ${o.desc} ${o.author}`.toLowerCase().includes(q.trim().toLowerCase())).map((o) => (
              <article key={o.id} className="shop-card" data-testid={`shop-official-${o.id}`}>
                <div className="shop-card-head"><span className="shop-icon">📦</span><strong>{o.name}</strong><span className="shop-version">v{o.version}</span></div>
                <p className="muted">{o.desc}</p>
                <div className="shop-meta">{i18n.author}: {o.author} · {i18n.perms}: read:own, write:own</div>
                <button type="button" className="chip-btn" disabled>{zh ? '即將推出' : 'Coming soon'}</button>
              </article>
            ))}
            <p className="muted">{i18n.skeleton}</p>
          </div>
        ) : (
          <div className="shop-list" data-testid="shop-user-list">
            {list.length === 0 && <p className="muted">{i18n.empty}</p>}
            {list.map((p) => {
              const inst = installed.find((i) => i.id === p.id);
              const isInst = installedIds.has(p.id);
              return (
                <article key={p.id} className="shop-card" data-testid={`shop-card-${p.id}`} data-version={p.version}>
                  <div className="shop-card-head"><span className="shop-icon">✨</span><strong>{p.name}</strong><span className="shop-version" data-testid={`shop-version-${p.id}`}>v{p.version}</span></div>
                  <p className="muted">{p.description}</p>
                  <div className="shop-meta">{i18n.author}: {p.author} · {i18n.version}: {p.version} · {i18n.perms}: {p.permissions.join(', ')}</div>
                  {isInst && <div className="shop-installed" data-testid={`shop-installed-${p.id}`}>{i18n.installed} {inst?.version ? `v${inst.version}` : ''}</div>}
                  <div className="shop-actions">
                    {!isInst ? (
                      <button type="button" className="chip-btn chip-primary" data-testid={`shop-install-${p.id}`} onClick={() => setConsentId(p.id)}>{i18n.install}</button>
                    ) : (
                      <>
                        <button type="button" className="chip-btn" data-testid={`shop-uninstall-${p.id}`} onClick={() => onUninstall(p.id)}>{i18n.uninstall}</button>
                        <button type="button" className="chip-btn" data-testid={`shop-update-${p.id}`} onClick={() => onUpdate(p.id)}>{i18n.update}</button>
                        {p.history.length > 0 && (
                          <button type="button" className="chip-btn" data-testid={`shop-rollback-${p.id}`} onClick={() => onRollback(p.id, p.history[p.history.length - 1].version)}>{i18n.rollback} v{p.history[p.history.length - 1].version}</button>
                        )}
                      </>
                    )}
                  </div>
                  {consentId === p.id && (
                    <div className="package-consent" data-testid={`package-consent-${p.id}`}>
                      <strong>{i18n.consentTitle}</strong>
                      <p className="muted">{i18n.consentBody}</p>
                      <div className="shop-actions">
                        <button type="button" className="chip-btn chip-primary" data-testid={`shop-consent-yes-${p.id}`} onClick={() => { onInstall(p.id, true); setConsentId(null); }}>{i18n.agree}</button>
                        <button type="button" className="chip-btn" data-testid={`shop-consent-no-${p.id}`} onClick={() => setConsentId(null)}>{i18n.cancel}</button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export function CustomizePanel({
  lang, customization, onChange, onClose, onToast,
}: {
  lang: 'zh' | 'en';
  customization: Customization;
  onChange: (next: Customization) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}) {
  const zh = lang === 'zh';
  const [photoConsent, setPhotoConsent] = useState(false);
  const label = (o: { zh: string; en: string }) => (zh ? o.zh : o.en);
  const update = (patch: Partial<Customization>) => onChange({ ...customization, ...patch, updatedAt: Date.now() });
  const setChar = (k: keyof Customization['character'], v: string) => update({ character: { ...customization.character, [k]: v } });
  const setPet = (k: keyof Customization['pet'], v: string) => update({ pet: { ...customization.pet, [k]: v } });
  const setPlant = (k: keyof Customization['plant'], v: string) => update({ plant: { ...customization.plant, [k]: v } });
  const onPhoto = (file: File | undefined) => {
    if (!file) return;
    if (!photoConsent) { onToast(zh ? '請先勾選同意將照片僅用於本機 AI 角色參考' : 'Please agree to local-only photo use first'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result || '');
      if (!url.startsWith('data:image/') || url.length > 300000) { onToast(zh ? '照片太大或格式不支援（限 300KB）' : 'Photo too large or unsupported (max 300KB)'); return; }
      setChar('photoDataUrl', url);
      onToast(zh ? '已本機預覽照片；免費圖像額度不足，未自動上傳產生 8 角度（限制見報告）' : 'Local preview saved; free image quota unavailable, not sent to generate 8 views (see limits)');
    };
    reader.readAsDataURL(file);
  };
  return (
    <div className="modal-backdrop customize-backdrop" data-testid="customize-panel" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="modal-panel customize-modal" role="dialog" aria-label={zh ? '角色、動物與植物自訂' : 'Character, pet & plant customization'}>
        <div className="card-head">
          <span className="card-head-title">🎨 {zh ? '角色／動物／植物自訂' : 'Character / Pet / Plant Customize'}</span>
          <button type="button" className="icon-close" data-testid="customize-close" aria-label="close" onClick={onClose}>✕</button>
        </div>
        <div className="customize-preview" data-testid="customize-preview">
          <div className="cp-char" style={{ height: `${Math.round(90 * ((BODY_TYPES.find((b) => b.id === customization.character.bodyType)?.heightFactor) || 1))}px`, background: HAIR_COLORS.find((c) => c.id === customization.character.hairColor)?.hex || '#3a2a1a' }}>
            <span style={{ background: SKIN_TONES.find((s) => s.id === customization.character.skinTone)?.hex || '#f1cba8' }}>🙂</span>
          </div>
          <div>🧑 {HAIR_STYLES.find((x) => x.id === customization.character.hairStyle)?.zh && label(HAIR_STYLES.find((x) => x.id === customization.character.hairStyle)!)} · {label(OUTFITS.find((x) => x.id === customization.character.outfit)!)} · {label(AGES.find((x) => x.id === customization.character.age)!)} · {label(VOICES.find((x) => x.id === customization.character.voice)!)}</div>
          <div>🐾 {label(PET_SPECIES.find((x) => x.id === customization.pet.species)!)} · {zh || customization.pet.name !== '小橘' ? customization.pet.name : 'Mikan'} · {label(PET_FUR_COLORS.find((x) => x.id === customization.pet.furColor)!)} · {label(PET_PATTERNS.find((x) => x.id === customization.pet.pattern)!)}</div>
          <div>🪴 {label(PLANT_SPECIES.find((x) => x.id === customization.plant.species)!)} · {zh || customization.plant.name !== '小花' ? customization.plant.name : 'Blossom'} · {label(POT_STYLES.find((x) => x.id === customization.plant.potStyle)!)} · {label(GROWTH_SPEEDS.find((x) => x.id === customization.plant.growthSpeed)!)}</div>
        </div>
        <h4>🧑 {zh ? '角色' : 'Character'}</h4>
        <div className="cz-row"><span>{zh ? '髮型' : 'Hair style'}</span><div className="pill-grid">{HAIR_STYLES.map((o) => <button key={o.id} type="button" className={`choice-pill${customization.character.hairStyle === o.id ? ' is-active' : ''}`} data-testid={`cz-hairStyle-${o.id}`} onClick={() => setChar('hairStyle', o.id)}>{label(o)}</button>)}</div></div>
        <div className="cz-row"><span>{zh ? '髮色' : 'Hair color'}</span><div className="pill-grid">{HAIR_COLORS.map((o) => <button key={o.id} type="button" className={`choice-pill${customization.character.hairColor === o.id ? ' is-active' : ''}`} data-testid={`cz-hairColor-${o.id}`} onClick={() => setChar('hairColor', o.id)}>{label(o)}</button>)}</div></div>
        <div className="cz-row"><span>{zh ? '膚色' : 'Skin tone'}</span><div className="pill-grid">{SKIN_TONES.map((o) => <button key={o.id} type="button" className={`choice-pill${customization.character.skinTone === o.id ? ' is-active' : ''}`} data-testid={`cz-skinTone-${o.id}`} onClick={() => setChar('skinTone', o.id)}>{label(o)}</button>)}</div></div>
        <div className="cz-row"><span>{zh ? '服裝' : 'Outfit'}</span><div className="pill-grid">{OUTFITS.map((o) => <button key={o.id} type="button" className={`choice-pill${customization.character.outfit === o.id ? ' is-active' : ''}`} data-testid={`cz-outfit-${o.id}`} onClick={() => setChar('outfit', o.id)}>{label(o)}</button>)}</div></div>
        <div className="cz-row"><span>{zh ? '身高體型' : 'Body'}</span><div className="pill-grid">{BODY_TYPES.map((o) => <button key={o.id} type="button" className={`choice-pill${customization.character.bodyType === o.id ? ' is-active' : ''}`} data-testid={`cz-body-${o.id}`} onClick={() => setChar('bodyType', o.id)}>{label(o)}</button>)}</div></div>
        <div className="cz-row"><span>{zh ? '年齡' : 'Age'}</span><div className="pill-grid">{AGES.map((o) => <button key={o.id} type="button" className={`choice-pill${customization.character.age === o.id ? ' is-active' : ''}`} data-testid={`cz-age-${o.id}`} onClick={() => setChar('age', o.id)}>{label(o)}</button>)}</div></div>
        <div className="cz-row"><span>{zh ? '聲音' : 'Voice'}</span><div className="pill-grid">{VOICES.map((o) => <button key={o.id} type="button" className={`choice-pill${customization.character.voice === o.id ? ' is-active' : ''}`} data-testid={`cz-voice-${o.id}`} onClick={() => setChar('voice', o.id)}>{label(o)}</button>)}</div></div>
        <div className="cz-photo">
          <label className="field-label">{zh ? '上傳照片（T2-Local 只存本機）產生專屬角色' : 'Upload photo (T2-Local only) for custom character'}</label>
          <label className="photo-consent"><input type="checkbox" data-testid="cz-photo-consent" checked={photoConsent} onChange={(e) => setPhotoConsent(e.target.checked)} /> {zh ? '同意照片僅在本機預覽；若送往 AI 需另行同意' : 'Agree photo is local preview only; sending to AI needs separate consent'}</label>
          <input type="file" accept="image/*" data-testid="cz-photo-input" onChange={(e) => onPhoto(e.target.files?.[0])} />
          {customization.character.photoDataUrl && (<div className="photo-preview" data-testid="cz-photo-preview"><img src={customization.character.photoDataUrl} alt="preview" /></div>)}
          <p className="muted">{zh ? '目前免費圖像模型無 image-reference 額度，照片僅本機預覽不冒充已生成 8 角度。' : 'Free image-reference quota unavailable; photo stays local and is not claimed to generate 8 angles.'}</p>
        </div>
        <h4>🐾 {zh ? '動物' : 'Pet'}</h4>
        <div className="cz-row"><span>{zh ? '種類' : 'Species'}</span><div className="pill-grid">{PET_SPECIES.map((o) => <button key={o.id} type="button" className={`choice-pill${customization.pet.species === o.id ? ' is-active' : ''}`} data-testid={`cz-pet-species-${o.id}`} onClick={() => setPet('species', o.id)}>{label(o)}</button>)}</div></div>
        <div className="cz-row"><span>{zh ? '毛色' : 'Fur color'}</span><div className="pill-grid">{PET_FUR_COLORS.map((o) => <button key={o.id} type="button" className={`choice-pill${customization.pet.furColor === o.id ? ' is-active' : ''}`} data-testid={`cz-pet-fur-${o.id}`} onClick={() => setPet('furColor', o.id)}>{label(o)}</button>)}</div></div>
        <div className="cz-row"><span>{zh ? '花紋' : 'Pattern'}</span><div className="pill-grid">{PET_PATTERNS.map((o) => <button key={o.id} type="button" className={`choice-pill${customization.pet.pattern === o.id ? ' is-active' : ''}`} data-testid={`cz-pet-pattern-${o.id}`} onClick={() => setPet('pattern', o.id)}>{label(o)}</button>)}</div></div>
        <div className="cz-row"><span>{zh ? '叫聲' : 'Sound'}</span><div className="pill-grid">{PET_SOUNDS.map((o) => <button key={o.id} type="button" className={`choice-pill${customization.pet.sound === o.id ? ' is-active' : ''}`} data-testid={`cz-pet-sound-${o.id}`} onClick={() => setPet('sound', o.id)}>{label(o)}</button>)}</div></div>
        <div className="cz-row"><span>{zh ? '名字' : 'Name'}</span><input className="text-input" data-testid="cz-pet-name" maxLength={24} value={customization.pet.name} onChange={(e) => setPet('name', e.target.value)} /></div>
        <h4>🪴 {zh ? '植物' : 'Plant'}</h4>
        <div className="cz-row"><span>{zh ? '種類' : 'Species'}</span><div className="pill-grid">{PLANT_SPECIES.map((o) => <button key={o.id} type="button" className={`choice-pill${customization.plant.species === o.id ? ' is-active' : ''}`} data-testid={`cz-plant-species-${o.id}`} onClick={() => setPlant('species', o.id)}>{label(o)}</button>)}</div></div>
        <div className="cz-row"><span>{zh ? '盆器' : 'Pot style'}</span><div className="pill-grid">{POT_STYLES.map((o) => <button key={o.id} type="button" className={`choice-pill${customization.plant.potStyle === o.id ? ' is-active' : ''}`} data-testid={`cz-pot-${o.id}`} onClick={() => setPlant('potStyle', o.id)}>{label(o)}</button>)}</div></div>
        <div className="cz-row"><span>{zh ? '生長速度' : 'Growth speed'}</span><div className="pill-grid">{GROWTH_SPEEDS.map((o) => <button key={o.id} type="button" className={`choice-pill${customization.plant.growthSpeed === o.id ? ' is-active' : ''}`} data-testid={`cz-growth-${o.id}`} onClick={() => setPlant('growthSpeed', o.id)}>{label(o)}</button>)}</div></div>
        <div className="cz-row"><span>{zh ? '名字' : 'Name'}</span><input className="text-input" data-testid="cz-plant-name" maxLength={24} value={customization.plant.name} onChange={(e) => setPlant('name', e.target.value)} /></div>
        <div className="model-search-row"><button type="button" className="chip-btn chip-primary" data-testid="customize-done" onClick={onClose}>{zh ? '完成並套用' : 'Done & apply'}</button></div>
      </section>
    </div>
  );
}

export function MicPermissionModal({ lang, onAllow, onCancel }: { lang: 'zh' | 'en'; onAllow: () => void; onCancel: () => void }) {
  const zh = lang === 'zh';
  return (
    <div className="modal-backdrop" data-testid="mic-permission-explainer" onClick={(e) => { if (e.target === e.currentTarget) onCancel(); }}>
      <section className="modal-panel" role="dialog">
        <div className="card-head"><span className="card-head-title">🎙️ {zh ? '麥克風權限說明' : 'Microphone permission'}</span></div>
        <p className="ai-intro">{zh ? '我們需要使用麥克風把你的語音轉成文字，讓你和角色即時對話；音訊只在你的裝置處理（不經平台伺服器），你可以隨時取消。' : 'We need the microphone to turn your speech into text for live conversation with characters; audio stays on your device (no platform server), and you can cancel anytime.'}</p>
        <p className="muted">{zh ? '不同意的話也可以直接用下方文字框聊天，不會卡住。' : 'If you decline, you can still chat by typing below—nothing gets blocked.'}</p>
        <div className="model-search-row">
          <button type="button" className="chip-btn chip-primary" data-testid="mic-allow-btn" onClick={onAllow}>🎙️ {zh ? '同意並開始說話' : 'Allow & speak'}</button>
          <button type="button" className="chip-btn" data-testid="mic-deny-btn" onClick={onCancel}>{zh ? '不同意，用打字' : 'Decline, type instead'}</button>
        </div>
      </section>
    </div>
  );
}
