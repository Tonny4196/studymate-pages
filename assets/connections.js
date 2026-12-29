// 連携の管理：許可している AI の一覧と、連携を切る。
(function () {
  'use strict';

  var A = window.StudymateAI;
  var $ = A.$;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function note(text, kind) {
    var n = $('list-note');
    n.textContent = text;
    n.className = 'notice ' + (kind || 'ok');
    n.hidden = false;
  }

  // 切ったあとの後片づけ。失敗しても・遅くても（待つのは3秒まで）、そのまま先へ進む
  function cleanUp() {
    var done = Promise.resolve().then(function () {
      return A.client().rpc('delete_revoked_ai_access');
    }).catch(function () { return null; });
    var limit = new Promise(function (resolve) { window.setTimeout(resolve, 3000); });
    return Promise.race([done, limit]);
  }

  function row(grant) {
    var client = grant.client || {};
    var name = (client.name ? String(client.name) : '').trim();
    if (name.length > 60) name = name.slice(0, 60) + '…';
    var shown = name || '名前のない相手';

    var li = el('li', 'card grant');
    li.appendChild(el('p', 'grant-name', shown));
    var when = A.formatDate(grant.granted_at);
    if (when) li.appendChild(el('p', 'small', '許可した日時：' + when));
    li.appendChild(el('p', 'small', '読めるもの：あなたの記録・教材・集計・週次 KPT・アカウントの情報'));
    if (client.id) li.appendChild(el('p', 'small muted', '相手の ID：' + client.id));

    var actions = el('div', 'actions');
    var cut = el('button', 'btn danger', '連携を切る');
    cut.type = 'button';
    var sure = el('button', 'btn danger', '切る（元に戻せません）');
    sure.type = 'button';
    sure.hidden = true;
    var cancel = el('button', 'btn', 'やめる');
    cancel.type = 'button';
    cancel.hidden = true;
    actions.appendChild(cut);
    actions.appendChild(cancel);
    actions.appendChild(sure);
    li.appendChild(actions);

    // 押しまちがいを防ぐため、2回に分けて聞く
    cut.addEventListener('click', function () { cut.hidden = true; sure.hidden = false; cancel.hidden = false; });
    cancel.addEventListener('click', function () { cut.hidden = false; sure.hidden = true; cancel.hidden = true; });
    sure.addEventListener('click', function () {
      sure.disabled = true;
      cancel.disabled = true;
      A.client().auth.oauth.revokeGrant({ clientId: client.id }).then(function (r) {
        if (A.noAnswer(r.error)) throw r.error;
        return cleanUp();
      }).then(function () {
        // 切れたかどうかは、サーバーの返事ではなく、一覧を読み直して確かめる
        load({ id: client.id, name: shown });
      }).catch(function () {
        sure.disabled = false;
        cancel.disabled = false;
        note('サーバーの返事を受け取れませんでした。連携が切れたかどうかは、まだ分かりません。電波のよい所で、もう一度押してください。', 'warn');
      });
    });
    return li;
  }

  // 一覧を読めなかったとき。連携を切った直後なら、切れたかどうかを確かめられていないことも伝える
  function unread(cut) {
    A.setText('error-text', (cut ? '「' + cut.name + '」との連携が切れたかどうかを、確かめられませんでした。' : '一覧を読めませんでした。') +
      '電波のよい所で、このページを読み込み直してください。');
    A.view('error');
  }

  // cut：いま切った相手（{ id, name }）。読み直した一覧に残っていないことを確かめて、結果を出す
  function load(cut) {
    A.currentUser().then(function (cur) {
      var user = cur.user;
      if (!user) { A.showLogin(); return; }
      A.setText('account', A.accountLabel(user));
      if (user.is_anonymous) { A.view('anonymous'); return; }
      return A.client().auth.oauth.listGrants().then(function (r) {
        if (r.error) { unread(cut); return; }
        var grants = r.data || [];
        var list = $('grants');
        while (list.firstChild) list.removeChild(list.firstChild);
        var remains = false;
        for (var i = 0; i < grants.length; i++) {
          list.appendChild(row(grants[i]));
          if (cut && grants[i].client && grants[i].client.id === cut.id) remains = true;
        }
        A.show('empty', grants.length === 0);
        $('list-note').hidden = true;
        if (cut && remains) note('「' + cut.name + '」との連携を切れませんでした。もう一度お試しください。', 'warn');
        else if (cut) note('「' + cut.name + '」との連携を切りました。この AI は、もう学習の記録を読めません。', 'ok');
        A.view('list');
      });
    }).catch(function () { unread(cut); });
  }

  function start() {
    if (!A.boot()) return;
    A.wireLogin(function () { load(); });
    var outs = document.querySelectorAll('[data-action="sign-out"]');
    for (var i = 0; i < outs.length; i++) {
      outs[i].addEventListener('click', function () {
        A.signOutHere().then(function () { window.location.reload(); });
      });
    }
    load();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
