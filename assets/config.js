// AI とつなぐ（STM-0030）のページの設定。
// ここに入れてよいのは、公開用の値だけ（Supabase の URL と、公開用のキー sb_publishable_…）。
// service_role の鍵・secret のキー（sb_secret_…）・クライアントの秘密の値は、絶対に入れない。
(function () {
  'use strict';

  var ENVS = {
    // 手元の Supabase（supabase start）。キーは Supabase CLI の決まった値で、どの手元でも同じ。
    local: {
      supabaseUrl: 'http://127.0.0.1:54321',
      publishableKey: 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH',
      // メールアドレスとパスワードのログイン・匿名のログインを出す（試験用。手元だけ）
      devLogin: true
    },
    // staging。値を入れるまで、ページは「準備中」を出す。
    staging: {
      supabaseUrl: '',
      publishableKey: '',
      devLogin: false
    },
    // 本番。値を入れるまで、ページは「準備中」を出す。
    production: {
      supabaseUrl: '',
      publishableKey: '',
      devLogin: false
    }
  };

  // studymate が知っている相手の戻り先。同意のページは、ここに完全に一致する戻り先だけを「知っている相手」と出す。
  // 足すのは、実物につないで戻り先を自分の目で確かめたものだけ（設計の受け入れ試験 D-1）。
  var KNOWN_CLIENTS = [
    {
      label: 'Claude（Anthropic）',
      redirectUris: ['https://claude.ai/api/mcp/auth_callback']
    }
  ];

  // どの環境かは、ページを開いている場所で決める。URL の引数で本番の向き先を変えることはできない。
  // 手元（127.0.0.1・localhost）で開いたときだけ、?env=staging で staging に向けられる。
  function pickEnv() {
    var host = window.location.hostname;
    if (host === 'tonny4196.github.io') return 'production';
    if (host === '127.0.0.1' || host === 'localhost') {
      var asked = null;
      try {
        asked = new URLSearchParams(window.location.search).get('env');
        if (asked === 'staging' || asked === 'local') {
          window.sessionStorage.setItem('studymate.env', asked);
        } else {
          asked = window.sessionStorage.getItem('studymate.env');
        }
      } catch (e) { asked = null; }
      return asked === 'staging' ? 'staging' : 'local';
    }
    return null;
  }

  var name = pickEnv();
  var env = name ? ENVS[name] : null;
  var ready = !!(env && env.supabaseUrl && env.publishableKey);

  window.STUDYMATE_CONFIG = {
    envName: name,
    ready: ready,
    supabaseUrl: ready ? env.supabaseUrl : '',
    publishableKey: ready ? env.publishableKey : '',
    devLogin: !!(ready && env.devLogin),
    mcpUrl: ready ? env.supabaseUrl + '/functions/v1/mcp' : '',
    knownClients: KNOWN_CLIENTS
  };
})();
