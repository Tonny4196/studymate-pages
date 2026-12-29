// AI とつなぐ（STM-0030）：同意のページと連携の管理が共に使うもの。
// 相手（AI のクライアント）が付けた名前などは、必ず textContent で出す（HTML として入れない）。
(function () {
  'use strict';

  var cfg = window.STUDYMATE_CONFIG || { ready: false };
  var client = null;
  var STORAGE_KEY = 'studymate.web.auth';

  // 通信してよい相手を、この環境の Supabase だけに絞る。
  // HTML の CSP は、手元・staging・本番のどれでも動くように広い。CSP は、重ねるといちばん狭いものが効く。
  (function () {
    var meta = document.createElement('meta');
    meta.httpEquiv = 'Content-Security-Policy';
    meta.content = 'connect-src ' + (cfg.ready ? cfg.supabaseUrl : "'none'");
    document.head.appendChild(meta);
  })();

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
        storageKey: STORAGE_KEY
      }
    });
    return client;
  }

  // ログインから戻ってくる先。引数を付けない（Supabase の「戻ってよい URL」に1つ足せば済むように）。
  function selfUrl() {
    return window.location.origin + window.location.pathname;
  }

  // ログインの画面を出す。Apple・Google のログインから戻ってきたのにログインできていないときは、そのことを伝える。
  // URL の中の文（error_description）は、だれでも好きに書けるので、画面に出さない。
  function showLogin() {
    var q = new URLSearchParams(window.location.search);
    var h = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    var text = '';
    if (q.get('error') || h.get('error')) text = 'ログインできませんでした。もう一度お試しください。';
    // supabase-js は、ログインが済むと URL の code を消す。残っているのは、引き換えの通信が落ちたとき。
    // このとき supabase-js はログインの控えも消すので、読み込み直しても戻れない
    else if (q.get('code')) text = 'ログインを終えられませんでした。電波のよい所で、もう一度ログインしてください。';
    setText('login-error', text);
    show('login-error', !!text);
    view('login');
  }

  // サーバーの返事を受け取れなかったか（通信が切れた・サーバーの不調・混みあい）。
  // supabase-js は、通信の失敗も例外ではなく error で返す。このときは、送ったことが届いたかどうかが分からない。
  function noAnswer(error) {
    return !!error && (error.name === 'AuthRetryableFetchError' || !error.status || error.status >= 500 || error.status === 429);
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

  // このブラウザのログインだけを消す（アプリや、つないだ AI は切らない）。
  // サーバーの返事が遅い・来ないときも、このタブの分は必ず消して、3秒で先へ進む。
  function signOutHere() {
    var done = getClient().auth.signOut({ scope: 'local' }).catch(function () { return null; });
    var limit = new Promise(function (resolve) { window.setTimeout(resolve, 3000); });
    return Promise.race([done, limit]).then(function () {
      try { window.sessionStorage.removeItem(STORAGE_KEY); } catch (e) { /* なにもしない */ }
    });
  }

  // 今のログインを、サーバーに聞いて確かめる。{ user } か { user: null } を返す。
  // 返事を受け取れなかったときは、ログインを消さずに例外にする（呼んだ側が「通信できませんでした」を出す）。
  function currentUser() {
    var sb = getClient();
    return sb.auth.getSession().then(function (s) {
      if (noAnswer(s.error)) throw s.error;
      if (s.error || !s.data.session) return { user: null };
      return sb.auth.getUser().then(function (u) {
        if (noAnswer(u.error)) throw u.error;
        if (u.error || !u.data.user) return signOutHere().then(function () { return { user: null }; });
        return { user: u.data.user };
      });
    });
  }

  // はじめの確かめ。動かせないときは、その画面を出して false を返す。
  function boot() {
    if (framed()) { view('framed'); return false; }
    // 設定か supabase-js のファイルを読めなかった（通信が落ちた）ときは、「準備中」と言わない
    if (!window.STUDYMATE_CONFIG || !window.supabase) { view('broken'); return false; }
    if (!cfg.ready) { view('unready'); return false; }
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
    showLogin: showLogin,
    signOutHere: signOutHere,
    currentUser: currentUser,
    noAnswer: noAnswer,
    accountLabel: accountLabel,
    formatDate: formatDate
  };
})();
