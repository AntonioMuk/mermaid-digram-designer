/* 本文件由 agent-skill/gen-pack.mjs 从 js/i18n.js 自动复制生成，请勿在此文件修改。 */
/*
 * 国际化核心
 *  - 中文原文作为 key，词典按语言覆盖；缺失时回退英文、再回退中文
 *  - 支持 %s 顺序占位，用于含名称/数量的动态文案
 *  - 只翻译界面自身文本，不触碰用户画布内容
 */
(function (global) {
  'use strict';

  var LOCALES = [
    { code: 'zh', name: '中文', short: '中' },
    { code: 'en', name: 'English', short: 'EN' },
    { code: 'es', name: 'Español', short: 'ES' },
    { code: 'de', name: 'Deutsch', short: 'DE' },
    { code: 'ja', name: '日本語', short: '日' },
    { code: 'el', name: 'Ελληνικά', short: 'ΕΛ' },
    { code: 'ru', name: 'Русский', short: 'РУ' }
  ];
  var STORE_KEY = 'mermaid-designer:locale';
  var current = 'zh';
  var listeners = [];

  function data() {
    return (global.I18nData && global.I18nData[current]) || null;
  }

  function fallback() {
    return (global.I18nData && global.I18nData.en) || null;
  }

  function lookup(text) {
    if (current === 'zh') return text;
    var d = data();
    if (d && Object.prototype.hasOwnProperty.call(d, text)) return d[text];
    var f = fallback();
    if (f && Object.prototype.hasOwnProperty.call(f, text)) return f[text];
    return text;
  }

  function t(text, a, b, c, d) {
    if (text == null) return '';
    var out = String(lookup(String(text)));
    var args = [a, b, c, d];
    var index = 0;
    return out.replace(/%s/g, function () {
      var value = args[index++];
      return value == null ? '' : String(value);
    });
  }

  function currentLocale() {
    return current;
  }

  function localeMeta(code) {
    for (var i = 0; i < LOCALES.length; i++) {
      if (LOCALES[i].code === (code || current)) return LOCALES[i];
    }
    return LOCALES[0];
  }

  function supported(code) {
    return LOCALES.some(function (item) { return item.code === code; });
  }

  function detect() {
    var saved = null;
    try {
      saved = global.localStorage.getItem(STORE_KEY);
    } catch (e) { /* ignore */ }
    if (saved && supported(saved)) return saved;
    return 'zh';
  }

  function setLocale(code) {
    if (!supported(code)) return false;
    current = code;
    try {
      global.localStorage.setItem(STORE_KEY, code);
    } catch (e) { /* ignore */ }
    listeners.forEach(function (fn) {
      try { fn(code); } catch (e) { /* ignore */ }
    });
    return true;
  }

  function onChange(fn) {
    if (typeof fn === 'function') listeners.push(fn);
  }

  function isHan(text) {
    return /[\u4e00-\u9fa5]/.test(text);
  }

  function translateTextNode(node) {
    // 首次翻译前保存中文原文，切换语言时始终从原文重新翻译
    if (node.__i18nRaw == null) node.__i18nRaw = node.nodeValue;
    var value = node.__i18nRaw;
    var key = value.trim();
    if (!key || !isHan(key)) return;
    var translated = t(key);
    node.nodeValue = translated === key ? value : value.replace(key, translated);
  }

  function translateDom(root) {
    if (!root || !root.ownerDocument) return;
    var doc = root.ownerDocument;
    var walker = doc.createTreeWalker(root, 4 /* SHOW_TEXT */, {
      acceptNode: function (node) {
        var parent = node.parentElement;
        if (!parent) return 2 /* REJECT */;
        var tag = parent.tagName;
        if (/^(INPUT|TEXTAREA|SELECT|OPTION|SCRIPT|STYLE)$/.test(tag)) return 2;
        if (parent.closest('[data-no-i18n]')) return 2;
        if (isHan(node.nodeValue)) return 1;
        return node.__i18nRaw && isHan(node.__i18nRaw) ? 1 : 2;
      }
    });
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(translateTextNode);
  }

  function translateAttrs(root) {
    if (!root || !root.querySelectorAll) return;
    Array.prototype.forEach.call(root.querySelectorAll('[title], [aria-label], [placeholder]'), function (el) {
      if (el.closest('[data-no-i18n]')) return;
      el.__i18nAttrs = el.__i18nAttrs || {};
      ['title', 'aria-label', 'placeholder'].forEach(function (name) {
        var current = el.getAttribute(name);
        if (!current) return;
        if (el.__i18nAttrs[name] == null) el.__i18nAttrs[name] = current;
        var value = el.__i18nAttrs[name];
        if (!isHan(value)) return;
        el.setAttribute(name, t(value));
      });
    });
  }

  function tr(text) {
    if (text == null || typeof text !== 'string' || !isHan(text)) return text;
    return t(text);
  }

  // 仅用于新建模板工程时本地化示例内容，绝不用于用户已有数据
  function localizeState(state) {
    if (!state) return state;
    (state.participants || []).forEach(function (p) { p.name = tr(p.name); });
    (state.messages || []).forEach(function (m) { m.text = tr(m.text); });
    (state.groups || []).forEach(function (g) {
      g.text = tr(g.text);
      (g.dividers || []).forEach(function (d) { d.text = tr(d.text); });
    });
    (state.nodes || []).forEach(function (n) {
      n.text = tr(n.text);
      if (n.annotation) n.annotation = tr(n.annotation);
      if (Array.isArray(n.attributes)) n.attributes = n.attributes.map(function (a) { return tr(a); });
      if (Array.isArray(n.methods)) n.methods = n.methods.map(function (m) { return tr(m); });
      if (Array.isArray(n.fields)) n.fields.forEach(function (f) {
        if (f.comment) f.comment = tr(f.comment);
      });
    });
    (state.edges || []).forEach(function (e) { e.text = tr(e.text); });
    (state.notes || []).forEach(function (n) { n.text = tr(n.text); });
    return state;
  }

  function translations(source) {
    var out = [source];
    var all = global.I18nData || {};
    Object.keys(all).forEach(function (code) {
      var dict = all[code];
      if (dict && dict[source] && out.indexOf(dict[source]) < 0) out.push(dict[source]);
    });
    return out;
  }

  function defaultLabel(label, count) {
    var base = t(label);
    var gap = current === 'zh' || current === 'ja' ? '' : ' ';
    return base + gap + count;
  }

  function joinCount(label, count) {
    return t(label) + ' ' + count;
  }

  current = detect();

  global.I18n = {
    locales: LOCALES,
    t: t,
    tr: tr,
    ui: t,
    current: currentLocale,
    meta: localeMeta,
    supported: supported,
    setLocale: setLocale,
    onChange: onChange,
    translateDom: translateDom,
    translateAttrs: translateAttrs,
    localizeState: localizeState,
    translations: translations,
    defaultLabel: defaultLabel,
    joinCount: joinCount
  };
})(window);
