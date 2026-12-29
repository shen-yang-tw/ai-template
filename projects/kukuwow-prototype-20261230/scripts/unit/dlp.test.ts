// dlp.test.ts — M7-DLP 敏感資料護欄單元測試（SDD-STAGE2.md §2 M7、§9）
import test from 'node:test';
import assert from 'node:assert/strict';

import { detectSensitive, luhnValid } from '../../src/lib/dlp.ts';

test('luhnValid：有效／無效卡號與非數字輸入', () => {
  assert.equal(luhnValid('4242424242424242'), true);
  assert.equal(luhnValid('4111111111111111'), true);
  assert.equal(luhnValid('5555555555554444'), true);
  assert.equal(luhnValid('4242424242424243'), false);
  assert.equal(luhnValid('1234567890123456'), false);
  assert.equal(luhnValid('1234'), false);
  assert.equal(luhnValid(''), false);
  assert.equal(luhnValid('4242-4242-4242-4242'), false); // 需為純數字字串
});

test('detectSensitive：台灣身分證（前後不接英數字）', () => {
  assert.deepEqual(detectSensitive('A123456789'), [{ type: 'taiwan_id' }]);
  assert.deepEqual(detectSensitive('我的身分證是 B223456789，謝謝'), [{ type: 'taiwan_id' }]);
  // 前後被英文/數字包圍→不誤判
  assert.deepEqual(detectSensitive('代碼xA123456789結尾'), []);
});

test('detectSensitive：信用卡號需空格/連字符可選且通過 Luhn', () => {
  assert.deepEqual(detectSensitive('卡號 4242 4242 4242 4242 請協助'), [
    { type: 'credit_card' },
  ]);
  assert.deepEqual(detectSensitive('4111-1111-1111-1111'), [{ type: 'credit_card' }]);
  // 16 碼但 Luhn 不通過→不報
  assert.deepEqual(detectSensitive('4242424242424243'), []);
  assert.deepEqual(detectSensitive('訂單 1234567890123 結尾'), []); // 13 碼但 Luhn 不通過→不報
  // 20 碼超長數字→不報卡
  assert.deepEqual(detectSensitive('流水號 12345678901234567890 結束'), []);
});

test('detectSensitive：密碼 keyword + 分隔符 + 值', () => {
  assert.deepEqual(detectSensitive('password: hunter2!'), [{ type: 'password' }]);
  assert.deepEqual(detectSensitive('我的密碼=abc123'), [{ type: 'password' }]);
  assert.deepEqual(detectSensitive('PASSWD = secret99'), [{ type: 'password' }]);
  // 沒有分隔符→不誤判
  assert.deepEqual(detectSensitive('幫我改密碼，謝謝'), []);
});

test('detectSensitive：API key（sk- 前綴或 api_key= 形式）', () => {
  assert.deepEqual(detectSensitive('sk-' + 'abcdefghij1234567890'), [{ type: 'api_key' }]);
  assert.deepEqual(detectSensitive('api_key = "' + 'AIzaSyTest123456789' + '"'), [{ type: 'api_key' }]);
  assert.deepEqual(detectSensitive('apiKey：abcdefghijkl'), [{ type: 'api_key' }]);
  // sk- 但長度不足 16 碼→不報
  assert.deepEqual(detectSensitive('sk-abc123'), []);
});

test('detectSensitive：私鑰片段', () => {
  assert.deepEqual(detectSensitive('-----BEGIN ' + 'RSA PRIVATE KEY-----'), [
    { type: 'private_key' },
  ]);
  assert.deepEqual(detectSensitive('開頭 -----BEGIN ' + 'OPENSSH PRIVATE KEY----- 結尾'), [
    { type: 'private_key' },
  ]);
});

test('detectSensitive：一般句子不誤報', () => {
  assert.deepEqual(detectSensitive('幫我整理昨天的檔案'), []);
  assert.deepEqual(detectSensitive('今天天氣不錯，想在午後喝杯茶'), []);
  assert.deepEqual(detectSensitive('電話 0912-345-678 與編號 A123'), []);
});

test('detectSensitive：多種類型同時命中且依類型去重', () => {
  const input =
    'password: abc123456 身分證 A123456789 卡號 4111 1111 1111 1111 ' +
    'api_key=sk-testvalue123456789 結尾 -----BEGIN ' + 'EC PRIVATE KEY-----';
  assert.deepEqual(detectSensitive(input), [
    { type: 'taiwan_id' },
    { type: 'credit_card' },
    { type: 'password' },
    { type: 'api_key' },
    { type: 'private_key' },
  ]);
  // 同類型重複出現→只記一筆
  assert.deepEqual(detectSensitive('password=x password=y 密碼:z'), [{ type: 'password' }]);
});
