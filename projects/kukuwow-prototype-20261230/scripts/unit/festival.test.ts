// festival.test.ts — Stage 3 節日判斷單元測試（SDD-STAGE3.md §1.8、§2、§7）
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  FESTIVALS,
  getLunarMonthDay,
  getFestival,
} from '../../src/lib/festival.ts';

function localNoon(year: number, month1Based: number, day: number): Date {
  return new Date(year, month1Based - 1, day, 12, 0, 0);
}

test('getLunarMonthDay：2026 農曆節日日期換算', () => {
  assert.deepEqual(getLunarMonthDay(localNoon(2026, 2, 17)), { month: 1, day: 1 });
  assert.deepEqual(getLunarMonthDay(localNoon(2026, 3, 3)), { month: 1, day: 15 });
  assert.deepEqual(getLunarMonthDay(localNoon(2026, 6, 19)), { month: 5, day: 5 });
  assert.deepEqual(getLunarMonthDay(localNoon(2026, 9, 25)), { month: 8, day: 15 });
});

test('getLunarMonthDay：無效日期回 { month: 0, day: 0 }', () => {
  assert.deepEqual(getLunarMonthDay(new Date(Number.NaN)), { month: 0, day: 0 });
});

test('getFestival：2026 中秋節（2026-09-25）→ mid_autumn', () => {
  const info = getFestival(localNoon(2026, 9, 25));
  assert.equal(info.id, 'mid_autumn');
  assert.equal(info.nameKey, 'festivalMidAutumn');
  assert.equal(info.activityKey, 'festivalActivityMidAutumn');
  assert.equal(info.messageKey, 'festivalMessageMidAutumn');
  assert.equal(info.emoji, '🥮');
});

test('getFestival：2026 春節（2026-02-17）→ cny', () => {
  const info = getFestival(localNoon(2026, 2, 17));
  assert.equal(info.id, 'cny');
  assert.equal(info.nameKey, 'festivalCny');
  assert.equal(info.activityKey, 'festivalActivityCny');
  assert.equal(info.messageKey, 'festivalMessageCny');
  assert.equal(info.emoji, '🎊');
});

test('getFestival：2026 元宵（2026-03-03）→ lantern', () => {
  const info = getFestival(localNoon(2026, 3, 3));
  assert.equal(info.id, 'lantern');
  assert.equal(info.nameKey, 'festivalLantern');
  assert.equal(info.activityKey, 'festivalActivityLantern');
  assert.equal(info.messageKey, 'festivalMessageLantern');
  assert.equal(info.emoji, '🏮');
});

test('getFestival：2026 端午（2026-06-19）→ dragon_boat', () => {
  const info = getFestival(localNoon(2026, 6, 19));
  assert.equal(info.id, 'dragon_boat');
  assert.equal(info.nameKey, 'festivalDragonBoat');
  assert.equal(info.activityKey, 'festivalActivityDragonBoat');
  assert.equal(info.messageKey, 'festivalMessageDragonBoat');
  assert.equal(info.emoji, '🐉');
});

test('getFestival：2026 七夕（先用 Intl 驗證農曆 7/7 日期）→ qixi', () => {
  const formatter = new Intl.DateTimeFormat('en-u-ca-chinese', {
    month: 'numeric',
    day: 'numeric',
  });
  const findQixi = (): Date | null => {
    for (let month = 1; month <= 12; month += 1) {
      for (let day = 1; day <= 31; day += 1) {
        const candidate = localNoon(2026, month, day);
        if (candidate.getMonth() + 1 !== month) continue;
        const parts = formatter.formatToParts(candidate);
        let lunarMonth = 0;
        let lunarDay = 0;
        for (const part of parts) {
          if (part.type === 'month' && /^\d+$/.test(part.value)) {
            lunarMonth = Number(part.value);
          }
          if (part.type === 'day' && /^\d+$/.test(part.value)) {
            lunarDay = Number(part.value);
          }
        }
        if (lunarMonth === 7 && lunarDay === 7) return candidate;
      }
    }
    return null;
  };

  const qixiDate = findQixi();
  assert.ok(qixiDate !== null, '2026 年應可找到農曆 7/7');
  assert.deepEqual(getLunarMonthDay(qixiDate as Date), { month: 7, day: 7 });
  const info = getFestival(qixiDate as Date);
  assert.equal(info.id, 'qixi');
  assert.equal(info.nameKey, 'festivalQixi');
  assert.equal(info.activityKey, 'festivalActivityQixi');
  assert.equal(info.messageKey, 'festivalMessageQixi');
  assert.equal(info.emoji, '💫');

  // 2026 年七夕為公曆 8/19
  assert.equal((qixiDate as Date).getMonth() + 1, 8);
  assert.equal((qixiDate as Date).getDate(), 19);
});

test('getFestival：2026 聖誕（2026-12-25）→ christmas', () => {
  const info = getFestival(localNoon(2026, 12, 25));
  assert.equal(info.id, 'christmas');
  assert.equal(info.nameKey, 'festivalChristmas');
  assert.equal(info.activityKey, 'festivalActivityChristmas');
  assert.equal(info.messageKey, 'festivalMessageChristmas');
  assert.equal(info.emoji, '🎄');
});

test('getFestival：2027 元旦（2027-01-01）→ new_year', () => {
  const info = getFestival(localNoon(2027, 1, 1));
  assert.equal(info.id, 'new_year');
  assert.equal(info.nameKey, 'festivalNewYear');
  assert.equal(info.activityKey, 'festivalActivityNewYear');
  assert.equal(info.messageKey, 'festivalMessageNewYear');
  assert.equal(info.emoji, '🎆');
});

test('getFestival：平日 2026-12-30 → none（空字串欄位）', () => {
  const info = getFestival(localNoon(2026, 12, 30));
  assert.equal(info.id, 'none');
  assert.equal(info.nameKey, 'festivalNone');
  assert.equal(info.activityKey, '');
  assert.equal(info.messageKey, '');
  assert.equal(info.emoji, '');
});

test('getFestival：無效日期 → none', () => {
  assert.equal(getFestival(new Date(Number.NaN)).id, 'none');
});

test('FESTIVALS：7 個節日 key、activityKey、messageKey 與 emoji 完整', () => {
  const expected: Record<string, { nameKey: string; activityKey: string; messageKey: string; emoji: string }> = {
    mid_autumn: {
      nameKey: 'festivalMidAutumn',
      activityKey: 'festivalActivityMidAutumn',
      messageKey: 'festivalMessageMidAutumn',
      emoji: '🥮',
    },
    cny: {
      nameKey: 'festivalCny',
      activityKey: 'festivalActivityCny',
      messageKey: 'festivalMessageCny',
      emoji: '🎊',
    },
    lantern: {
      nameKey: 'festivalLantern',
      activityKey: 'festivalActivityLantern',
      messageKey: 'festivalMessageLantern',
      emoji: '🏮',
    },
    dragon_boat: {
      nameKey: 'festivalDragonBoat',
      activityKey: 'festivalActivityDragonBoat',
      messageKey: 'festivalMessageDragonBoat',
      emoji: '🐉',
    },
    qixi: {
      nameKey: 'festivalQixi',
      activityKey: 'festivalActivityQixi',
      messageKey: 'festivalMessageQixi',
      emoji: '💫',
    },
    christmas: {
      nameKey: 'festivalChristmas',
      activityKey: 'festivalActivityChristmas',
      messageKey: 'festivalMessageChristmas',
      emoji: '🎄',
    },
    new_year: {
      nameKey: 'festivalNewYear',
      activityKey: 'festivalActivityNewYear',
      messageKey: 'festivalMessageNewYear',
      emoji: '🎆',
    },
  };

  const keys = Object.keys(FESTIVALS).sort();
  assert.deepEqual(keys, Object.keys(expected).sort());
  for (const [id, meta] of Object.entries(expected)) {
    const info = FESTIVALS[id as keyof typeof FESTIVALS];
    assert.equal(info.id, id);
    assert.equal(info.nameKey, meta.nameKey);
    assert.equal(info.activityKey, meta.activityKey);
    assert.equal(info.messageKey, meta.messageKey);
    assert.equal(info.emoji, meta.emoji);
  }
});
