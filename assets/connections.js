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
        if (r.error) {
          sure.disabled = false;
          cancel.disabled = false;
          note('連携を切れませんでした。もう一度お試しください。（' + r.error.message + '）', 'warn');
          return;
        }
        // 切れたことを、一覧を読み直して確かめる
        load('「' + shown + '」との連携を切りました。この AI は、もう studymate を読めません。');
      }).catch(function () {
        sure.disabled = false;
        cancel.disabled = false;
        note('通信できませんでした。もう一度お試しください。', 'warn');
      });
    });
    return li;
  }

  function load(message) {
    A.currentUser().then(function (cur) {
      var user = cur.user;
      if (!user) { A.view('login'); return; }
      A.setText('account', A.accountLabel(user));
      if (user.is_anonymous) { A.view('anonymous'); return; }
      return A.client().auth.oauth.listGrants().then(function (r) {
        if (r.error) {
          A.setText('error-text', '一覧を読めませんでした。時間をおいて、読み込み直してください。（' + r.error.message + '）');
          A.view('error');
          return;
        }
        var grants = r.data || [];
        var list = $('grants');
        while (list.firstChild) list.removeChild(list.firstChild);
        for (var i = 0; i < grants.length; i++) list.appendChild(row(grants[i]));
        A.show('empty', grants.length === 0);
        if (message) note(message, 'ok'); else $('list-note').hidden = true;
        A.view('list');
      });
    }).catch(function () {
      A.setText('error-text', '通信できませんでした。電波のよい所で、このページを読み込み直してください。');
      A.view('error');
    });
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
