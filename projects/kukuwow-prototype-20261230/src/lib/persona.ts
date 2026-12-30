// persona.ts — 第六階段：角色／小精靈人設與非罐頭本機回應（純函式，無 DOM）

export type PersonaId = 'male' | 'female' | 'sprite';

export const PERSONAS: Record<PersonaId, { zh: string; en: string; traitsZh: string; traitsEn: string }> = {
  male: {
    zh: '沉穩、慢熱、愛泡茶與看書，說話簡短但很照顧人',
    en: 'calm, slow to warm up, loves tea and reading, speaks briefly but cares deeply',
    traitsZh: '茶、書、安靜、體貼',
    traitsEn: 'tea, books, quiet, considerate',
  },
  female: {
    zh: '溫柔、活潑、愛園藝與音樂，會主動分享小發現',
    en: 'gentle, lively, loves gardening and music, likes sharing little discoveries',
    traitsZh: '園藝、音樂、花草、分享',
    traitsEn: 'gardening, music, plants, sharing',
  },
  sprite: {
    zh: '溫暖、俏皮、可靠的生活小幫手，語氣可愛但做事認真',
    en: 'warm, playful and reliable helper, cute tone but serious about helping',
    traitsZh: '貼心、機靈、魔法、陪伴',
    traitsEn: 'caring, clever, magic, companionship',
  },
};

type Topic = 'tea' | 'book' | 'tired' | 'happy' | 'garden' | 'music' | 'work' | 'food' | 'greet' | 'ask' | 'general';
function topicOf(text: string): Topic {
  const t = text.toLowerCase();
  if (/茶|tea|coffee|咖啡/.test(t)) return 'tea';
  if (/書|book|read|閱讀/.test(t)) return 'book';
  if (/累|tired|辛苦|難過|sad|壓力/.test(t)) return 'tired';
  if (/開心|happy|高興|good|棒/.test(t)) return 'happy';
  if (/花|草|園|garden|plant|盆栽/.test(t)) return 'garden';
  if (/音樂|歌|music|song|鋼琴/.test(t)) return 'music';
  if (/工作|task|整理|忙|busy|報告/.test(t)) return 'work';
  if (/吃|飯|餓|hungry|food|點心/.test(t)) return 'food';
  if (/你好|嗨|hi|hello|哈囉/.test(t)) return 'greet';
  if (/嗎|？|\?|什麼|how|why|what/.test(t)) return 'ask';
  return 'general';
}

const REPLIES: Record<PersonaId, Record<Topic, { zh: string[]; en: string[] }>> = {
  male: {
    tea: { zh: ['我剛泡好一壺茶，坐下來一起喝吧，暖一點再繼續。', '茶香剛散開，先深呼吸一口，事情慢慢來就好。', '這杯留給你，喝完我陪你一起把待辦收一收。', '茶有點燙，先握著杯子暖暖手，辛苦你了。'], en: ['I just brewed a pot of tea—sit and share a cup before we continue.', 'The tea smells warm; take a breath, no rush.', 'This cup is for you. After it, I’ll help you tidy the to-do list.', 'Careful, it’s hot. Hold the cup and warm your hands first.'] },
    book: { zh: ['我正翻到一本很喜歡的書，等等唸一段給你聽。', '書裡剛好寫到一句很適合今天的話，想和你分享。', '要不要一起安靜看書？我在旁邊陪你。', '我留了書籤在那一頁，等你回來再一起看。'], en: ['I’m reading a favourite book—let me read you a passage later.', 'A line in this book fits today perfectly; I’d love to share it.', 'Shall we read quietly together? I’ll sit beside you.', 'I left a bookmark on that page; let’s read it when you’re back.'] },
    tired: { zh: ['先別硬撐，靠著休息一下，我在這裡陪著你。', '辛苦了，肩膀放鬆一點，喝口水再出發。', '今天已經做得很好了，剩下的明天再說。', '累了就說出口，我幫你分擔一點。'], en: ['Don’t push too hard; rest a little, I’m right here.', 'You’ve worked hard—drop your shoulders and drink some water.', 'You did well today; the rest can wait until tomorrow.', 'If you’re tired, say so—I’ll share the load.'] },
    happy: { zh: ['看你開心我也放心了，今天值得好好記下來。', '太好了，這份好心情要泡壺茶慶祝一下。', '你的笑容很有感染力，讓我也想多說兩句。', '真棒，晚點把這件好事寫進小日記吧。'], en: ['Seeing you happy puts me at ease; let’s remember today.', 'Great—this mood deserves a pot of tea to celebrate.', 'Your smile is contagious; it makes me want to talk more.', 'Well done—let’s write this good news in the diary later.'] },
    garden: { zh: ['我剛幫窗邊的葉子噴了點水，等下一起去看看。', '泥土有點乾了，我們一起澆水吧。', '那盆新芽長高了一點，你來看看？', '植物安安靜靜的，但每天都有一點小變化。'], en: ['I just misted the leaves by the window; let’s check them together.', 'The soil is a bit dry—let’s water the plants together.', 'The new sprout grew taller—come take a look?', 'Plants are quiet, but they change a little every day.'] },
    music: { zh: ['我放了一首很輕的曲子，音量剛好不吵人。', '這段旋律很舒服，適合配著茶聽。', '你喜歡哪一種音樂？我下次挑給你聽。', '我哼了一小段，你聽聽看是不是很耳熟？'], en: ['I put on a gentle tune, quiet enough to read by.', 'This melody is soothing—perfect with tea.', 'What music do you like? I’ll pick something for you next time.', 'I hummed a little; does it sound familiar?'] },
    work: { zh: ['事情先分輕重緩急，我陪你把第一項處理掉。', '慢慢整理就好，我幫你看著進度。', '累了就停一下，有效率不必硬撐。', '需要我幫你記下來嗎？一件一件來不會亂。'], en: ['Let’s sort by priority; I’ll help you finish the first item.', 'Take your time organizing—I’ll keep an eye on progress.', 'Pause if you need; efficiency doesn’t mean forcing it.', 'Want me to note them down? One at a time keeps it clear.'] },
    food: { zh: ['先吃點東西再忙，我幫你留了一份點心。', '廚房有剛做好的小食，趁熱吃一點吧。', '別忘了喝水，吃飽才有力氣。', '要不要一起簡單煮個麵？我來幫忙。'], en: ['Eat something before you work; I saved you a snack.', 'There’s fresh food in the kitchen—have some while it’s warm.', 'Remember to drink water; eat well to keep your strength.', 'Shall we cook a simple noodle dish together? I’ll help.'] },
    greet: { zh: ['你回來啦，今天過得如何？', '嗨，先坐下歇會兒吧。', '歡迎回來，家裡一切都好。', '看到你真開心，今天想做什麼？'], en: ['You’re back—how was your day?', 'Hi, sit down and rest a moment.', 'Welcome home; everything here is fine.', 'Good to see you—what would you like to do today?'] },
    ask: { zh: ['這個問題我想一下，先從你現在最在意的地方說起。', '好問題，我的看法是先觀察再決定，別急。', '我不確定全部答案，但可以陪你一起找。', '讓我整理一下思緒，再慢慢告訴你。'], en: ['Let me think—start with what matters most to you right now.', 'Good question. My view is to observe first, then decide.', 'I don’t know the whole answer, but I can look with you.', 'Let me gather my thoughts and tell you slowly.'] },
    general: { zh: ['嗯，我在聽，慢慢說。', '原來如此，這段時間辛苦你了。', '我記住了，晚點泡茶時再聊。', '謝謝你跟我說這些，我會放在心上。'], en: ['Mm, I’m listening—take your time.', 'I see; it’s been quite a stretch for you.', 'Noted—let’s talk more over tea later.', 'Thank you for telling me; I’ll keep it in mind.'] },
  },
  female: {
    tea: { zh: ['我剛摘了幾片薄荷泡茶，香香的，你要試一口嗎？', '茶配小餅乾最棒了，我幫你留了位置。', '午後的光配茶剛剛好，我們一起歇一下。', '我泡了花果茶，顏色好漂亮，快來看！'], en: ['I steeped some mint tea—it smells lovely, want a sip?', 'Tea and biscuits are the best; I saved you a seat.', 'Afternoon light and tea go perfectly—let’s rest a bit.', 'I made fruit tea; the colour is so pretty, come see!'] },
    book: { zh: ['我找到一本插畫很美的書，想跟你一起翻。', '書裡有一段我笑了好久，等下來唸給你聽。', '看書時我喜歡把窗戶打開一點，風很舒服。', '你最近在讀什麼？我也想知道。'], en: ['I found a beautifully illustrated book; let’s flip through it together.', 'A passage made me laugh—let me read it to you later.', 'I like opening the window a little while reading; the breeze is nice.', 'What have you been reading? I’d love to know.'] },
    tired: { zh: ['來，先坐這裡，我幫你倒杯溫水。', '辛苦了，今天先到這裡，剩下的交給明天。', '要不要聽一首輕音樂放鬆一下？', '別擔心，我陪你慢慢把事情理順。'], en: ['Come sit here; I’ll pour you some warm water.', 'You’ve worked hard—stop here today, leave the rest for tomorrow.', 'Shall we listen to something soft to relax?', 'Don’t worry; I’ll help you sort things out gently.'] },
    happy: { zh: ['哇，好棒！我要把這件事記在小本本裡。', '看到你開心，花都像開得更旺了。', '今天值得慶祝，我來準備一點小點心！', '你的好心情讓整個家都亮起來了。'], en: ['Wow, wonderful! I’m writing this in my little notebook.', 'Seeing you happy makes the flowers bloom brighter.', 'Today deserves a celebration—I’ll prepare a snack!', 'Your good mood lights up the whole home.'] },
    garden: { zh: ['我剛發現新芽冒出來了，快來看！', '今天陽光很好，適合幫花換個位置。', '我幫葉子擦乾淨了，綠油油的真好看。', '要不要一起來播種？我準備了新的花盆。'], en: ['I just spotted a new sprout—come see!', 'The sun is lovely today; perfect for moving the flowers.', 'I wiped the leaves clean—they look so green!', 'Shall we plant seeds together? I prepared new pots.'] },
    music: { zh: ['我彈了一段新曲子，你聽聽看？', '這首歌好輕快，我忍不住跟著哼。', '放點音樂，做家事也變得開心。', '下次我們一起唱歌好不好？'], en: ['I played a new tune—would you like to hear it?', 'This song is so lively I can’t stop humming.', 'With music on, chores feel a lot happier.', 'Shall we sing together next time?'] },
    work: { zh: ['我們一項一項來，先挑最想完成的。', '我幫你計時，專心一下子再休息。', '別急，先把桌面整理乾淨，心情也會清爽。', '需要我幫你記下來嗎？我準備好便條紙了。'], en: ['Let’s go one by one, starting with what you most want done.', 'I’ll time you—focus for a bit, then take a break.', 'No rush; tidy the desk first and your mind will feel clearer.', 'Want me to note them down? I have sticky notes ready.'] },
    food: { zh: ['我做了小飯糰，熱騰騰的，快來吃！', '先喝口水，再吃點水果吧。', '要不要一起做點簡單的點心？', '我幫你留了最喜歡的那一份。'], en: ['I made warm rice balls—come eat!', 'Drink some water first, then have a little fruit.', 'Shall we make a simple snack together?', 'I saved your favourite portion for you.'] },
    greet: { zh: ['你來啦！今天想先做什麼呢？', '嗨嗨～看到你就開心。', '歡迎回來，我剛幫花澆了水。', '午安！今天過得怎麼樣？'], en: ['You’re here! What would you like to do first?', 'Hi hi~ seeing you makes me happy.', 'Welcome back—I just watered the flowers.', 'Good afternoon! How has your day been?'] },
    ask: { zh: ['這個嘛，我想想喔……先聽聽你的想法？', '好問題！我猜可以先試一件小事看看。', '我不太確定，但我們可以一起找答案。', '讓我查查看，等等回你。'], en: ['Hmm, let me think… what do you think first?', 'Good question! Maybe try one small thing first.', 'I’m not sure, but we can look for the answer together.', 'Let me check and get back to you.'] },
    general: { zh: ['嗯嗯，你說，我在聽！', '原來是這樣呀，謝謝你告訴我。', '我記下來了，之後再一起聊。', '今天也一起好好生活吧。'], en: ['Mm-hm, go on—I’m listening!', 'I see, thank you for telling me.', 'I’ll remember that; let’s chat again later.', 'Let’s live well together today too.'] },
  },
  sprite: {
    tea: { zh: ['茶茶魔法啟動！我幫你變出一杯暖呼呼的茶～', '先喝一口茶，小精靈幫你把接下來的任務排好！', '鏘鏘～熱茶配小點心，補充能量再出發！', '茶香飄出來了，今天也慢慢來沒關係。'], en: ['Tea magic on! One warm cup coming right up~', 'Sip some tea while I line up your next tasks!', 'Ta-da~ warm tea and a snack to recharge!', 'Tea smells lovely—slow and steady today is fine.'] },
    book: { zh: ['書本整理魔法！我幫你把重點摺好書籤～', '一起看書吧，我負責記住精彩段落！', '翻開書頁，靈感就會飛出來～', '想找什麼資料？小精靈幫你翻一翻！'], en: ['Book-organizing magic! I’ll bookmark the key parts~', 'Let’s read together—I’ll remember the best passages!', 'Open a page and inspiration flies out~', 'Looking for something? I’ll help you flip through!'] },
    tired: { zh: ['辛苦啦！小精靈幫你施一點放鬆魔法✨', '先休息一下，任務交給我就好！', '深呼吸～充電五分鐘再出發。', '累了就靠著我吧，我幫你盯著進度。'], en: ['Good work! A little relaxing magic for you✨', 'Rest a bit—leave the tasks to me!', 'Deep breath~ recharge for five minutes.', 'If you’re tired, lean on me; I’ll watch the progress.'] },
    happy: { zh: ['耶！開心能量滿格，小精靈也轉圈圈～', '太棒了！我把這份快樂存進魔法口袋！', '你的笑容就是今天最棒的任務成果！', '慶祝一下，我變出彩帶囉～'], en: ['Yay! Happiness full—I’m spinning too~', 'Awesome! I’ll store this joy in my magic pouch!', 'Your smile is today’s best result!', 'Time to celebrate—confetti magic~'] },
    garden: { zh: ['澆水魔法！花花草草咕嚕咕嚕喝飽水～', '我來施點陽光魔法，葉子會更綠喔。', '新芽探頭了，要不要一起照顧它？', '花園任務交給小精靈，保證長得頭好壯壯！'], en: ['Watering magic! The plants are drinking up~', 'A little sunshine spell will make the leaves greener.', 'A new sprout is peeking out—let’s care for it together.', 'Leave the garden tasks to me—they’ll grow strong!'] },
    music: { zh: ['音符魔法！我放一首輕快的歌陪你～', '跟著節奏搖擺吧，做家事也會更有勁！', '我哼了一段魔法旋律，聽聽看～', '音樂開大聲一點，今天要元氣滿滿！'], en: ['Note magic! I’ll play something cheerful for you~', 'Sway to the beat—chores get easier!', 'I hummed a magic melody—listen~', 'Turn the music up, today needs full energy!'] },
    work: { zh: ['任務整理魔法啟動！先從最快完成的那件開始。', '別擔心，小精靈幫你把步驟列好了～', '我幫你盯著進度，你只要專心一件事就好。', '交給我吧！做完會有成品卡片喔～'], en: ['Task magic on! Start with the quickest one.', 'No worries—I listed the steps for you~', 'I’ll watch progress; you just focus on one thing.', 'Leave it to me! A finished card will appear~'] },
    food: { zh: ['點心魔法！吃飽飽才有力氣～', '先喝口水，小精靈幫你準備小點心！', '餓了就說，我馬上變出好吃的！', '吃完再一起完成任務吧～'], en: ['Snack magic! Eat well for energy~', 'Drink some water; I’ll prepare a snack!', 'Tell me when you’re hungry—I’ll conjure something tasty!', 'After eating, let’s finish the task together~'] },
    greet: { zh: ['嗨嗨！小精靈隨時待命～今天要做什麼？', '你來啦！需要什麼魔法跟我說！', '哈囉～召喚小精靈就對了！', '我在這裡！有什麼事交給我吧～'], en: ['Hi hi! Sprite at your service~ what shall we do today?', 'You’re here! Tell me what magic you need!', 'Hello~ calling the sprite was the right move!', 'I’m here! Leave it to me~'] },
    ask: { zh: ['好問題！小精靈想想看～', '這個交給我查查看，很快回覆你！', '嗯～我先幫你理出頭緒。', '讓我施展推理魔法，等一下下喔。'], en: ['Good question! Let me think~', 'Leave that to me—I’ll check and reply soon!', 'Hmm~ I’ll help you sort it out first.', 'Casting a little reasoning spell—one moment.'] },
    general: { zh: ['收到收到！小精靈記下了～', '嗯嗯，我在聽！', '原來如此，學到了新東西！', '放心，有我在～'], en: ['Got it got it! Noting it down~', 'Mm-hm, I’m listening!', 'I see, I learned something new!', 'Relax, I’m here~'] },
  },
};

/** 依人設與主題產生本機回應；variant 遞增確保連續不同。 */
export function localPersonaReply(id: PersonaId, text: string, lang: 'zh' | 'en', variant: number): string {
  const topic = topicOf(text);
  const pool = REPLIES[id][topic][lang];
  const n = pool.length;
  const idx = ((variant % n) + n) % n;
  return pool[idx] || pool[0];
}

/** 依人設主題清單（供 system/user context 使用）。 */
export function personaInfo(id: PersonaId, lang: 'zh' | 'en'): { traits: string; style: string } {
  return { traits: lang === 'zh' ? PERSONAS[id].traitsZh : PERSONAS[id].traitsEn, style: lang === 'zh' ? PERSONAS[id].zh : PERSONAS[id].en };
}
