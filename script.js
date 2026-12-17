let playerHp = 100;
let aiHp = 100;
let currentChar = 'し';
let usedWords = new Set();
let isGameOver = false;
let playerMinLen = 0;

const playerHpEl = document.getElementById('player-hp');
const aiHpEl = document.getElementById('ai-hp');
const playerBarEl = document.getElementById('player-hp-bar');
const aiBarEl = document.getElementById('ai-hp-bar');
const currentCharEl = document.getElementById('current-char');
const debuffMsgEl = document.getElementById('debuff-msg');
const logEl = document.getElementById('battle-log');
const inputEl = document.getElementById('word-input');
const submitBtn = document.getElementById('submit-btn');

const WIKI_API_BASE = 'https://' + 'ja.wikipedia.org/w/api.php';

function addLog(text, className = '') {
  const p = document.createElement('p');
  if (className) p.className = className;
  p.innerHTML = text;
  logEl.appendChild(p);
  logEl.scrollTop = logEl.scrollHeight;
}

function updateHp() {
  playerHp = Math.max(0, Math.min(100, playerHp));
  aiHp = Math.max(0, Math.min(100, aiHp));
  playerHpEl.textContent = playerHp;
  aiHpEl.textContent = aiHp;
  playerBarEl.style.width = `${playerHp}%`;
  aiBarEl.style.width = `${aiHp}%`;

  if (aiHp <= 0) {
    addLog('🎉 <strong>魔王ウィキを倒した！あなたの勝利だ！</strong>', 'log-crit');
    isGameOver = true;
    submitBtn.disabled = true;
  } else if (playerHp <= 0) {
    addLog('💀 <strong>あなたは力尽きた…AIの勝利だ！</strong>', 'log-self');
    isGameOver = true;
    submitBtn.disabled = true;
  }
}

function normalizeWord(str) {
  return str.trim().replace(/[\u30a1-\u30f6]/g, m => String.fromCharCode(m.charCodeAt(0) - 0x60));
}

function getNextChar(word) {
  const smallMap = { 'ゃ': 'や', 'ゅ': 'ゆ', 'ょ': 'よ', 'ぁ': 'あ', 'ぃ': 'い', 'ぅ': 'う', 'ぇ': 'え', 'ぉ': 'お', 'っ': 'つ' };
  let last = word.slice(-1);
  if (last === 'ー' && word.length >= 2) {
    last = word.slice(-2, -1);
  }
  return smallMap[last] || last;
}

async function checkWikipediaRarity(word) {
  try {
    const url = `${WIKI_API_BASE}?action=query&list=search&srsearch=${encodeURIComponent(word)}&format=json&origin=*`;
    const res = await fetch(url);
    const data = await res.json();
    const hits = data.query.search;

    if (!hits || hits.length === 0) {
      return { isRare: true, reason: 'Wikipediaにも載っていない超マイナー語！' };
    }
    const exact = hits.find(h => normalizeWord(h.title) === word);
    if (!exact) {
      return { isRare: true, reason: 'Wikipediaに単独記事がないレア語彙！' };
    }
    if (exact.size < 2500) {
      return { isRare: true, reason: `Wikipediaの記事が短い（${exact.size}文字分）マイナー語！` };
    }
    return { isRare: false, reason: '' };
  } catch (e) {
    return { isRare: false, reason: '' };
  }
}

async function fetchAiWordFromWiki(startChar) {
  for (let i = 0; i < 5; i++) {
    try {
      const url = `${WIKI_API_BASE}?action=query&list=random&rnnamespace=0&rnlimit=20&format=json&origin=*`;
      const res = await fetch(url);
      const data = await res.json();
      const pages = data.query.random;

      for (const page of pages) {
        const cleanTitle = page.title.replace(/\s*\(.*?\)\s*/g, '');
        if (/^[ぁ-んァ-ヶー]{2,10}$/.test(cleanTitle)) {
          const hira = normalizeWord(cleanTitle);
          if (hira.startsWith(startChar) && !hira.endsWith('ん') && !usedWords.has(hira)) {
            return { display: cleanTitle, hira: hira };
          }
        }
      }
    } catch (e) {
      console.error(e);
    }
  }

  const fallback = [
    'あまてらす', 'いんたーねっと', 'うきよえ', 'えねるぎー', 'おーろら',
    'かぐやひめ', 'きりん', 'くろーばー', 'けぷらのほうそく', 'こすもす',
    'さくら', 'しんかんせん', 'すーぱーのゔぁ', 'せかいちず', 'そりゅうし',
    'たいようけい', 'ちきゅうぎ', 'つなみ', 'てれぽーてーしょん', 'とうきょうたわー',
    'ないあがらのたき', 'にじ', 'ぬーどる', 'ねぷちゅーん', 'のーべるしょう',
    'はやぶさ', 'ひまわり', 'ふじさん', 'へりおす', 'ほっきょくせい',
    'まぐま', 'みらーじゅ', 'むーんらいと', 'めもりー', 'ものりす',
    'やまびこ', 'ゆにばーす', 'ようせい', 'らいおん', 'りゅうせいぐん',
    'るびー', 'れーざー', 'ろけっと', 'わくせい'
  ];
  const candidate = fallback.find(w => w.startsWith(startChar) && !usedWords.has(w));
  return candidate ? { display: candidate, hira: candidate } : null;
}

function calculateAttack(word, isPlayer, rarityInfo) {
  let damage = word.length * 3;
  let effects = [];

  if (word.startsWith('あ')) {
    if (isPlayer) playerHp += 10;
    else aiHp += 10;
    effects.push('✨「あ」の癒やし！HPが10回復！');
  }

  if (/[がぎぐげござじずぜぞだぢづでどばびぶべぼ]/.test(word)) {
    damage += 5;
    effects.push('☠️ 濁音の毒効果！ダメージ +5！');
  }

  const firstChar = word[0];
  const nextChar = getNextChar(word);
  if (firstChar === nextChar && word.length >= 2) {
    damage *= 2;
    effects.push('⚡ 同文字カウンター！ダメージ2倍！');
  }

  if (rarityInfo && rarityInfo.isRare) {
    damage = Math.floor(damage * 1.5);
    effects.push(`💥 会心の一撃！（${rarityInfo.reason}）ダメージ1.5倍！`);
  }

  return { damage, effects };
}

async function handlePlayerTurn() {
  if (isGameOver) return;
  const raw = inputEl.value;
  const word = normalizeWord(raw);

  if (!/^[ぁ-んー]+$/.test(word)) {
    alert('ひらがな（またはカタカナ）で入力してください！');
    return;
  }
  if (!word.startsWith(currentChar)) {
    alert(`「${currentChar}」から始まる言葉を入力してください！`);
    return;
  }
  if (word.length < playerMinLen) {
    alert(`デバフ効果中！${playerMinLen}文字以上の言葉を入力してください！`);
    return;
  }
  if (usedWords.has(word)) {
    alert('その言葉はすでに使われています！');
    return;
  }

  submitBtn.disabled = true;
  inputEl.value = '';
  usedWords.add(word);
  playerMinLen = 0;
  debuffMsgEl.textContent = '';

  addLog(`あなたのターン！ あなた：「<strong>${word}</strong>」（${word.length}文字）`);

  if (word.endsWith('ん')) {
    playerHp -= 20;
    addLog('💣 しまった！「ん」で終わった！自爆して <strong>20 のダメージ</strong>！', 'log-self');
    updateHp();
    if (!isGameOver) {
      currentChar = 'あ';
      currentCharEl.textContent = currentChar;
      addLog('▶ 仕切り直し！次の文字は「<strong>あ</strong>」だ！');
      submitBtn.disabled = false;
    }
    return;
  }

  addLog('🔍 Wikipediaの図書館で語彙のレア度を判定中...');
  const rarityInfo = await checkWikipediaRarity(word);
  const { damage, effects } = calculateAttack(word, true, rarityInfo);

  effects.forEach(ef => addLog(ef, ef.includes('回復') ? 'log-heal' : 'log-crit'));
  aiHp -= damage;
  addLog(`▶ AIに <strong>${damage} のダメージ</strong>！（AIの残りHP：${Math.max(0, aiHp)} / 100）`);
  updateHp();

  if (isGameOver) return;

  currentChar = getNextChar(word);
  currentCharEl.textContent = currentChar;

  setTimeout(handleAiTurn, 1000);
}

async function handleAiTurn() {
  if (isGameOver) return;
  addLog(`🤖 魔王ウィキのターン！（「${currentChar}」からWikipediaを検索中...）`, 'log-ai');

  const aiWordObj = await fetchAiWordFromWiki(currentChar);
  if (!aiWordObj) {
    addLog('🤖 AI「ぐぬぬ…Wikipediaから言葉が見つからない！」AIに 15 の反動ダメージ！', 'log-ai');
    aiHp -= 15;
    updateHp();
    currentChar = 'し';
    currentCharEl.textContent = currentChar;
    submitBtn.disabled = false;
    return;
  }

  const word = aiWordObj.hira;
  usedWords.add(word);
  addLog(`🤖 AI：「<strong>${aiWordObj.display}</strong>」（${word.length}文字）`, 'log-ai');

  const { damage, effects } = calculateAttack(word, false, { isRare: false });
  effects.forEach(ef => addLog(ef, 'log-ai'));

  playerHp -= damage;
  addLog(`▶ あなたに <strong>${damage} のダメージ</strong>！（あなたの残りHP：${Math.max(0, playerHp)} / 100）`, 'log-self');
  updateHp();

  if (isGameOver) return;

  currentChar = getNextChar(word);
  currentCharEl.textContent = currentChar;

  if (currentChar === 'る' || currentChar === 'ぷ') {
    playerMinLen = 4;
    debuffMsgEl.textContent = `⚠️ 呪い発動！「${currentChar}」攻めにより、次は4文字以上の言葉しか出せない！`;
    addLog(`🌀 AIの嫌がらせ！「${currentChar}」で終わったため、次のターンは4文字以上縛り！`, 'log-crit');
  }

  submitBtn.disabled = false;
  inputEl.focus();
}

submitBtn.addEventListener('click', handlePlayerTurn);
inputEl.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') handlePlayerTurn();
});
