// 「AI とつなぐ」の説明のページ：MCP サーバーの URL と、Claude に足すリンクを入れる。
(function () {
  'use strict';
  var cfg = window.STUDYMATE_CONFIG || { ready: false };
  if (!cfg.ready) {
    document.getElementById('unready').hidden = false;
    return;
  }
  document.getElementById('mcp-url').textContent = cfg.mcpUrl;
  var link = document.getElementById('claude-link');
  link.href = 'https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=' +
    encodeURIComponent('studymate') + '&connectorUrl=' + encodeURIComponent(cfg.mcpUrl);
  link.hidden = false;
})();
