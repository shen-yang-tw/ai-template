// stage6.test.ts — 第六階段純函式與國際化測試
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OUTFITS, PET_SPECIES, defaultCustomization, petDisplayName, sanitizeCustomization,
} from '../../src/lib/customize.ts';
import { localPersonaReply, personaInfo } from '../../src/lib/persona.ts';
import { DICTS } from '../../src/lib/i18n.ts';

test('第六階段：角色服裝 5 種（cardigan/tee/stripe/hoodie/dress）', () => {
  assert.equal(OUTFITS.length, 5);
  assert.deepEqual(OUTFITS.map((o) => o.id).sort(), ['cardigan', 'dress', 'hoodie', 'stripe', 'tee']);
});

test('第六階段：貓狗獨立名字預設與 en 本地化', () => {
  const c = defaultCustomization();
  assert.equal(c.pet.names.cat, '小橘');
  assert.equal(c.pet.names.dog, '旺財');
  assert.equal(petDisplayName(c, 'cat', 'zh'), '小橘');
  assert.equal(petDisplayName(c, 'dog', 'zh'), '旺財');
  assert.equal(petDisplayName(c, 'cat', 'en'), 'Mikan');
  assert.equal(petDisplayName(c, 'dog', 'en'), 'Lucky');
});

test('第六階段：sanitizeCustomization 保留貓狗不同名字並相容舊資料', () => {
  const s = sanitizeCustomization({ pet: { species: 'cat', name: '咪咪', names: { cat: '咪咪', dog: '小黑' } } });
  assert.equal(s.pet.names.cat, '咪咪');
  assert.equal(s.pet.names.dog, '小黑');
  assert.notEqual(s.pet.names.cat, s.pet.names.dog);
  const legacy = sanitizeCustomization({ pet: { species: 'dog', name: '阿旺' } });
  assert.equal(legacy.pet.names.cat, '小橘');
  assert.equal(legacy.pet.names.dog, '阿旺');
  const xss = sanitizeCustomization({ pet: { names: { cat: '<script>alert(1)</script>', dog: 'x'.repeat(100) } } });
  assert.ok(!xss.pet.names.cat.includes('<script>'));
  assert.equal(xss.pet.names.dog.length, 24);
});

test('第六階段：寵物 species 維持 5 種（cat/dog/rabbit/bird/hamster）', () => {
  assert.deepEqual(PET_SPECIES.map((p) => p.id).sort(), ['bird', 'cat', 'dog', 'hamster', 'rabbit']);
});

test('第六階段：本機人設回覆非罐頭（同主題 4 次 4 種不同、男女/小精靈不同）', () => {
  const m = new Set([0, 1, 2, 3].map((v) => localPersonaReply('male', '今天想喝茶', 'zh', v)));
  const f = new Set([0, 1, 2, 3].map((v) => localPersonaReply('female', '今天想喝茶', 'zh', v)));
  const s = new Set([0, 1, 2, 3].map((v) => localPersonaReply('sprite', '今天想喝茶', 'zh', v)));
  assert.equal(m.size, 4); assert.equal(f.size, 4); assert.equal(s.size, 4);
  assert.notEqual(localPersonaReply('male', '今天想喝茶', 'zh', 0), localPersonaReply('female', '今天想喝茶', 'zh', 0));
  assert.ok(localPersonaReply('male', '好累', 'en', 0).length > 8);
  assert.ok(localPersonaReply('female', '你好', 'en', 1).length > 8);
  assert.ok(localPersonaReply('sprite', '你好', 'zh', 2).length > 8);
});

test('第六階段：personaInfo 提供人設特質（zh/en）', () => {
  for (const id of ['male', 'female', 'sprite'] as const) {
    const zh = personaInfo(id, 'zh'); const en = personaInfo(id, 'en');
    assert.ok(zh.style.length > 3 && zh.traits.length > 2 && en.style.length > 3 && en.traits.length > 2);
  }
});

test('第六階段：i18n zh/en 字典鍵完全對齊、新字串無缺', () => {
  const zhKeys = Object.keys(DICTS.zh).sort();
  const enKeys = Object.keys(DICTS.en).sort();
  assert.deepEqual(zhKeys, enKeys);
  const need = ['bathroomEmptyHint', 'petHelloNamed', 'petCardCatLine', 'petCardDogLine', 'petFeed', 'petPet', 'togetherTeaLabel', 'togetherPlayLabel', 'togetherTidyLabel', 'outfitHoodie', 'outfitDress'];
  for (const k of need) {
    assert.ok(k in DICTS.zh && k in DICTS.en, `missing ${k}`);
    assert.ok(String(DICTS.zh[k]).length > 0 && String(DICTS.en[k]).length > 0);
  }
});
