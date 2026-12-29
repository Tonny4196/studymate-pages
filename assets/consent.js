// 同意のページ（OAuth の authorization）。Supabase Auth の OAuth サーバーが「Site URL ＋ /oauth/consent?authorization_id=…」で開く。
(function () {
  'use strict';

  var A = window.StudymateAI;
  var $ = A.$;
  var STASH = 'studymate.oauth.authorization_id';
  var authorizationId = null;
  var currentUser = null;
  var details = null;
  var approveUnanswered = false; // 「許可する」を送ったのに、返事を受け取れなかったことがある
  var sending = false; // 許可・拒否を送って、返事を待っている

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
    var raw = String(uri || '');
    var out = { uri: raw, label: '（読み取れない URL）', kind: 'unreadable', known: null };
    var u;
    try { u = new URL(raw); } catch (e) { return out; }
    // host と href は、国際化ドメインなら punycode（xn--…）で出る。似た文字での見せかけを防ぐため、そのまま出す
    out.uri = u.href;
    if (u.protocol !== 'https:' && u.protocol !== 'http:') {
      // 独自の URL（claude.ai://… など）。スキームの名前はだれでも付けられるので、大きく見せない
      out.kind = 'app';
      out.label = 'アプリ';
    } else if (u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '[::1]') {
      out.kind = 'loopback';
      out.label = 'このパソコンの中のアプリ（' + u.host + '）';
    } else {
      out.kind = 'web';
      out.label = u.host;
    }
    var list = A.cfg.knownClients || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].redirectUris.indexOf(raw) >= 0) { out.known = list[i]; break; }
    }
    return out;
  }

  // サーバーが返した行き先から、code と state を除いた戻り先
  function withoutCode(redirectUrl) {
    try {
      var u = new URL(redirectUrl);
      u.searchParams.delete('code');
      u.searchParams.delete('state');
      return u.href;
    } catch (e) {
      return '';
    }
  }

  // opts.retry：読み込み直すボタンを出す。opts.connections：許可が残っているかもしれないので、連携の管理へ案内する
  function fail(text, opts) {
    A.setText('error-text', text);
    A.show('error-retry', !!(opts && opts.retry));
    A.show('error-connections', !!(opts && opts.connections));
    A.view('error');
  }

  // 返事を待つあいだは、チェックも含めて、何も押せないようにする（二重に送ると、画面の文と実際の許可が食い違う）
  function updateButtons() {
    $('approve').disabled = sending || !canApprove();
    $('deny').disabled = sending;
    $('unknown-ack').disabled = sending;
  }

  function canApprove() {
    if (!details || details.dest.kind === 'unreadable') return false;
    return !!details.dest.known || $('unknown-ack').checked;
  }

  // AI の戻り先へ移る。アプリと同じ力のあるログインを、このタブに残さない
  function leave(redirectUrl) {
    forget();
    A.view('leaving');
    A.signOutHere().then(function () { window.location.assign(redirectUrl); });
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
    if (sending) return;
    var sb = A.client();
    sending = true;
    updateButtons();
    A.show('approve-unanswered', false);
    A.show('deny-unanswered', false);

    function unanswered() {
      if (approve) approveUnanswered = true;
      A.show('approve-unanswered', approveUnanswered);
      A.show('deny-unanswered', !approveUnanswered);
      sending = false;
      updateButtons();
    }

    var call = approve
      ? sb.auth.oauth.approveAuthorization(authorizationId, { skipBrowserRedirect: true })
      : sb.auth.oauth.denyAuthorization(authorizationId, { skipBrowserRedirect: true });
    call.then(function (r) {
      if (A.noAnswer(r.error)) { unanswered(); return; }
      if (r.error || !r.data || !r.data.redirect_url) {
        forget();
        if (approve || approveUnanswered) {
          fail('送れませんでした。ログインか許可の期限が切れたか、もう使われています。押した「許可する」が届いていて、許可が残っているかもしれません。', { connections: true });
        } else {
          fail('送れませんでした。ログインか許可の期限が切れたか、もう使われています。AI の側から、もう一度つなぎ直してください。');
        }
        return;
      }
      if (!sameDestination(r.data.redirect_url, details.redirect_uri)) {
        forget();
        fail('サーバーが返した行き先が、画面に出した戻り先と違ったので、止めました。', { connections: approve || approveUnanswered });
        return;
      }
      leave(r.data.redirect_url);
    }).catch(unanswered);
  }

  function renderConsent() {
    var name = (details.client && details.client.name ? String(details.client.name) : '').trim();
    if (name.length > 60) name = name.slice(0, 60) + '…';
    var shown = name || '名前のない相手';
    var dest = details.dest;

    A.setText('client-name', shown);
    A.setText('client-name-2', shown);
    A.setText('dest-label', dest.label);
    A.setText('dest-uri', dest.uri);
    A.setText('consent-account', A.accountLabel(currentUser));

    A.show('dest-known', !!dest.known);
    A.show('dest-unknown', !dest.known);
    if (dest.known) A.setText('dest-known-label', dest.known.label);
    A.show('dest-web', dest.kind === 'web');
    A.show('dest-loopback', dest.kind === 'loopback');
    A.show('dest-app', dest.kind === 'app');
    A.show('dest-unreadable', dest.kind === 'unreadable');
    A.show('unknown-ack-row', dest.kind !== 'unreadable');

    $('unknown-ack').checked = false;
    updateButtons();
    A.view('consent');
  }

  // 前に許可した相手のとき、サーバーは、同意を飛ばして、code の付いた行き先を返す。
  // サーバーは「利用者とクライアント」だけで前の許可を探し、戻り先を見ない。クライアントは戻り先をいくつも登録できるので、
  // 前に見せたのと違う戻り先（攻撃者のもの）のことがある。知っている戻り先に完全に一致するときだけ進み、ほかは code を渡さずに止める。
  function resume(redirectUrl) {
    var dest = analyse(withoutCode(redirectUrl));
    if (dest.known) {
      leave(redirectUrl);
      return;
    }
    forget();
    A.setText('stopped-label', dest.label);
    A.setText('stopped-uri', dest.uri);
    A.view('stopped');
  }

  // 許可の中身を読む。読むと、この許可が今のアカウントに結びつき、ほかのアカウントでは使えなくなる。
  // 前に許可した相手なら、読んだだけで許可まで進む。だから、アカウントを確かめて「続ける」を押したあとに読む。
  function readDetails() {
    A.view('loading');
    A.client().auth.oauth.getAuthorizationDetails(authorizationId).then(function (r) {
      if (A.noAnswer(r.error)) throw r.error;
      if (r.error || !r.data) {
        forget();
        // 「許可する」の返事が落ちたあとに読み込み直したときも、ここに来る
        fail('この許可は、期限が切れたか、もう使われたか、ほかのアカウントで開かれています。前に「許可する」を押していたら、許可が残っているかもしれません。', { connections: true });
        return;
      }
      if (r.data.redirect_url) {
        resume(r.data.redirect_url);
        return;
      }
      details = r.data;
      details.dest = analyse(details.redirect_uri);
      renderConsent();
    }).catch(offline);
  }

  function offline() {
    fail('通信できませんでした。電波のよい所で、もう一度お試しください。', { retry: true });
  }

  function load() {
    A.currentUser().then(function (cur) {
      currentUser = cur.user;
      if (!currentUser) {
        A.showLogin();
        return;
      }
      // 匿名のアカウントには、許可のボタンを出さない。許可の中身も読まない
      if (currentUser.is_anonymous) {
        A.view('anonymous');
        return;
      }
      A.setText('account', A.accountLabel(currentUser));
      A.view('account');
    }).catch(offline);
  }

  function start() {
    if (!A.boot()) return;

    authorizationId = readAuthorizationId();
    if (!authorizationId) {
      A.view('no-request');
      return;
    }

    A.wireLogin(load);
    $('continue').addEventListener('click', readDetails);
    $('error-retry').addEventListener('click', function () { window.location.reload(); });
    $('unknown-ack').addEventListener('change', updateButtons);
    $('approve').addEventListener('click', function () { if (canApprove()) decide(true); });
    $('deny').addEventListener('click', function () { decide(false); });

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
