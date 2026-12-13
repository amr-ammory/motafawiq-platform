import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeArabic, rankSubjects } from '../src/search.mjs';

const subjects = [
  { id: 'math1', title: 'رياضيات ١', category: 'علمي', summary: 'أساسيات الجبر', keywords: ['تفاضل', 'جبر'] },
  { id: 'math2', title: 'فيزياء', category: 'علمي', summary: 'الحركة والطاقة', keywords: ['ميكانيكا'] },
  { id: 'arabic', title: 'اللغة العربية', category: 'أدبي', summary: 'النحو والصرف', keywords: ['بلاغة'] },
  { id: 'related', title: 'مراجعة شاملة', category: 'علمي', summary: 'رياضيات وتمارين', keywords: ['مراجعة'] },
];

test('normalizes Arabic and Persian digits to western digits', () => {
  assert.equal(normalizeArabic('الدرس ١٢٣ و ۱۲۳'), 'الدرس 123 و 123');
});

test('strips harakat and tatweel and normalizes Arabic letters', () => {
  assert.equal(normalizeArabic('إِمْـلَاء آيات ٱلْهُدَى'), 'املاء ايات الهدى'.replace('ى', 'ي'));
});

test('requires every query token to match searchable fields', () => {
  assert.deepEqual(rankSubjects(subjects, 'رياضيات جبر').map(({ subject }) => subject.id), ['math1']);
  assert.deepEqual(rankSubjects(subjects, 'رياضيات غير موجودة'), []);
});

test('isolates results by category', () => {
  assert.deepEqual(rankSubjects(subjects, '', 'أدبي').map(({ subject }) => subject.id), ['arabic']);
});

test('ranks an exact/title match before a related result', () => {
  assert.deepEqual(rankSubjects(subjects, 'رياضيات').map(({ subject }) => subject.id), ['math1', 'related']);
});

test('preserves original order for an empty query and returns no unrelated matches', () => {
  assert.deepEqual(rankSubjects(subjects, '').map(({ subject }) => subject.id), ['math1', 'math2', 'arabic', 'related']);
  assert.deepEqual(rankSubjects(subjects, 'كيمياء').map(({ subject }) => subject.id), []);
});
