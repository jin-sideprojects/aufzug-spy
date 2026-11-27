import { test, expect, describe, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { THEMES, getTheme, setTheme, resolveThemeName, DEFAULT_THEME } from '../../src/render/theme.js';
import { loadSettings, saveSettings } from '../../src/game/settings.js';

const keysDeep = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? keysDeep(v, `${p}${k}.`) : [`${p}${k}`])).sort();
const memStore = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };
const brokenStore = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };

afterEach(() => setTheme(DEFAULT_THEME));

describe('테마 객체', () => {
  test('dark와 light가 있고 기본은 dark', () => {
    expect(Object.keys(THEMES).sort()).toEqual(['dark', 'light']);
    expect(DEFAULT_THEME).toBe('dark');
    expect(getTheme().name).toBe('dark');
  });
  test('두 테마는 같은 키 구조를 가진다(한쪽에만 있는 색이 없다)', () => {
    expect(keysDeep(THEMES.dark)).toEqual(keysDeep(THEMES.light));
  });
  test('dark는 밝은 졸라맨 선, light는 기존 pop 잉크', () => {
    const lum = (hex) => { const n = parseInt(hex.slice(1, 7), 16); return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255; };
    expect(lum(THEMES.dark.figure.ink)).toBeGreaterThan(0.7);
    expect(THEMES.light.figure.ink).toBe('#1b1f2e');
    expect(lum(THEMES.dark.sky[0])).toBeLessThan(0.15);
  });
  test('어두운 층 표현: dark는 실루엣, light는 어둡게 덮기', () => {
    expect(THEMES.dark.darkFloor.mode).toBe('silhouette');
    expect(THEMES.light.darkFloor.mode).toBe('dim');
  });
});

describe('테마 고르기', () => {
  test('?theme=light가 설정보다 우선', () => { expect(resolveThemeName('?theme=light', { theme: 'dark' })).toBe('light'); });
  test('라이트 모드는 메뉴에서 뺐다: 예전에 저장된 light 설정도 무시하고 dark(개발용 ?theme=light만 남김)', () => { expect(resolveThemeName('', { theme: 'light' })).toBe('dark'); });
  test('모르는 이름이나 아무것도 없으면 dark', () => {
    expect(resolveThemeName('?theme=pink', {})).toBe('dark');
    expect(resolveThemeName('', {})).toBe('dark');
  });
  test('setTheme은 getTheme을 바꾸고 모르는 이름은 무시', () => {
    setTheme('light'); expect(getTheme().name).toBe('light');
    setTheme('nope'); expect(getTheme().name).toBe('light');
  });
});

describe('설정 저장', () => {
  test('저장하고 다시 읽는다', () => {
    const s = memStore();
    saveSettings({ theme: 'light' }, s);
    expect(loadSettings(s)).toEqual({ theme: 'light' });
  });
  test('저장소가 막혀 있어도(사생활 모드) 기본값으로 동작', () => {
    expect(loadSettings(brokenStore)).toEqual({});
    expect(() => saveSettings({ theme: 'light' }, brokenStore)).not.toThrow();
    expect(loadSettings(undefined)).toEqual({});
  });
  test('깨진 JSON은 무시', () => {
    const s = memStore(); s.setItem('ses.settings', '{oops');
    expect(loadSettings(s)).toEqual({});
  });
});

test('그리기 코드에는 색 값을 직접 쓰지 않는다(모두 theme.js)', () => {
  for (const f of ['src/render/view.js', 'src/render/stickman.js', 'src/dev/preview.js', 'src/dev/tune.js', 'src/render/shatter.js', 'src/main.js']) {
    const src = readFileSync(f, 'utf8');
    expect(src.match(/['"`]#[0-9a-fA-F]{3,8}['"`]|rgba?\(/g), f).toBe(null);
  }
});
