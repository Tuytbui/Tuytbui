/**
 * Card Spending – Web App
 * ------------------------------------------------------------
 * Serves the dashboard as a mobile web page. Every time the page is opened
 * (or refreshed), it reads the Sheet directly. Nothing is cached, so
 * email/SOL transactions written to TamTinh by the 15-minute trigger appear
 * on the next load.
 *
 * Calculation logic follows the formulas on the Dashboard sheet one for one:
 *   A (statement period) = SUMIFS(GiaoDich.Amount, Period = month, Counts = "Có")
 *   B (txn month)        = SUMIFS(GiaoDich.Amount, TxnMonth = month, Counts = "Có")
 *   Pending              = SUMIFS(TamTinh.Amount, TxnMonth = month, StmtStatus = "Chưa có sao kê", Counts = "Có")
 *   Latest total         = B + Pending
 *   Month status (B)     = same logic as row 54 of BC_ThangGD
 *
 * Only these functions can be called from the browser: doGet, wa_api.
 * Every helper ends in "_" (private: google.script.run cannot call it).
 */

var WA = {
  // Spreadsheet ID of ChiTieu_TheTinDung. Needed when the script runs in a standalone project.
  SHEET_ID: '1JFBF1nEQsaDdvGdyixeB9mug3Y1APB0MsbA9GHDf_08',
  TZ: 'Asia/Saigon',
  CARDS: ['MB', 'HSBC', 'Shinhan'],
  YES: 'Có',
  PENDING_STATUS: 'Chưa có sao kê',
  REWARD_TYPE: 'Ưu đãi thẻ',
  SHEETS: { gd: 'GiaoDich', tt: 'TamTinh', log: 'NhatKyNhap', cat: 'DanhMuc', dash: 'Dashboard' },
  TITLE: 'Card Spending'
};

/* =========================== ENTRY POINTS =========================== */

/**
 * If this project ALREADY has a doGet (for example, to receive data from an iPhone Shortcut),
 * delete this function and call wa_doGet(e) from the existing doGet instead.
 */
function doGet(e) {
  return wa_doGet(e);
}

function wa_doGet(e) {
  var p = (e && e.parameter) || {};
  if (!wa_keyOk_(p.k)) {
    return HtmlService.createHtmlOutput(
      '<meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;padding:48px 24px;text-align:center;color:#334">' +
      '<div style="font-size:40px">🔒</div><h2>Access key required</h2>' +
      '<p>Open this page with the full link that includes <code>?k=…</code>.</p></div>'
    ).setTitle(WA.TITLE);
  }

  var t = HtmlService.createTemplateFromFile('WebApp');
  t.accessKey = p.k || '';
  try {
    t.dataJson = wa_safeJson_(wa_getData_());
  } catch (err) {
    t.dataJson = wa_safeJson_({ error: String(err && err.message || err) });
  }

  var out = t.evaluate().setTitle(WA.TITLE);
  var metas = [
    ['viewport', 'width=device-width, initial-scale=1, viewport-fit=cover'],
    ['apple-mobile-web-app-capable', 'yes'],
    ['mobile-web-app-capable', 'yes'],
    ['apple-mobile-web-app-status-bar-style', 'black-translucent'],
    ['apple-mobile-web-app-title', WA.TITLE]
  ];
  metas.forEach(function (m) { try { out.addMetaTag(m[0], m[1]); } catch (ignore) {} });

  var icon = PropertiesService.getScriptProperties().getProperty('FAVICON_URL');
  if (icon) { try { out.setFaviconUrl(icon); } catch (ignore) {} }
  return out;
}

/** Called by the page when you press Refresh / come back to the app. */
function wa_api(key) {
  if (!wa_keyOk_(key)) throw new Error('Access denied');
  return wa_safeJson_(wa_getData_());
}

/**
 * Run it ONCE from the editor (choose wa_selfTest → Run) to check the web app's numbers
 * against the Dashboard sheet for the month entered in Dashboard!B4. Results go to the Execution log.
 */
function wa_selfTest() {
  var ss = wa_ss_();
  var dash = ss.getSheetByName(WA.SHEETS.dash);
  var month = String(dash.getRange('B4').getDisplayValue()).trim();
  var data = wa_getData_();
  var m = data.byMonth[month];
  if (!m) { Logger.log('Month ' + month + ' has no data in the web app.'); return; }

  var v = function (a1) { return Number(dash.getRange(a1).getValue()) || 0; };
  var checks = [
    ['Latest total (B5)', v('B5'), m.latest],
    ['A – statement period (B6)', v('B6'), m.A],
    ['B – txn month (B8)', v('B8'), m.B],
    ['Rewards (B10)', v('B10'), m.rewardsA],
    ['Needs review – count (B11)', v('B11'), m.reviewCount],
    ['Needs review – value (B12)', v('B12'), m.reviewValue],
    ['Pending – this month (E25)', v('E25'), m.pending]
  ];
  m.cards.forEach(function (c, i) {
    var row = 28 + i;
    if (String(dash.getRange('A' + row).getValue()) === c.card) {
      checks.push(['Card ' + c.card + ' – spend A (B' + row + ')', v('B' + row), c.spendA]);
      checks.push(['Card ' + c.card + ' – balance (C' + row + ')', v('C' + row), c.balance]);
    }
  });
  var fail = 0;
  checks.forEach(function (c) {
    var ok = Math.abs(c[1] - c[2]) < 0.5;
    if (!ok) fail++;
    Logger.log((ok ? 'OK    ' : 'WRONG ') + c[0] + ': Sheet=' + c[1] + ' | WebApp=' + c[2]);
  });
  Logger.log(fail ? ('❌ ' + fail + ' mismatches') : '✅ Everything matches the Dashboard for month ' + month);
}

/* =========================== READ SHEET =========================== */

function wa_ss_() {
  var ss = null;
  try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (ignore) {}
  return ss || SpreadsheetApp.openById(WA.SHEET_ID);
}

function wa_keyOk_(k) {
  var key = PropertiesService.getScriptProperties().getProperty('DASHBOARD_KEY');
  return !key || String(k || '') === key;
}

function wa_getData_() {
  var ss = wa_ss_();
  var raw = {
    gd: wa_readTable_(ss, WA.SHEETS.gd, 1, {
      id: ['ID', 0], card: ['Thẻ', 1], period: ['Kỳ sao kê', 2], date: ['Ngày GD', 3],
      month: ['Tháng GD', 5], desc: ['Diễn giải gốc', 6], amount: ['Số tiền (VND)', 7],
      type: ['Loại GD', 8], counts: ['Tính vào chi tiêu', 9], cat2: ['Nhóm cấp 2', 10],
      cat1: ['Nhóm cấp 1', 11], review: ['Cần xác nhận', 13]
    }),
    tt: wa_readTable_(ss, WA.SHEETS.tt, 1, {
      id: ['ID', 0], card: ['Thẻ', 1], date: ['Ngày giờ GD', 2], month: ['Tháng GD', 3],
      desc: ['Diễn giải (theo thông báo)', 4], amount: ['Số tiền (VND)', 5], type: ['Loại GD', 6],
      counts: ['Tính vào chi tiêu', 7], cat2: ['Nhóm cấp 2', 8], cat1: ['Nhóm cấp 1', 9],
      review: ['Cần xác nhận', 10], stmt: ['Trạng thái sao kê', 11], source: ['Nguồn', 12],
      recordedAt: ['Thời điểm ghi', 13]
    }),
    log: wa_readTable_(ss, WA.SHEETS.log, 4, {
      card: ['Thẻ', 0], period: ['Kỳ sao kê', 1], from: ['Từ ngày', 3], to: ['Đến ngày', 4],
      due: ['Hạn thanh toán', 5], balance: ['Dư nợ cuối kỳ theo sao kê', 8], result: ['Kết quả', 12]
    }),
    cats1: wa_readCategories_(ss)
  };
  var now = new Date();
  return wa_compute_(raw, {
    today: Utilities.formatDate(now, WA.TZ, "yyyy-MM-dd'T'HH:mm"),
    loadedAt: Utilities.formatDate(now, WA.TZ, "yyyy-MM-dd'T'HH:mm:ss")
  });
}

/**
 * Reads a sheet into an array of objects. Columns are found by their header names
 * (safe if a column is inserted or moved); falls back to the default position if a header is not found.
 */
function wa_readTable_(ss, name, headerRow, spec) {
  var sh = ss.getSheetByName(name);
  if (!sh) throw new Error('Sheet not found: ' + name);
  var lastRow = sh.getLastRow(), lastCol = sh.getLastColumn();
  if (lastRow <= headerRow) return [];
  var rng = sh.getRange(headerRow, 1, lastRow - headerRow + 1, lastCol);
  var vals = rng.getValues(), disp = rng.getDisplayValues();
  var head = disp[0].map(wa_norm_);
  var idx = {};
  Object.keys(spec).forEach(function (k) {
    var i = head.indexOf(wa_norm_(spec[k][0]));
    idx[k] = i >= 0 ? i : spec[k][1];
  });
  var rows = [];
  for (var r = 1; r < vals.length; r++) {
    var o = {}, empty = true;
    Object.keys(idx).forEach(function (k) {
      var i = idx[k];
      var v = vals[r][i], d = disp[r][i];
      if (v instanceof Date) d = wa_dateKey_(v, k === 'date' || k === 'recordedAt');
      o[k] = (k === 'amount' || k === 'balance') ? wa_num_(v, d) : wa_norm_(d);
      if (d !== '' && d != null) empty = false;
    });
    if (!empty) rows.push(o);
  }
  return rows;
}

function wa_readCategories_(ss) {
  var sh = ss.getSheetByName(WA.SHEETS.cat);
  if (!sh) return [];
  var last = sh.getLastRow();
  if (last < 4) return [];
  return sh.getRange(4, 2, last - 3, 1).getDisplayValues().map(function (r) { return wa_norm_(r[0]); });
}

function wa_dateKey_(d, withTime) {
  // Return dd/MM/yyyy[ HH:mm] so it goes through the same parser as text.
  return Utilities.formatDate(d, WA.TZ, withTime ? 'dd/MM/yyyy HH:mm' : 'dd/MM/yyyy');
}

/* =========================== PURE HELPERS (testable outside Apps Script) =========================== */

function wa_norm_(s) {
  s = s == null ? '' : String(s);
  if (s.normalize) s = s.normalize('NFC');
  return s.trim();
}

function wa_num_(v, d) {
  if (typeof v === 'number') return v;
  var s = String(d != null && d !== '' ? d : v || '').replace(/[,\s₫đ]/g, '');
  if (s === '-' || s === '') return 0;
  if (/^\(.*\)$/.test(s)) s = '-' + s.slice(1, -1);
  var n = Number(s);
  return isNaN(n) ? 0 : n;
}

/** 'dd/MM/yyyy[ HH:mm]' → 'yyyy-MM-dd[THH:mm]' (sortable string); returns '' if unparseable. */
function wa_isoKey_(s) {
  var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/.exec(String(s || '').trim());
  if (!m) {
    var m2 = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2}))?/.exec(String(s || '').trim());
    if (!m2) return '';
    return m2[1] + '-' + m2[2] + '-' + m2[3] + (m2[4] ? 'T' + m2[4] + ':' + m2[5] : '');
  }
  var p = function (x) { return ('0' + x).slice(-2); };
  return m[3] + '-' + p(m[2]) + '-' + p(m[1]) + (m[4] ? 'T' + p(m[4]) + ':' + m[5] : '');
}

function wa_monthKey_(s, fallbackDateKey) {
  s = String(s || '').trim();
  if (/^\d{4}-\d{2}$/.test(s)) return s;
  var k = wa_isoKey_(s);
  if (k) return k.slice(0, 7);
  return fallbackDateKey ? fallbackDateKey.slice(0, 7) : '';
}

function wa_lastDay_(month) {
  var y = +month.slice(0, 4), m = +month.slice(5, 7);
  var d = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return month + '-' + ('0' + d).slice(-2);
}

function wa_addMonth_(month, n) {
  var y = +month.slice(0, 4), m = +month.slice(5, 7) - 1 + n;
  y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
  return y + '-' + ('0' + (m + 1)).slice(-2);
}

/**
 * Computes all dashboard figures for every month from the raw data.
 * raw = { gd:[], tt:[], log:[], cats1:[] } (strings already normalized, amount is a number)
 */
function wa_compute_(raw, clock) {
  var YES = WA.YES;
  var gd = raw.gd.map(function (r) {
    var date = wa_isoKey_(r.date);
    return {
      id: r.id, card: r.card, period: wa_monthKey_(r.period), date: date,
      month: wa_monthKey_(r.month, date), desc: r.desc, amount: r.amount, type: r.type,
      counts: r.counts === YES, cat1: r.cat1, cat2: r.cat2, review: r.review === YES
    };
  }).filter(function (r) { return r.card || r.amount; });

  var tt = raw.tt.map(function (r) {
    var date = wa_isoKey_(r.date);
    return {
      id: r.id, card: r.card, date: date, month: wa_monthKey_(r.month, date), desc: r.desc,
      amount: r.amount, type: r.type, counts: r.counts === YES, cat1: r.cat1, cat2: r.cat2,
      review: r.review === YES, pending: r.stmt === WA.PENDING_STATUS, source: r.source,
      recordedAt: wa_isoKey_(r.recordedAt)
    };
  }).filter(function (r) { return r.card || r.amount; });

  var log = raw.log.map(function (r) {
    return {
      card: r.card, period: wa_monthKey_(r.period), from: wa_isoKey_(r.from), to: wa_isoKey_(r.to),
      due: wa_isoKey_(r.due), balance: r.balance, result: r.result
    };
  }).filter(function (r) { return r.card && r.period; });

  // Cards: the 3 defaults + any new card that appears in the data
  var cards = WA.CARDS.slice();
  gd.concat(tt, log).forEach(function (r) { if (r.card && cards.indexOf(r.card) < 0) cards.push(r.card); });

  // Level-1 groups: in DanhMuc order + any group that appears in the data but is not in DanhMuc
  var cats = [];
  (raw.cats1 || []).forEach(function (c) { if (c && cats.indexOf(c) < 0) cats.push(c); });
  gd.concat(tt).forEach(function (r) { if (r.counts && r.cat1 && cats.indexOf(r.cat1) < 0) cats.push(r.cat1); });

  // Months: the whole range from the earliest to the latest month with data
  var mset = {};
  gd.forEach(function (r) { if (r.month) mset[r.month] = 1; if (r.period) mset[r.period] = 1; });
  tt.forEach(function (r) { if (r.month && r.pending) mset[r.month] = 1; });
  var keys = Object.keys(mset).sort();
  var months = [];
  if (keys.length) {
    for (var mm = keys[0]; mm <= keys[keys.length - 1]; mm = wa_addMonth_(mm, 1)) months.push(mm);
  }

  // Statement coverage per card (BC_ThangGD rows 51–53)
  var cov = {};
  cards.forEach(function (c) {
    var rows = log.filter(function (l) { return l.card === c; });
    cov[c] = rows.length ? {
      min: rows.reduce(function (a, l) { return !a || (l.from && l.from < a) ? l.from : a; }, ''),
      max: rows.reduce(function (a, l) { return l.to > a ? l.to : a; }, '')
    } : null;
  });

  var sum = function (arr, f) { return arr.reduce(function (s, r) { return s + (f(r) ? r.amount : 0); }, 0); };

  var byMonth = {};
  months.forEach(function (m) {
    var first = m + '-01', last = wa_lastDay_(m);
    var gdB = gd.filter(function (r) { return r.month === m; });
    var gdA = gd.filter(function (r) { return r.period === m; });
    var ttP = tt.filter(function (r) { return r.month === m && r.pending && r.counts; });

    var status;
    if (!gdB.length) status = 'nodata';
    else {
      var allCovered = cards.slice(0, WA.CARDS.length).every(function (c) {
        return cov[c] && cov[c].min <= first && cov[c].max >= last;
      });
      status = allCovered ? 'closed' : 'provisional';
    }

    var B = sum(gdB, function (r) { return r.counts; });
    var A = sum(gdA, function (r) { return r.counts; });
    var P = sum(ttP, function () { return true; });

    byMonth[m] = {
      month: m,
      A: A, B: B, pending: P, latest: B + P,
      status: status,
      statementsLoaded: log.filter(function (l) { return l.period === m; }).length,
      statementsExpected: WA.CARDS.length,
      rewardsA: -sum(gdA, function (r) { return r.type === WA.REWARD_TYPE; }),
      reviewCount: gdA.filter(function (r) { return r.review; }).length,
      reviewValue: sum(gdA, function (r) { return r.review && r.counts; }),
      categories: cats.map(function (c) {
        return {
          name: c,
          A: sum(gdA, function (r) { return r.counts && r.cat1 === c; }),
          B: sum(gdB, function (r) { return r.counts && r.cat1 === c; }),
          pending: sum(ttP, function (r) { return r.cat1 === c; })
        };
      }),
      cards: cards.map(function (c) {
        var l = log.filter(function (x) { return x.card === c && x.period === m; });
        return {
          card: c,
          spendA: sum(gdA, function (r) { return r.counts && r.card === c; }),
          spendB: sum(gdB, function (r) { return r.counts && r.card === c; }),
          pending: sum(ttP, function (r) { return r.card === c; }),
          balance: l.reduce(function (s, x) { return s + x.balance; }, 0),
          due: l.reduce(function (a, x) { return x.due > a ? x.due : a; }, ''),
          hasStatement: l.length > 0
        };
      })
    };
  });

  // Latest per card (Dashboard rows 49–51)
  var defaultSource = { MB: 'Email MB', HSBC: 'Email HSBC', Shinhan: 'SOL app (iPhone)' };
  var live = cards.map(function (c) {
    var rows = tt.filter(function (r) { return r.card === c; });
    var lastTx = rows.reduce(function (a, r) { return r.date > a ? r.date : a; }, '');
    var src = '';
    rows.forEach(function (r) { if (r.date === lastTx && r.source) src = r.source; });
    var latestLog = log.filter(function (l) { return l.card === c; })
      .sort(function (a, b) { return a.to < b.to ? 1 : -1; })[0];
    return {
      card: c,
      lastStatementTo: cov[c] ? cov[c].max : '',
      latestStatement: latestLog ? { period: latestLog.period, balance: latestLog.balance, due: latestLog.due } : null,
      pending: sum(rows, function (r) { return r.pending && r.counts; }),
      lastTxn: lastTx,
      source: src || defaultSource[c] || ''
    };
  });

  // Transaction list: the full ledger + pending items not yet on a statement
  var txns = gd.map(function (r) {
    return { id: r.id, card: r.card, date: r.date, month: r.month, desc: r.desc, amount: r.amount,
      type: r.type, counts: r.counts, cat1: r.cat1, cat2: r.cat2, review: r.review, pending: false, source: 'Statement' };
  }).concat(tt.filter(function (r) { return r.pending; }).map(function (r) {
    return { id: r.id, card: r.card, date: r.date, month: r.month, desc: r.desc, amount: r.amount,
      type: r.type, counts: r.counts, cat1: r.cat1, cat2: r.cat2, review: r.review, pending: true, source: r.source };
  })).sort(function (a, b) {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return a.id < b.id ? 1 : -1;
  });

  var lastSync = tt.reduce(function (a, r) { return r.recordedAt > a ? r.recordedAt : a; }, '');
  var todayMonth = (clock.today || '').slice(0, 7);
  var defaultMonth = byMonth[todayMonth] ? todayMonth : (months.length ? months[months.length - 1] : todayMonth);

  return {
    version: 1,
    loadedAt: clock.loadedAt,
    today: clock.today,
    lastSync: lastSync,
    months: months,
    defaultMonth: defaultMonth,
    cards: cards,
    categories: cats,
    byMonth: byMonth,
    live: live,
    txns: txns
  };
}

function wa_safeJson_(o) {
  // Prevent "</script>" in the data (merchant names) from breaking the page when inlined into HTML
  var LS = new RegExp(String.fromCharCode(0x2028), 'g'), PS = new RegExp(String.fromCharCode(0x2029), 'g');
  return JSON.stringify(o).replace(/</g, '\\u003c').replace(LS, '\\u2028').replace(PS, '\\u2029');
}
