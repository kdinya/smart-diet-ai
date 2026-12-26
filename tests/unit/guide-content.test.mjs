import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '../..');
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root, 'js/i18n.js'), 'utf8'), sandbox);
vm.runInContext(fs.readFileSync(path.join(root, 'js/guide-content.js'), 'utf8'), sandbox);
const I = sandbox.I || sandbox.window.I;
const groups = sandbox.window.GUIDE_GROUPS;
const sections = sandbox.window.GUIDE_SECTIONS;
const ids = new Set(sections.map((s) => s.id));

const strings = (block) => Object.entries(block).flatMap(([type, value]) => (type === 'shot' ? [] : [value].flat(2)));

test('guide sections have unique ids, known groups and both languages', () => {
  assert.equal(ids.size, sections.length);
  const groupIds = new Set(groups.map((g) => g.id));
  for (const s of sections) {
    assert.ok(groupIds.has(s.group), `${s.id}: unknown group ${s.group}`);
    for (const lang of ['uk', 'en']) {
      assert.ok(s[lang]?.title && s[lang]?.summary && s[lang]?.blocks?.length, `${s.id}: missing ${lang} text`);
    }
    assert.deepEqual(s.uk.blocks.map((b) => Object.keys(b).join()), s.en.blocks.map((b) => Object.keys(b).join()), `${s.id}: uk and en blocks differ`);
  }
});

test('guide labels, links and screenshots exist', () => {
  for (const s of sections) {
    for (const key of s.keys || []) assert.ok(key in I.uk && key in I.en, `${s.id}: unknown key ${key}`);
    for (const id of s.see || []) assert.ok(ids.has(id), `${s.id}: unknown see ${id}`);
    for (const lang of ['uk', 'en']) {
      for (const block of s[lang].blocks) {
        for (const text of [s[lang].summary, ...strings(block)]) {
          for (const [, key] of String(text).matchAll(/\{\{([A-Za-z0-9_]+)\}\}/g)) assert.ok(key in I.uk && key in I.en, `${s.id}/${lang}: unknown label ${key}`);
          for (const [, id] of String(text).matchAll(/\[\[([a-z0-9-]+)/g)) assert.ok(ids.has(id), `${s.id}/${lang}: unknown link ${id}`);
        }
        if (block.shot) assert.ok(fs.existsSync(path.join(root, 'assets/guide', lang, `${block.shot}.jpg`)), `${s.id}/${lang}: missing screenshot ${block.shot}`);
      }
    }
  }
});

test('every guide group has sections', () => {
  for (const g of groups) assert.ok(sections.some((s) => s.group === g.id), `empty group ${g.id}`);
});
