/**
 * UX SilkLayer — Test Suite
 * Run: node silk-layer.test.mjs
 */

import { SilkLayer } from './silk-layer.js';

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log(`  ✅ ${name}`);
    passed++;
  } catch (e) {
    console.log(`  ❌ ${name}: ${e.message}`);
    failed++;
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

console.log('\n=== UX SilkLayer Test Suite ===\n');

// Test 1: 高速応答（300ms未満）はplaceholderなし
await test('T1: fast response — no placeholder', async () => {
  const silk = new SilkLayer({ latencyThreshold: 300 });
  const res = await silk.process(async () => '処理が完了しました。');
  assert(!res.placeholderShown, 'placeholder should not show for fast response');
  assert(!res.error, 'should not be error');
  assert(res.text === 'できたよ、続けるね。', `shape failed: got "${res.text}"`);
});

// Test 2: 遅延応答（500ms）はplaceholderが出る
await test('T2: slow response — placeholder shown', async () => {
  const silk = new SilkLayer({ latencyThreshold: 300 });
  const placeholders = [];
  silk.onPlaceholder = (msg) => placeholders.push(msg);
  const res = await silk.process(() => new Promise(r => setTimeout(() => r('続きだよ。'), 500)));
  assert(res.placeholderShown, 'placeholder should show');
  assert(placeholders.length > 0, 'onPlaceholder callback should fire');
  assert(!res.error, 'should not be error');
});

// Test 3: エラーは柔化される
await test('T3: error softening', async () => {
  const silk = new SilkLayer();
  const res = await silk.process(async () => { throw new Error('connection refused'); });
  assert(res.error, 'should be error');
  assert(res.text === 'もう一度考えるね', `got: "${res.text}"`);
});

// Test 4: 文体変換
await test('T4: response shaping — tone rules', async () => {
  const silk = new SilkLayer();
  assert(silk.shape('完了しました。') === '完了したよ。', `got: "${silk.shape('完了しました。')}"`);
  assert(silk.shape('確認してください。') === '確認してね。', `got: "${silk.shape('確認してください。')}"`);
  assert(SilkLayer.shape('処理が完了しました。') === 'できたよ、続けるね。', 'static shape failed');
});

// Test 5: maxLength truncation
await test('T5: maxLength truncation', async () => {
  const silk = new SilkLayer({ maxLength: 10 });
  const long = 'あいうえおかきくけこさしすせそ';
  const shaped = silk.shape(long);
  assert(shaped.endsWith('…'), 'should end with ellipsis');
  assert(shaped.length <= 11, `too long: ${shaped.length}`);
});

// Test 6: タイムアウト系エラーメッセージ
await test('T6: timeout error message', async () => {
  const silk = new SilkLayer();
  const err = new Error('timed out');
  err.code = 'ETIMEDOUT';
  const res = await silk.process(async () => { throw err; });
  assert(res.text === '少し時間かかってる、続けるよ', `got: "${res.text}"`);
});

console.log(`\n結果: ${passed} passed / ${failed} failed\n`);
if (failed > 0) process.exit(1);
