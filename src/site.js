import { rankSubjects } from './search.mjs';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

function setStatus(element, message, isError = false) {
  if (!element) return;
  element.textContent = message;
  element.hidden = !message;
  element.toggleAttribute('data-error', isError);
  element.dataset.type = isError ? 'error' : 'success';
}

function initMenu() {
  const toggle = $('#menuToggle');
  const nav = $('#navLinks');
  if (!toggle || !nav) return;
  const close = () => {
    nav.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'فتح قائمة التنقل');
  };
  const open = () => {
    nav.classList.add('open');
    toggle.setAttribute('aria-expanded', 'true');
    toggle.setAttribute('aria-label', 'إغلاق قائمة التنقل');
  };
  toggle.setAttribute('aria-controls', 'navLinks');
  toggle.addEventListener('click', () => nav.classList.contains('open') ? close() : open());
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && nav.classList.contains('open')) { close(); toggle.focus(); }
  });
  document.addEventListener('click', (event) => {
    if (nav.classList.contains('open') && !nav.contains(event.target) && !toggle.contains(event.target)) close();
  });
  $$('.nav-link, #navLinks a').forEach((link) => link.addEventListener('click', close));
  window.addEventListener('resize', () => { if (window.innerWidth >= 900) close(); });
}

function initCatalog() {
  const search = $('#subjectSearch');
  const clear = $('#clearSearch');
  const grid = $('#subjectGrid');
  const count = $('#resultCount');
  const noResults = $('#noResults');
  const reset = $('#resetFilters');
  const filters = $$('[data-filter]');
  const cards = $$('.subject-card');
  if (!grid || !cards.length) return;
  let category = filters.find((button) => button.getAttribute('aria-pressed') === 'true')?.dataset.filter || 'الكل';

  const apply = () => {
    const subjects = cards.map((card) => ({
      id: card.dataset.id,
      title: card.dataset.title || '',
      category: card.dataset.category || '',
      summary: card.dataset.summary || '',
      keywords: (() => { try { return JSON.parse(card.dataset.keywords || '[]'); } catch { return []; } })(),
      card,
    }));
    const ranked = rankSubjects(subjects, search?.value || '', category);
    const positions = new Map(ranked.map((entry, index) => [entry.subject.card, index]));
    cards.forEach((card) => {
      const visible = positions.has(card);
      card.hidden = !visible;
      if (visible) card.style.order = String(positions.get(card));
    });
    ranked.forEach((entry) => grid.append(entry.subject.card));
    if (count) count.textContent = `${ranked.length} مادة`;
    if (noResults) noResults.hidden = ranked.length !== 0;
    if (clear) clear.hidden = !(search?.value || '');
  };

  filters.forEach((button) => button.addEventListener('click', () => {
    category = button.dataset.filter || 'الكل';
    filters.forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
    apply();
  }));
  search?.addEventListener('input', apply);
  clear?.addEventListener('click', () => { if (search) { search.value = ''; search.focus(); } apply(); });
  reset?.addEventListener('click', () => {
    category = 'الكل';
    if (search) search.value = '';
    filters.forEach((item) => item.setAttribute('aria-pressed', String(item.dataset.filter === 'الكل')));
    apply();
  });
  apply();
}

function initViews() {
  const grid = $('#subjectGrid');
  if (!grid) return;
  $$('[data-view="grid"], [data-view="list"]').forEach((button) => button.addEventListener('click', () => {
    const view = button.dataset.view;
    grid.dataset.view = view;
    $$('[data-view="grid"], [data-view="list"]').forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
  }));
}

function initFeedback() {
  const form = $('#feedbackForm');
  if (!form) return;
  form.action = 'https://formspree.io/f/moedeojp';
  const submit = $('#submitFeedback', form) || form.querySelector('[type="submit"]');
  const status = $('#formStatus');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const comment = form.elements.comment;
    const name = form.elements.student_name;
    if (!form.reportValidity()) return;
    const commentValue = String(comment?.value || '').trim();
    const nameValue = String(name?.value || '').trim();
    if (commentValue.length < 4) { comment?.setCustomValidity('اكتب تعليقاً من 4 أحرف على الأقل.'); comment?.reportValidity(); comment?.setCustomValidity(''); return; }
    if (commentValue.length > 700) { comment?.setCustomValidity('يجب ألا يتجاوز التعليق 700 حرف.'); comment?.reportValidity(); comment?.setCustomValidity(''); return; }
    if (nameValue.length > 48) { name?.setCustomValidity('يجب ألا يتجاوز الاسم 48 حرفاً.'); name?.reportValidity(); name?.setCustomValidity(''); return; }
    if (comment) comment.value = commentValue;
    if (name) name.value = nameValue;
    if (submit) submit.disabled = true;
    setStatus(status, 'جارٍ إرسال التعليق…');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' }, signal: controller.signal });
      if (!response.ok) throw new Error('server');
      form.reset();
      setStatus(status, 'تم إرسال تعليقك بنجاح. شكراً لمشاركتك.');
    } catch (error) {
      const message = error?.name === 'AbortError' ? 'انتهت مهلة الإرسال. تحقّق من الاتصال وحاول مرة أخرى.' : 'تعذر إرسال التعليق الآن. تحقّق من الاتصال وحاول مرة أخرى.';
      setStatus(status, message, true);
    } finally {
      clearTimeout(timer);
      if (submit) submit.disabled = false;
    }
  });
}

function initCopyButtons() {
  const globalStatus = $('#copyStatus');
  $$('[data-copy-message]').forEach((button) => button.addEventListener('click', async () => {
    const message = button.getAttribute('data-copy-message') || '';
    const status = button.nextElementSibling?.matches?.('[role="status"]') ? button.nextElementSibling : globalStatus;
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(message);
      else {
        const textarea = document.createElement('textarea');
        textarea.value = message; textarea.setAttribute('readonly', ''); textarea.style.position = 'fixed'; textarea.style.opacity = '0';
        document.body.appendChild(textarea); textarea.select();
        if (!document.execCommand('copy')) throw new Error('copy');
        textarea.remove();
      }
      setStatus(status, 'تم نسخ الرسالة.');
    } catch { setStatus(status, 'تعذر النسخ تلقائياً. حدّد الرسالة وانسخها يدوياً.', true); }
  }));
}

function initTheme() {
  const toggle = $('#themeToggle');
  if (!toggle) return;
  let saved = null;
  try { saved = localStorage.getItem('motafawiq-theme'); } catch { /* storage may be unavailable */ }
  if (saved === 'light' || saved === 'dark') document.documentElement.dataset.theme = saved;
  toggle.addEventListener('click', () => {
    const theme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('motafawiq-theme', theme); } catch { /* storage may be unavailable */ }
  });
}

function initBranchLinks() {
  const reveal = () => {
    if (!window.location.hash) return;
    let id;
    try { id = decodeURIComponent(window.location.hash.slice(1)); } catch { return; }
    const target = document.getElementById(id);
    if (target?.matches('.branch-detail')) target.open = true;
  };
  document.querySelectorAll('a[href^="#"]').forEach((link) => link.addEventListener('click', () => {
    const target = document.getElementById(link.getAttribute('href').slice(1));
    if (target?.matches('.branch-detail')) target.open = true;
  }));
  window.addEventListener('hashchange', reveal);
  reveal();
}

export function initSite() {
  initMenu(); initCatalog(); initViews(); initFeedback(); initCopyButtons(); initTheme(); initBranchLinks();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initSite, { once: true });
  else initSite();
}
