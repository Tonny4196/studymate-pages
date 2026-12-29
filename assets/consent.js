// 同意のページ（OAuth の authorization）。Supabase Auth の OAuth サーバーが「Site URL ＋ /oauth/consent?authorization_id=…」で開く。
(function () {
  'use strict';

  var A = window.StudymateAI;
  var $ = A.$;
  var STASH = 'studymate.oauth.authorization_id';
  var authorizationId = null;
  var details = null;

  function readAuthorizationId() {
    var fromUrl = new URLSearchParams(window.location.search).get('authorization_id');
    var id = fromUrl;
    if (!id) {
      // Apple・Google のログインから戻ったとき（URL に引数がない）は、ログインの前に控えたものを使う
      try { id = window.sessionStorage.getItem(STASH); } catch (e) { id = null; }
    }
    if (!id || !/^[A-Za-z0-9_-]{1,200}$/.test(id)) return null;
    try { window.sessionStorage.setItem(STASH, id); } catch (e) { /* 控えられなくても進める */ }
    return id;
  }

  function forget() {
    try { window.sessionStorage.removeItem(STASH); } catch (e) { /* なにもしない */ }
  }

  // 戻り先の URL を、利用者が見分けられる形にする
  function analyse(uri) {
    var out = { uri: String(uri || ''), host: '', known: null, loopback: false, web: false };
    var u;
    try { u = new URL(out.uri); } catch (e) { return out; }
    out.web = u.protocol === 'https:' || u.protocol === 'http:';
    // host は、国際化ドメインなら punycode（xn--…）で出る。似た文字での見せかけを防ぐため、そのまま出す
    out.host = out.web ? u.host : u.protocol;
    out.loopback = out.web && (u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '[::1]');
    var list = A.cfg.knownClients || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].redirectUris.indexOf(out.uri) >= 0) { out.known = list[i]; break; }
    }
    return out;
  }

  function fail(text) {
    A.setText('error-text', text);
    A.view('error');
  }

  function busy(on) {
    $('approve').disabled = on || !canApprove();
    $('deny').disabled = on;
  }

  function canApprove() {
    return !!details && (details.dest.known || $('unknown-ack').checked);
  }

  function leave(redirectUrl) {
    forget();
    A.view('leaving');
    window.location.assign(redirectUrl);
  }

  // 許可・拒否のあとにサーバーが返す行き先が、見せた戻り先と同じ場所かを確かめる
  function sameDestination(redirectUrl, redirectUri) {
    try {
      var a = new URL(redirectUrl);
      var b = new URL(redirectUri);
      return a.protocol === b.protocol && a.host === b.host && a.pathname === b.pathname;
    } catch (e) {
      return false;
    }
  }

  function decide(approve) {
    var sb = A.client();
    busy(true);
    var call = approve
      ? sb.auth.oauth.approveAuthorization(authorizationId, { skipBrowserRedirect: true })
      : sb.auth.oauth.denyAuthorization(authorizationId, { skipBrowserRedirect: true });
    call.then(function (r) {
      if (r.error || !r.data || !r.data.redirect_url) {
        forget();
        fail('送れませんでした。許可の期限が切れたか、もう使われています。AI の側から、もう一度つなぎ直してください。' +
          (r.error ? '（' + r.error.message + '）' : ''));
        return;
      }
      if (!sameDestination(r.data.redirect_url, details.redirect_uri)) {
        forget();
        fail('サーバーが返した行き先が、画面に出した戻り先と違ったので、止めました。AI の側から、もう一度つなぎ直してください。');
        return;
      }
      leave(r.data.redirect_url);
    }).catch(function () {
      busy(false);
      A.show('consent-error', true);
    });
  }

  function renderConsent(user) {
    var name = (details.client && details.client.name ? String(details.client.name) : '').trim();
    if (name.length > 60) name = name.slice(0, 60) + '…';
    var shown = name || '名前のない相手';
    var dest = details.dest;

    A.setText('client-name', shown);
    A.setText('client-name-2', shown);
    A.setText('dest-host', dest.host || '（読み取れない URL）');
    A.setText('dest-uri', dest.uri);
    A.setText('account', A.accountLabel(user));

    A.show('dest-known', !!dest.known);
    A.show('dest-unknown', !dest.known);
    if (dest.known) A.setText('dest-known-label', dest.known.label);
    A.show('dest-loopback', !dest.known && dest.loopback);
    A.show('dest-remote', !dest.known && !dest.loopback);

    $('unknown-ack').checked = false;
    $('unknown-ack').addEventListener('change', function () { busy(false); });
    $('approve').addEventListener('click', function () { if (canApprove()) decide(true); });
    $('deny').addEventListener('click', function () { decide(false); });
    busy(false);
    A.view('consent');
  }

  function load() {
    A.currentUser().then(function (cur) {
      var user = cur.user;
      if (!user) {
        A.view('login');
        return;
      }
      // 匿名のアカウントには、許可のボタンを出さない。許可の中身も読まない（読むと、この許可がその匿名のアカウントに結びつく）
      if (user.is_anonymous) {
        A.view('anonymous');
        return;
      }
      A.view('loading');
      return A.client().auth.oauth.getAuthorizationDetails(authorizationId).then(function (r) {
        if (r.error || !r.data) {
          forget();
          fail('この許可は、期限が切れたか、もう使われています。AI の側から、もう一度つなぎ直してください。' +
            (r.error ? '（' + r.error.message + '）' : ''));
          return;
        }
        // 前に許可した相手：サーバーが、同意を飛ばして戻り先を返す
        if (r.data.redirect_url && !r.data.authorization_id) {
          leave(r.data.redirect_url);
          return;
        }
        details = r.data;
        details.dest = analyse(details.redirect_uri);
        renderConsent(user);
      });
    }).catch(function () {
      fail('通信できませんでした。電波のよい所で、このページを読み込み直してください。');
    });
  }

  function start() {
    if (!A.boot()) return;

    authorizationId = readAuthorizationId();
    if (!authorizationId) {
      A.view('no-request');
      return;
    }

    A.wireLogin(load);

    // 別のアカウントに替える・匿名のアカウントをやめる：このブラウザのログインを消して、ログインの画面へ
    var switches = document.querySelectorAll('[data-action="switch-account"]');
    for (var i = 0; i < switches.length; i++) {
      switches[i].addEventListener('click', function () {
        A.signOutHere().then(function () { window.location.reload(); });
      });
    }

    load();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
