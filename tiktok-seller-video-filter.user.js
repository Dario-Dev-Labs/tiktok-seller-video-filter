// ==UserScript==
// @name         TikTok Seller - Coluna VIDEO
// @namespace    https://github.com/otaviodario
// @version      1.4.1
// @description  Video column and filter for TikTok Seller product manager
// @description:pt-BR  Coluna de video e filtro no gerenciador de produtos do TikTok Seller
// @description:es  Columna de video y filtro en el administrador de productos de TikTok Seller
// @author       Otávio Dario (https://github.com/otaviodario)
// @license      MIT
// @homepageURL  https://github.com/Dario-Dev-Labs/tiktok-seller-video-filter
// @supportURL   https://github.com/Dario-Dev-Labs/tiktok-seller-video-filter/issues
// @updateURL    https://raw.githubusercontent.com/Dario-Dev-Labs/tiktok-seller-video-filter/main/tiktok-seller-video-filter.user.js
// @downloadURL  https://raw.githubusercontent.com/Dario-Dev-Labs/tiktok-seller-video-filter/main/tiktok-seller-video-filter.user.js
// @icon         https://www.google.com/s2/favicons?sz=64&domain=tiktok.com
// @match        https://seller-br.tiktok.com/*
// @run-at       document-start
// @grant        unsafeWindow
// @grant        GM_setValue
// @grant        GM_getValue
// @noframes
// ==/UserScript==

/*
 * TikTok Seller - Coluna VIDEO
 * Desenvolvido por Otávio Dario
 * GitHub: https://github.com/otaviodario
 * Repo: https://github.com/Dario-Dev-Labs/tiktok-seller-video-filter
 * License: MIT
 */

(function () {
  'use strict';

  const page_window = unsafeWindow;
  const list_path = '/api/v1/product/local/products/list';
  const detail_path = '/api/v1/product/local/product/get';
  const manage_path = '/product/manage';
  const cache_key = 'video_cache_v1';
  const request_delay = 350;
  const max_errors = 3;
  const cache = JSON.parse(GM_getValue(cache_key, '{}'));
  const products = new Map();
  const queue = [];
  const recheck_queue = [];
  const queued_ids = new Set();
  // Produtos ja consultados desde que a pagina foi aberta
  const verified = new Map();

  let list_url = null;
  let loaded_scope = null;
  let loading_list = false;
  let processing = false;
  let error_count = 0;
  let has_error = false;
  let filter_value = 'geral';
  let render_timer = null;
  let is_active = false;
  let current_step = '';
  let dom_observer = null;
  let network_observer = null;

  function is_manage_page() {
    return location.pathname.replace(/\/$/, '') === manage_path;
  }

  // Cada icone e uma lista de formas SVG
  const icons = {
    with: [{ tag: 'path', d: 'M6 4v16l14-8z', fill: '#fe2c55', stroke: '#fe2c55' }],
    without: [{ tag: 'path', d: 'M6 4v16l14-8z', stroke: '#9aa0a6' }, { tag: 'path', d: 'M3 3l18 18', stroke: '#9aa0a6' }],
    loading: [{ tag: 'path', d: 'M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z' }, { tag: 'circle', cx: 12, cy: 12, r: 3, fill: 'currentColor' }],
    camera: [{ tag: 'path', d: 'M3 7h12v10H3zM15 10.5l6-3.5v10l-6-3.5' }],
    all: [{ tag: 'path', d: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z' }],
    list: [{ tag: 'path', d: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01' }],
    recheck: [{ tag: 'path', d: 'M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5' }],
    error: [{ tag: 'path', d: 'M12 3l10 18H2zM12 10v5M12 18h.01', stroke: '#e8a100' }]
  };

  function create_icon(name, size) {
    const namespace = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(namespace, 'svg');
    const base = { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
    Object.entries(base).forEach(([key, value]) => svg.setAttribute(key, value));
    svg.style.cssText = 'display:inline-block;vertical-align:middle';
    if (name === 'loading') svg.classList.add('video_blink');
    icons[name].forEach(({ tag, ...attributes }) => {
      const shape = document.createElementNS(namespace, tag);
      Object.entries(attributes).forEach(([key, value]) => shape.setAttribute(key, value));
      svg.appendChild(shape);
    });
    return svg;
  }

  function add_styles() {
    if (document.getElementById('video_styles')) return;
    const style = document.createElement('style');
    style.id = 'video_styles';
    style.textContent = '@keyframes video_blink{0%,70%,100%{transform:scaleY(1)}85%{transform:scaleY(.1)}}' +
      '.video_blink{animation:video_blink 1.4s infinite;transform-origin:center}';
    document.head.appendChild(style);
  }

  function wait(time) {
    return new Promise((resolve) => setTimeout(resolve, time));
  }

  async function get_json(url) {
    const response = await page_window.fetch(url.toString(), { credentials: 'include' });
    const data = await response.json();
    if (data.code !== 0) throw new Error(data.message || 'codigo ' + data.code);
    return data.data;
  }

  // Aba, busca e filtros atuais (sem pagina e assinaturas)
  function get_scope(url) {
    const params = new URLSearchParams(url.search);
    ['page_number', 'page_size', 'X-Bogus', 'X-Gnarly', '_signature', 'msToken', 'X-Tts-Oec-Bsid', 'fp']
      .forEach((name) => params.delete(name));
    params.sort();
    return params.toString();
  }

  async function load_list() {
    if (!list_url || loading_list) return;
    const scope = get_scope(list_url);
    if (scope === loaded_scope) return;

    loading_list = true;
    const base_url = new URL(list_url);
    ['X-Bogus', 'X-Gnarly', '_signature'].forEach((name) => base_url.searchParams.delete(name));
    base_url.searchParams.set('page_size', '50');
    base_url.searchParams.set('video_script', '1');

    try {
      const found = new Map();
      let total = 0;
      let page_number = 1;
      do {
        base_url.searchParams.set('page_number', page_number);
        const data = await get_json(base_url);
        total = data.total_product_count || 0;
        const items = data.products || [];
        if (!items.length) break;
        for (const item of items) found.set(item.product_id, item);
        page_number++;
        await wait(request_delay);
      } while (found.size < total && page_number <= 100);

      products.clear();
      found.forEach((item, id) => {
        products.set(id, {
          name: item.product_name,
          sku: (item.skus || []).map((sku) => sku.seller_sku).filter(Boolean).join(', '),
          update_time: item.edit_time ? item.edit_time.update_time : 0
        });
      });
      has_error = false;
    } catch (error) {
      has_error = true;
        console.warn(error);
    }
    loaded_scope = scope;
    loading_list = false;
    products.forEach((info, id) => enqueue(id));
    process_queue();
    schedule_render();
  }

  // Cache vale enquanto o produto nao for editado
  function get_cached(id) {
    const saved = cache[id];
    const info = products.get(id);
    if (!saved) return null;
    if (info && saved.update_time !== info.update_time) return null;
    return saved;
  }

  // Quem tem video no cache fica para a segunda etapa (revalidacao)
  function enqueue(id) {
    const info = products.get(id);
    if (!info || queued_ids.has(id) || verified.get(id) === info.update_time) return;
    queued_ids.add(id);
    const saved = get_cached(id);
    if (saved && saved.has_video) recheck_queue.push(id);
    else queue.push(id);
  }

  async function process_queue() {
    if (processing || !list_url) return;
    processing = true;

    while (is_active && (queue.length || recheck_queue.length) && error_count < max_errors) {
      current_step = queue.length ? 'check' : 'recheck';
      const id = queue.length ? queue.shift() : recheck_queue.shift();
      const url = new URL(detail_path, location.origin);
      url.searchParams.set('product_id', id);
      ['locale', 'language', 'aid', 'app_name', 'device_platform', 'oec_seller_id', 'seller_id', 'timezone_name']
        .forEach((name) => {
          if (list_url.searchParams.has(name)) url.searchParams.set(name, list_url.searchParams.get(name));
        });

      try {
        const data = await get_json(url);
        if (!data.product) throw new Error('resposta sem produto');
        const video = data.product.video;
        cache[id] = {
          has_video: Boolean(video && (video.id || (video.video_infos || []).length)),
          update_time: products.has(id) ? products.get(id).update_time : 0
        };
        GM_setValue(cache_key, JSON.stringify(cache));
        verified.set(id, cache[id].update_time);
        error_count = 0;
        has_error = false;
      } catch (error) {
        error_count++;
        has_error = true;
        console.warn(error);
      }
      queued_ids.delete(id);
      schedule_render();
      await wait(request_delay);
    }

    processing = false;
    current_step = '';
    schedule_render();
  }

  function recheck_all() {
    queue.length = 0;
    recheck_queue.length = 0;
    queued_ids.clear();
    verified.clear();
    error_count = 0;
    has_error = false;
    loaded_scope = null;
    schedule_render();
  }

  function create_element(tag, css, text) {
    const element = document.createElement(tag);
    if (css) element.style.cssText = css;
    if (text) element.textContent = text;
    return element;
  }

  function paint_filter(button) {
    const selected = button.dataset.filter === filter_value;
    button.style.boxShadow = selected ? 'inset 0 0 0 2px #0f8f8f' : 'none';
    button.setAttribute('aria-pressed', selected);
  }

  function create_toolbar(search_input) {
    const holder = search_input.closest('.flat-item') || search_input.parentElement;
    const toolbar = create_element('div', 'display:flex;align-items:center;gap:8px;font-size:13px;flex-wrap:nowrap');
    toolbar.id = 'video_toolbar';

    const button_css = 'display:inline-flex;align-items:center;justify-content:center;width:34px;height:32px;padding:0;border:0;border-radius:4px;background:#f1f1f1;color:#111;cursor:pointer';
    const create_button = (icon_name, on_click) => {
      const button = create_element('button', button_css);
      button.type = 'button';
      button.appendChild(create_icon(icon_name, 18));
      button.addEventListener('click', on_click);
      return button;
    };

    const filters = create_element('div', 'display:flex;gap:2px');
    [['geral', 'all'], ['com', 'with'], ['sem', 'without']].forEach(([value, icon_name]) => {
      const button = create_button(icon_name, () => {
        filter_value = value;
        filters.querySelectorAll('button').forEach(paint_filter);
        schedule_render();
      });
      button.dataset.filter = value;
      paint_filter(button);
      filters.appendChild(button);
    });

    const list_button = create_button('list', open_list);
    const recheck_button = create_button('recheck', recheck_all);

    // Barra de progresso com largura fixa, para nao empurrar a tabela
    const summary = create_element('div', 'position:relative;flex:0 0 170px;height:32px;border-radius:4px;background:#f1f1f1;overflow:hidden');
    summary.id = 'video_summary';
    const fill = create_element('div', 'position:absolute;left:0;top:0;bottom:0;width:0;background:#b7e4d8;transition:width .3s');
    fill.id = 'video_fill';
    const label = create_element('span', 'position:absolute;inset:0;line-height:32px;text-align:center;white-space:nowrap;overflow:hidden;font-variant-numeric:tabular-nums;color:#111;display:flex;align-items:center;justify-content:center;gap:6px');
    label.id = 'video_label';
    summary.append(fill, label);

    toolbar.append(filters, list_button, recheck_button, summary);
    holder.appendChild(toolbar);
  }

  function matches_filter(id) {
    if (filter_value === 'geral') return true;
    const saved = get_cached(id);
    return Boolean(saved) && saved.has_video === (filter_value === 'com');
  }

  function get_state(saved) {
    if (saved) return saved.has_video ? 'with' : 'without';
    return error_count >= max_errors ? 'error' : 'loading';
  }

  function create_state_icon(saved) {
    const state = get_state(saved);
    const holder = create_element('span', 'width:24px');
    holder.appendChild(create_icon(state, 20));
    return holder;
  }

  // Lista com todos os produtos do filtro, de todas as paginas
  function open_list() {
    const overlay = create_element('div', 'position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center');
    const box = create_element('div', 'width:min(820px,92vw);max-height:80vh;overflow:auto;background:#fff;color:#111;border-radius:8px;padding:20px;font-size:13px');
    const rows = [...products].filter(([id]) => matches_filter(id));
    const heading = create_element('h3', 'display:flex;align-items:center;gap:8px;margin:0 0 12px;font-size:16px');
    heading.append(create_icon({ geral: 'all', com: 'with', sem: 'without' }[filter_value], 20), String(rows.length));
    box.appendChild(heading);

    rows.forEach(([id, info]) => {
      const saved = get_cached(id);
      const line = create_element('div', 'display:flex;gap:12px;padding:8px 0;border-top:1px solid #eee');
      const link = create_element('a', 'flex:1;color:#0f8f8f', info.name);
      link.href = '/product/edit/' + id;
      link.target = '_blank';
      line.append(
        create_state_icon(saved),
        create_element('span', 'width:90px', info.sku || '-'),
        link
      );
      box.appendChild(line);
    });

    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) overlay.remove();
    });
    overlay.appendChild(box);
    document.body.appendChild(overlay);
  }

  function apply_filter() {
    let style = document.getElementById('video_filter');
    if (!style) {
      style = document.createElement('style');
      style.id = 'video_filter';
      document.head.appendChild(style);
    }
    const selectors = [];
    if (is_active && filter_value !== 'geral') {
      products.forEach((info, id) => {
        if (matches_filter(id)) return;
        const row = 'tbody tr:has(input[value="' + id + '"])';
        // A segunda regra esconde a linha extra de SKUs do mesmo produto
        selectors.push(row, row + ' + tr:not(:has(input[type="checkbox"]))');
      });
    }
    const css = selectors.length ? selectors.join(',') + '{display:none !important}' : '';
    if (style.textContent !== css) style.textContent = css;
  }

  function update_table(table) {
    const header_row = table.querySelector('thead tr');
    if (!header_row || header_row.cells.length < 3) return;

    if (!header_row.querySelector('.video_header')) {
      const header = create_element('th', 'width:80px;text-align:center;vertical-align:middle');
      header.appendChild(create_icon('camera', 20));
      header.className = 'core-table-th video_header';
      header_row.insertBefore(header, header_row.cells[3] || null);
    }

    const col_group = table.querySelector('colgroup');
    if (col_group && !col_group.querySelector('.video_col')) {
      const col = create_element('col', 'width:80px');
      col.className = 'video_col';
      col_group.insertBefore(col, col_group.children[3] || null);
    }

    table.querySelectorAll('tbody tr').forEach((row) => {
      const checkbox = row.querySelector('input[type="checkbox"]');
      if (!checkbox || !/^\d{10,}$/.test(checkbox.value)) return;
      const id = checkbox.value;

      let cell = row.querySelector('.video_cell');
      if (!cell) {
        cell = create_element('td', 'text-align:center');
        cell.className = 'core-table-td video_cell';
        row.insertBefore(cell, row.cells[3] || null);
      }

      const saved = get_cached(id);
      // So redesenha quando muda, para a animacao nao reiniciar
      const state = get_state(saved);
      if (cell.dataset.state !== state) {
        cell.dataset.state = state;
        cell.replaceChildren(create_icon(state, 22));
      }

      enqueue(id);
    });
    process_queue();
  }

  function update_summary() {
    const summary = document.getElementById('video_summary');
    if (!summary) return;
    let with_video = 0;
    let without_video = 0;
    let done = 0;
    products.forEach((info, id) => {
      if (verified.get(id) === info.update_time) done++;
      const saved = get_cached(id);
      if (!saved) return;
      if (saved.has_video) with_video++;
      else without_video++;
    });

    let percent = products.size ? Math.round((done / products.size) * 100) : 0;
    let parts = [['with', with_video], ['without', without_video]];
    if (has_error) parts = [['error', '']];
    else if (loading_list) {
      parts = [['loading', '']];
      percent = 0;
    } else if (current_step && done < products.size) {
      const icon_name = current_step === 'check' ? 'loading' : 'recheck';
      parts = [[icon_name, done + '/' + products.size]];
    }

    const label = document.getElementById('video_label');
    const key = JSON.stringify(parts);
    if (label.dataset.key !== key) {
      label.dataset.key = key;
      label.replaceChildren();
      parts.forEach(([icon_name, value]) => label.append(create_icon(icon_name, 16), String(value)));
    }
    const fill = document.getElementById('video_fill');
    // Barra some quando termina
    const width = done < products.size ? percent + '%' : '0%';
    if (fill.style.width !== width) fill.style.width = width;
  }

  function render() {
    if (!is_active || !is_manage_page()) return;
    const search_input = document.querySelector('input[data-id="product.manage.search.input"]');
    const table = document.querySelector('table');
    if (!search_input || !table) return;
    if (!document.getElementById('video_toolbar')) create_toolbar(search_input);
    load_list();
    apply_filter();
    update_table(table);
    update_summary();
  }

  function schedule_render() {
    if (render_timer) return;
    // Redesenha antes do proximo quadro da tela
    render_timer = requestAnimationFrame(() => {
      render_timer = null;
      render();
    });
  }

  function activate() {
    is_active = true;
    add_styles();
    error_count = 0;
    has_error = false;
    loaded_scope = null;

    // Guarda o endereco da ultima consulta de lista feita pela propria pagina
    network_observer = new PerformanceObserver((entry_list) => {
      for (const entry of entry_list.getEntries()) {
        if (!entry.name.includes(list_path)) continue;
        const url = new URL(entry.name);
        // Ignora as consultas feitas por este script
        if (url.searchParams.has('video_script')) continue;
        list_url = url;
        schedule_render();
      }
    });
    network_observer.observe({ type: 'resource', buffered: true });

    dom_observer = new MutationObserver(schedule_render);
    dom_observer.observe(document.body, { childList: true, subtree: true });
    schedule_render();
  }

  function deactivate() {
    is_active = false;
    apply_filter();
    network_observer.disconnect();
    dom_observer.disconnect();
    queue.length = 0;
    recheck_queue.length = 0;
    queued_ids.clear();
  }

  // O TikTok troca de tela sem recarregar, entao confere o endereco
  function check_url() {
    if (!document.body) return;
    if (is_manage_page() && !is_active) activate();
    else if (!is_manage_page() && is_active) deactivate();
  }

  setInterval(check_url, 500);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', check_url);
  else check_url();
})();
