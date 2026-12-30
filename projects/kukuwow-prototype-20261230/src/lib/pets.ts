// pets.ts — 酷酷窩 Stage 3 寵物回應純函式（見 SDD-STAGE3.md §1.4、§2）
// 工具鏈限定：僅使用可抹除的 TypeScript 語法（type／interface／function），
// 不使用 enum／namespace，以便 Node 24 `node --test scripts/unit/*.test.ts` 直接執行。

export type PetId = 'cat' | 'dog';
type ReplyCategory = 'food' | 'affection' | 'greeting' | 'play' | 'default';

interface PetReplyTable {
  zh: Record<ReplyCategory, string[]>;
  en: Record<ReplyCategory, string[]>;
}

const CAT_REPLIES: PetReplyTable = {
  zh: {
    food: [
      '喵～聞到好吃的味道了！快給我一點嘛。',
      '喵嗚～肚子餓了，魚或肉都可以！',
      '喵！這是我最愛的點心嗎？',
    ],
    affection: [
      '喵～（蹭蹭你的手）好舒服喔。',
      '喵嗚～你最好了，再摸一下嘛。',
      '喵～（瞇起眼睛）被你誇獎真開心。',
    ],
    greeting: [
      '喵～（抬頭看你）我在這裡呀！',
      '喵嗚！你回來啦，我等你好久了。',
      '喵～（尾巴晃了晃）叫我嗎？',
    ],
    play: [
      '喵！陪我玩逗貓棒嘛～',
      '喵嗚～（追著小球跑）好好玩！',
      '喵～有點無聊，陪我玩一下好嗎？',
    ],
    default: [
      '喵～（歪頭看你）你在說什麼呀？',
      '喵嗚～我在聽喔，再多說一點。',
      '喵～（輕輕拍你一下）然後呢？',
    ],
  },
  en: {
    food: [
      'Meow~ I smell something tasty! Share a little with me?',
      'Meow, I am hungry. Fish or meat, please!',
      'Meow! Is that a treat for me?',
    ],
    affection: [
      'Meow~ (rubs against your hand) That feels so nice.',
      'Meow, you are the best. Pet me again!',
      'Meow~ (purrs happily) I like being called cute.',
    ],
    greeting: [
      'Meow~ (looks up at you) I am right here!',
      'Meow! Welcome back, I missed you.',
      'Meow~ (tail swishing) Are you calling me?',
    ],
    play: [
      'Meow! Let us play with the feather toy!',
      'Meow~ (chases the ball) This is fun!',
      'Meow, I am a little bored. Play with me?',
    ],
    default: [
      'Meow~ (tilts head) What did you say?',
      'Meow, I am listening. Tell me more.',
      'Meow~ (taps your hand) And then?',
    ],
  },
};

const DOG_REPLIES: PetReplyTable = {
  zh: {
    food: [
      '汪！這個味道好香，可以分我一口嗎？',
      '汪汪～肚子餓了，肉肉快來！',
      '汪！是給我的點心嗎？',
    ],
    affection: [
      '汪～（搖尾巴蹭你）好舒服！',
      '汪汪！你最好了，再摸一下！',
      '汪～（尾巴搖個不停）我最喜歡你了！',
    ],
    greeting: [
      '汪！你回來啦，我等你好久了！',
      '汪汪～（跑過來）叫我嗎？我在！',
      '汪！嗨嗨，今天也要一起玩！',
    ],
    play: [
      '汪！帶我出去散步嘛～',
      '汪汪～（叼著球）陪我玩丟球！',
      '汪！在家有點無聊，我們出去玩！',
    ],
    default: [
      '汪？（歪頭）你在說什麼？',
      '汪～我在聽，繼續說！',
      '汪汪！（坐下看著你）然後呢？',
    ],
  },
  en: {
    food: [
      'Woof! That smells so good. Can I have a bite?',
      'Woof woof, I am hungry. Meat please!',
      'Woof! Is that a treat for me?',
    ],
    affection: [
      'Woof~ (wags tail and leans in) That feels great!',
      'Woof woof! You are the best. More pets please!',
      'Woof~ (tail wagging fast) I love you too!',
    ],
    greeting: [
      'Woof! You are back, I missed you!',
      'Woof woof~ (runs over) Are you calling me? I am here!',
      'Woof! Hello hello, let us play today!',
    ],
    play: [
      'Woof! Take me for a walk!',
      'Woof woof~ (carries the ball) Throw it for me!',
      'Woof! I am bored at home, let us go out!',
    ],
    default: [
      'Woof? (tilts head) What are you saying?',
      'Woof~ I am listening, go on!',
      'Woof woof! (sits and watches you) And then?',
    ],
  },
};

const FOOD_RE = /吃|餓|魚|肉|飼料|點心|零食|\b(?:eat|eating|hungry|fish|meat|food|snack|treat|feed)\b/i;
const AFFECTION_RE = /摸|乖|可愛|抱|親親|蹭|喜歡你|\b(?:pet|pets|good\s+boy|good\s+girl|cute|adorable|hug|love\s+you)\b/i;
const GREETING_RE = /你好|嗨|哈囉|哈嘍|在嗎|早安|午安|晚安|\b(?:hello|hi|hey|are\s+you\s+there|good\s+morning|good\s+night)\b/i;
const PLAY_RE = /玩|散步|無聊|跑|球|逗貓棒|\b(?:play|walk|bored|ball|run|fetch)\b/i;

function detectCategory(userText: string): ReplyCategory {
  const text = typeof userText === 'string' ? userText.trim() : '';
  if (text.length === 0) return 'default';
  if (FOOD_RE.test(text)) return 'food';
  if (AFFECTION_RE.test(text)) return 'affection';
  if (GREETING_RE.test(text)) return 'greeting';
  if (PLAY_RE.test(text)) return 'play';
  return 'default';
}

function pickByVariant(list: string[], variant?: number): string {
  if (list.length === 0) return '';
  const raw =
    typeof variant === 'number' && Number.isFinite(variant) ? Math.trunc(variant) : 0;
  const index = ((raw % list.length) + list.length) % list.length;
  return list[index];
}

export function petSoundKind(pet: PetId): 'meow' | 'bark' {
  return pet === 'dog' ? 'bark' : 'meow';
}

export function petReply(
  pet: PetId,
  userText: string,
  lang: 'zh' | 'en',
  variant?: number,
): string {
  const category = detectCategory(userText);
  const language: 'zh' | 'en' = lang === 'en' ? 'en' : 'zh';
  const table = pet === 'dog' ? DOG_REPLIES : CAT_REPLIES;
  const list = table[language][category];
  return pickByVariant(list, variant);
}
