// 只增强现有 HTML。关闭脚本时仍可使用目录和原始表格。
(() => {
  'use strict';

  const select = (selector, root = document) => root.querySelector(selector);
  const list = (selector, root = document) => [...root.querySelectorAll(selector)];
  const compact = window.matchMedia('(max-width: 59.99rem)');

  function attachMenu(button, toc) {
    const expanded = () => button.getAttribute('aria-expanded') === 'true';
    const close = (restore = false) => {
      button.setAttribute('aria-expanded', 'false');
      toc.classList.remove('open');
      if (restore) button.focus({ preventScroll: true });
    };

    button.addEventListener('click', () => {
      if (expanded()) return close(true);
      button.setAttribute('aria-expanded', 'true');
      toc.classList.add('open');
      const link = select('[aria-current="location"]', toc) || select('a', toc);
      link.focus({ preventScroll: true });
      revealLink(toc, link);
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && expanded()) close(true);
    });
    const dismissOutside = event => {
      if (expanded() && !button.contains(event.target) && !toc.contains(event.target)) close();
    };
    document.addEventListener('click', dismissOutside);
    document.addEventListener('focusin', dismissOutside);
    toc.addEventListener('click', event => {
      if (expanded() && event.target.closest('a')) close();
    });
    compact.addEventListener('change', () => close());
    window.addEventListener('pageshow', () => close());
  }

  // 仅滚动目录本身，避免 scrollIntoView 改变正文位置。
  function revealLink(toc, link) {
    if (!toc.clientHeight) return;
    const area = toc.getBoundingClientRect();
    const target = link.getBoundingClientRect();
    if (target.top < area.top) toc.scrollBy(0, target.top - area.top - 8);
    if (target.bottom > area.bottom) toc.scrollBy(0, target.bottom - area.bottom + 8);
  }

  function trackChapter(toc) {
    const chapters = list('ol a[href^="#"]', toc)
      .map(link => ({ link, section: document.getElementById(link.hash.slice(1)) }))
      .filter(item => item.section);
    if (!chapters.length) return;
    const bar = select('.site-bar');
    const update = () => {
      const threshold = bar.offsetHeight + 40;
      const nearEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      const active = nearEnd ? chapters.at(-1) :
        chapters.filter(item => item.section.getBoundingClientRect().top <= threshold).at(-1) || chapters[0];
      if (active.link.hasAttribute('aria-current')) return;
      select('[aria-current]', toc)?.removeAttribute('aria-current');
      active.link.setAttribute('aria-current', 'location');
      if (!toc.matches(':focus-within')) revealLink(toc, active.link);
    };
    let pending = false;
    const schedule = () => {
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => {
        pending = false;
        update();
      });
    };
    ['scroll', 'resize', 'hashchange', 'pageshow'].forEach(name => {
      window.addEventListener(name, schedule, { passive: true });
    });
    new ResizeObserver(schedule).observe(select('main'));
    update();
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function readingRow(row, headings) {
    const entry = element('article');
    const labels = element('dl');
    [...row.cells].forEach((cell, i) => {
      const contents = cell.cloneNode(true);
      const field = i === 0 ? element('div', 'row-title') : element('dd');
      field.append(...contents.childNodes);
      if (i === 0) entry.append(element('div', 'row-label', headings[i]), field);
      else labels.append(element('dt', '', headings[i]), field);
    });
    entry.append(labels);
    return entry;
  }

  function enhanceTable(wrapper) {
    const table = select('table', wrapper);
    if (!table?.caption || !table.tHead) return;
    wrapper.tabIndex = 0;
    wrapper.setAttribute('role', 'region');
    wrapper.setAttribute('aria-label', table.caption.textContent);
    // 合并单元格、多级表头及带内部锚点的表格只用原生横向滚动。
    if (table.tHead.rows.length !== 1 || select('[rowspan], [colspan], [id]', table)) return;
    const headings = [...table.tHead.rows[0].cells].map(th => th.textContent);
    const rows = list('tbody tr', table);
    if (!rows.every(row => row.cells.length === headings.length)) return;
    const group = element('div', 'comparison');
    const tools = element('div', 'table-tools');
    const title = element('span', '', table.caption.textContent);
    const button = element('button', '', '查看表格');
    button.type = 'button';
    button.addEventListener('click', () => {
      const wide = group.classList.toggle('wide');
      button.textContent = wide ? '逐行阅读' : '查看表格';
    });
    const reading = element('div', 'row-list');
    reading.append(...rows.map(row => readingRow(row, headings)));
    tools.append(title, button);
    wrapper.replaceWith(group);
    group.append(tools, wrapper, reading);
  }

  function setup() {
    const toc = select('#chapters');
    const button = select('[aria-controls="chapters"]');
    if (!toc || !button) return;
    list('.table-wrap').forEach(enhanceTable);
    list('pre').forEach(block => { block.tabIndex = 0; });
    attachMenu(button, toc);
    document.documentElement.classList.add('enhanced');
    trackChapter(toc);
  }

  setup();
})();
