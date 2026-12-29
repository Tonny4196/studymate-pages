// AI とつなぐ（STM-0030）：同意のページと連携の管理が共に使うもの。
// 相手（AI のクライアント）が付けた名前などは、必ず textContent で出す（HTML として入れない）。
(function () {
  'use strict';

  var cfg = window.STUDYMATE_CONFIG || { ready: false };
  var client = null;

  function $(id) { return document.getElementById(id); }

  function show(el, on) {
    if (typeof el === 'string') el = $(el);
    if (el) el.hidden = !on;
  }

  // 1つの画面だけを出す（data-view の付いた要素のうち、名前の合うもの）
  function view(name) {
    var all = document.querySelectorAll('[data-view]');
    for (var i = 0; i < all.length; i++) all[i].hidden = all[i].getAttribute('data-view') !== name;
  }

  function setText(id, text) {
    var el = $(id);
    if (el) el.textContent = text == null ? '' : String(text);
  }

  // ほかのサイトの枠（iframe）の中では動かさない。見えない枠に重ねて「許可する」を押させる手口を防ぐ。
  function framed() {
    try { return window.top !== window.self; } catch (e) { return true; }
  }

  function getClient() {
    if (client) return client;
    if (!cfg.ready || !window.supabase) return null;
    client = window.supabase.createClient(cfg.supabaseUrl, cfg.publishableKey, {
      auth: {
        flowType: 'pkce',
        detectSessionInUrl: true,
        persistSession: true,
        autoRefreshToken: true,
        // ログインは、このタブを閉じるまで。ブラウザに残さない。
        storage: window.sessionStorage,
        storageKey: 'studymate.web.auth'
      }
    });
    return client;
  }

  // ログインから戻ってくる先。引数を付けない（Supabase の「戻ってよい URL」に1つ足せば済むように）。
  function selfUrl() {
    return window.location.origin + window.location.pathname;
  }

  // Apple・Google のログインがエラーで戻ってきたときの文（URL の error_description）
  function loginErrorFromUrl() {
    var q = new URLSearchParams(window.location.search);
    var h = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    var code = q.get('error') || h.get('error');
    if (!code) return null;
    return q.get('error_description') || h.get('error_description') || code;
  }

  function accountLabel(user) {
    if (!user) return '';
    if (user.is_anonymous) return '匿名のアカウント';
    var provider = user.app_metadata && user.app_metadata.provider;
    var via = provider === 'apple' ? 'Apple' : provider === 'google' ? 'Google' : provider === 'email' ? 'メール' : '';
    var email = user.email || '';
    if (email && via) return email + '（' + via + ' でログイン）';
    if (email) return email;
    if (via) return via + ' でログインしたアカウント';
    return 'ログインしたアカウント';
  }

  function formatDate(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    try {
      return new Intl.DateTimeFormat('ja-JP', {
        timeZone: 'Asia/Tokyo', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
      }).format(d) + '（日本時間）';
    } catch (e) {
      return d.toISOString();
    }
  }

  // ログインの画面（data-view="login"）のボタンをつなぐ。ログインできたら onDone を呼ぶ。
  function wireLogin(onDone) {
    var sb = getClient();
    var msg = $('login-error');

    function fail(text) {
      if (!msg) return;
      msg.textContent = text;
      msg.hidden = false;
    }

    function oauth(provider) {
      return function () {
        if (msg) msg.hidden = true;
        sb.auth.signInWithOAuth({ provider: provider, options: { redirectTo: selfUrl() } }).then(function (r) {
          if (r.error) fail('ログインを始められませんでした。時間をおいて、もう一度お試しください。（' + r.error.message + '）');
        });
      };
    }

    var apple = $('login-apple');
    var google = $('login-google');
    if (apple) apple.addEventListener('click', oauth('apple'));
    if (google) google.addEventListener('click', oauth('google'));

    var fromUrl = loginErrorFromUrl();
    if (fromUrl) fail('ログインできませんでした。もう一度お試しください。（' + fromUrl + '）');

    // 試験用のログイン（手元だけ。config.js の devLogin）
    var dev = $('dev-login');
    if (dev && cfg.devLogin) {
      dev.hidden = false;
      var form = $('dev-login-form');
      if (form) {
        form.addEventListener('submit', function (ev) {
          ev.preventDefault();
          sb.auth.signInWithPassword({ email: $('dev-email').value, password: $('dev-password').value }).then(function (r) {
            if (r.error) fail('ログインできませんでした。（' + r.error.message + '）');
            else onDone();
          });
        });
      }
      var anon = $('dev-anon');
      if (anon) {
        anon.addEventListener('click', function () {
          sb.auth.signInAnonymously().then(function (r) {
            if (r.error) fail('匿名のログインができませんでした。（' + r.error.message + '）');
            else onDone();
          });
        });
      }
    }
  }

  // このブラウザのログインだけを消す（アプリや、つないだ AI は切らない）
  function signOutHere() {
    var sb = getClient();
    return sb.auth.signOut({ scope: 'local' }).catch(function () { return null; });
  }

  // 今のログインを、サーバーに聞いて確かめる。{ user } か { user: null } を返す。
  function currentUser() {
    var sb = getClient();
    return sb.auth.getSession().then(function (s) {
      if (s.error || !s.data.session) return { user: null };
      return sb.auth.getUser().then(function (u) {
        if (u.error || !u.data.user) return signOutHere().then(function () { return { user: null }; });
        return { user: u.data.user };
      });
    });
  }

  // はじめの確かめ。動かせないときは、その画面を出して false を返す。
  function boot() {
    if (framed()) { view('framed'); return false; }
    if (!cfg.ready || !window.supabase) { view('unready'); return false; }
    return true;
  }

  window.StudymateAI = {
    cfg: cfg,
    $: $,
    show: show,
    view: view,
    setText: setText,
    boot: boot,
    client: getClient,
    wireLogin: wireLogin,
    signOutHere: signOutHere,
    currentUser: currentUser,
    accountLabel: accountLabel,
    formatDate: formatDate
  };
})();
