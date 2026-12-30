// pets.test.ts — Stage 3 寵物回應單元測試（SDD-STAGE3.md §1.4、§2、§7）
import test from 'node:test';
import assert from 'node:assert/strict';

import { petSoundKind, petReply } from '../../src/lib/pets.ts';

test('petSoundKind：貓 meow、狗 bark', () => {
  assert.equal(petSoundKind('cat'), 'meow');
  assert.equal(petSoundKind('dog'), 'bark');
});

test('貓中文回覆：吃／摸／你好／玩／預設皆含「喵」', () => {
  const cases: Array<[string, string]> = [
    ['肚子好餓，有魚可以吃嗎？', 'food'],
    ['你好可愛，讓我摸摸', 'affection'],
    ['你好，在嗎？', 'greeting'],
    ['陪我玩逗貓棒', 'play'],
    ['今天過得如何', 'default'],
  ];
  for (const [text] of cases) {
    const reply = petReply('cat', text, 'zh');
    assert.equal(typeof reply, 'string');
    assert.ok(reply.length > 0, text);
    assert.ok(reply.includes('喵'), `${text} -> ${reply}`);
    assert.ok(!reply.includes('汪'), `${text} -> ${reply}`);
  }
});

test('狗中文回覆：吃／摸／你好／玩／預設皆含「汪」', () => {
  const cases: Array<[string]> = [
    ['肚子好餓，有肉可以吃嗎？'],
    ['你好乖，好可愛', ],
    ['你好，在嗎？'],
    ['帶我出去散步，好無聊', ],
    ['今天過得如何'],
  ];
  for (const [text] of cases) {
    const reply = petReply('dog', text, 'zh');
    assert.equal(typeof reply, 'string');
    assert.ok(reply.length > 0, text);
    assert.ok(reply.includes('汪'), `${text} -> ${reply}`);
    assert.ok(!reply.includes('喵'), `${text} -> ${reply}`);
  }
});

test('貓英文回覆：各類關鍵字皆含 Meow', () => {
  const texts = [
    'Are you hungry? Want some fish?',
    'Good boy, you are so cute',
    'Hello, are you there?',
    'Do you want to play with the ball?',
    'The sky is blue today',
  ];
  for (const text of texts) {
    const reply = petReply('cat', text, 'en');
    assert.ok(reply.includes('Meow'), `${text} -> ${reply}`);
    assert.ok(!reply.includes('Woof'), `${text} -> ${reply}`);
  }
});

test('狗英文回覆：各類關鍵字皆含 Woof', () => {
  const texts = [
    'Are you hungry? Want some meat?',
    'Good boy, so cute',
    'Hello, are you there?',
    'I am bored, let us go for a walk',
    'The sky is blue today',
  ];
  for (const text of texts) {
    const reply = petReply('dog', text, 'en');
    assert.ok(reply.includes('Woof'), `${text} -> ${reply}`);
    assert.ok(!reply.includes('Meow'), `${text} -> ${reply}`);
  }
});

test('關鍵字分類：不同類別回覆不同（貓中文）', () => {
  const food = petReply('cat', '我好餓想吃魚', 'zh');
  const affection = petReply('cat', '你好可愛，摸一下', 'zh');
  const greeting = petReply('cat', '你好', 'zh');
  const play = petReply('cat', '陪我玩', 'zh');
  const fallback = petReply('cat', '今天過得如何', 'zh');
  const unique = new Set([food, affection, greeting, play, fallback]);
  assert.equal(unique.size, 5);
});

test('variant 選擇陣列項目：0／1 不同，未指定等於 0，超出會循環', () => {
  const v0 = petReply('cat', '你好', 'zh', 0);
  const v1 = petReply('cat', '你好', 'zh', 1);
  const v2 = petReply('cat', '你好', 'zh', 2);
  const v3 = petReply('cat', '你好', 'zh', 3);
  const vDefault = petReply('cat', '你好', 'zh');
  assert.notEqual(v0, v1);
  assert.notEqual(v1, v2);
  assert.equal(v3, v0);
  assert.equal(vDefault, v0);
});

test('variant：英文、狗與負數 variant 皆可運作', () => {
  const dog0 = petReply('dog', 'hello', 'en', 0);
  const dog1 = petReply('dog', 'hello', 'en', 1);
  const catNeg = petReply('cat', 'play', 'en', -1);
  const catWrap = petReply('cat', 'play', 'en', 2);
  assert.notEqual(dog0, dog1);
  assert.ok(catNeg.includes('Meow'));
  assert.ok(catWrap.includes('Meow'));
  assert.equal(catNeg, catWrap); // -1 mod 3 === 2
});

test('回覆不提及 AI 或模型', () => {
  const pets: Array<'cat' | 'dog'> = ['cat', 'dog'];
  const langs: Array<'zh' | 'en'> = ['zh', 'en'];
  const texts = ['肚子餓', '摸摸', '你好', '陪我玩', 'hello there'];
  for (const pet of pets) {
    for (const lang of langs) {
      for (const text of texts) {
        for (const variant of [0, 1, 2]) {
          const reply = petReply(pet, text, lang, variant);
          assert.ok(!reply.includes('AI'), reply);
          assert.ok(!reply.includes('ChatGPT'), reply);
          assert.ok(!reply.includes('模型'), reply);
          assert.ok(!reply.includes('language model'), reply);
        }
      }
    }
  }
});

test('使用者輸入為空或非字串時仍回覆預設動物叫聲文字', () => {
  const cat = petReply('cat', '', 'zh');
  const dog = petReply('dog', '', 'en');
  assert.ok(cat.includes('喵'));
  assert.ok(dog.includes('Woof'));
});
