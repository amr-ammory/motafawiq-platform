import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { Window } from 'happy-dom';
import { initSite } from '../src/site.js';

const html = (file) => readFile(path.join('site', file), 'utf8');
function setup(text, url='https://example.test/index.html') {
  const window = new Window({url, settings:{disableCSSFileLoading:true,disableJavaScriptFileLoading:true,disableComputedStyleRendering:true}});
  window.document.write(text);
  globalThis.window = window; globalThis.document = window.document;
  Object.defineProperty(globalThis, 'navigator', {value:window.navigator, configurable:true});
  initSite();
  return window;
}
const visibleTitles = () => [...document.querySelectorAll('.subject-card')].filter(card=>!card.hidden).map(card=>card.dataset.title);

test('home renders 19 individual material links in initial HTML', async()=>{
  setup(await html('index.html'));
  const links=[...document.querySelectorAll('.subject-card a')];
  assert.equal(links.length,19); assert.equal(new Set(links.map(a=>a.getAttribute('href'))).size,19);
  assert.equal(document.querySelector('h1').textContent,'اختر مادّتك.ابدأ من هنا.');
  assert.equal(document.querySelectorAll('canvas,iframe').length,0);
});

test('Arabic numerals, category filter and reset work in real catalog DOM',async()=>{
  setup(await html('index.html'));
  const input=document.querySelector('#subjectSearch');
  input.value='رِيَاضِيّات ١';input.dispatchEvent(new window.Event('input'));
  assert.deepEqual(visibleTitles(),['رياضيات 1']);
  document.querySelector('[data-filter="البرامج الهندسية"]').click();
  assert.equal(visibleTitles().length,0);assert.equal(document.querySelector('#noResults').hidden,false);
  document.querySelector('#resetFilters').click();assert.equal(visibleTitles().length,19);
  document.querySelector('[data-filter="البرامج الهندسية"]').click();assert.equal(visibleTitles().length,4);
});

test('catalog view switches and clear search restores materials',async()=>{
  setup(await html('index.html'));
  document.querySelector('button[data-view="list"]').click();assert.equal(document.querySelector('#subjectGrid').dataset.view,'list');
  const input=document.querySelector('#subjectSearch');input.value='ماتلاب';input.dispatchEvent(new window.Event('input'));
  assert.deepEqual(visibleTitles(),['ماتلاب']);document.querySelector('#clearSearch').click();assert.equal(visibleTitles().length,19);assert.equal(document.activeElement,input);
});

test('mobile menu updates aria-expanded and Escape restores focus',async()=>{
  setup(await html('index.html'));
  const toggle=document.querySelector('#menuToggle');toggle.click();assert.equal(toggle.getAttribute('aria-expanded'),'true');assert.ok(document.querySelector('#navLinks').classList.contains('open'));
  document.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Escape'}));assert.equal(toggle.getAttribute('aria-expanded'),'false');assert.equal(document.activeElement,toggle);
});

test('successful feedback reports success and resets only after response',async()=>{
  setup(await html('contact.html'));const originalFetch=globalThis.fetch;let calls=0;
  globalThis.fetch=async(url,options)=>{calls++;assert.equal(url,'https://formspree.io/f/moedeojp');assert.equal(options.method,'POST');return {ok:true}};
  globalThis.FormData=window.FormData;
  const form=document.querySelector('#feedbackForm');form.reportValidity=()=>true;form.elements.comment.value='تعليق تجريبي معزول';
  form.dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,10));
  assert.equal(calls,1);assert.match(document.querySelector('#formStatus').textContent,/بنجاح/);assert.equal(form.elements.comment.value,'');assert.equal(document.querySelector('#submitFeedback').disabled,false);globalThis.fetch=originalFetch;
});

test('feedback failure keeps the message and never claims success',async()=>{
  setup(await html('contact.html'));const originalFetch=globalThis.fetch;globalThis.fetch=async()=>({ok:false});globalThis.FormData=window.FormData;
  const form=document.querySelector('#feedbackForm');form.reportValidity=()=>true;form.elements.comment.value='ملاحظتي محفوظة عند الفشل';form.dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,10));
  assert.match(document.querySelector('#formStatus').textContent,/تعذر/);assert.equal(form.elements.comment.value,'ملاحظتي محفوظة عند الفشل');assert.equal(document.querySelector('#submitFeedback').disabled,false);globalThis.fetch=originalFetch;
});

test('all pages have unique titles, descriptions, one h1 and valid local assets/links',async()=>{
  const files=['index.html','about.html','branches.html','contact.html','subscription.html','privacy.html',...(await readdir('site/subjects')).map(x=>'subjects/'+x)];
  const titles=new Set();const seenFiles=new Set((await readdir('site',{recursive:true})).map(x=>x.replaceAll('\\','/')));
  for(const file of files){
    const window=new Window({url:'https://example.test/'+file,settings:{disableCSSFileLoading:true,disableJavaScriptFileLoading:true}});window.document.write(await html(file));const doc=window.document;
    assert.equal(doc.querySelectorAll('h1').length,1,file);assert.ok(doc.querySelector('meta[name="description"]')?.content.length>30,file);assert.ok(!titles.has(doc.title),'duplicate title '+file);titles.add(doc.title);
    for(const el of doc.querySelectorAll('a[href],link[href],script[src],img[src]')){
      const raw=el.getAttribute('href')||el.getAttribute('src');if(!raw||/^(https?:|mailto:|tel:)/.test(raw))continue;
      const parsed=new URL(raw,'https://example.test/'+file);const local=decodeURIComponent(parsed.pathname).slice(1)||'index.html';assert.ok(seenFiles.has(local),`${file} -> ${raw}`);
      if(parsed.hash&&local===file)assert.ok(doc.getElementById(decodeURIComponent(parsed.hash.slice(1))),`${file} -> missing ${parsed.hash}`);
    }
    JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent);
  }
  assert.equal(files.length,25);
});

test('branch index links reveal the selected collapsed specialization',async()=>{
  setup(await html('branches.html'),'https://example.test/branches.html');
  const target=document.querySelector('#energy');assert.equal(target.open,false);
  document.querySelector('a[href="#energy"]').click();assert.equal(target.open,true);
});
