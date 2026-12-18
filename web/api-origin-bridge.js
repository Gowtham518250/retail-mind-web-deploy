/*
 * Temporary compatibility bridge for this prebuilt Flutter staging release.
 * It upgrades the compiled HTTP API origin to the AWS HTTPS staging gateway
 * before Flutter application code starts. Replace this bridge after rebuilding
 * Flutter with an explicit HTTPS API base URL.
 *
 * NOTE: The API Gateway target is staging-only and must not be used for
 * production customer traffic or Play Store APK releases.
 */
(() => {
  'use strict';

  const OLD_HTTP = 'http://retailmind-api-staging.ap-southeast-2.elasticbeanstalk.com';
  const OLD_WS = 'ws://retailmind-api-staging.ap-southeast-2.elasticbeanstalk.com';

  // AWS API Gateway terminates HTTPS and proxies HTTP API calls to staging.
  const API_HTTPS = 'https://ili9uj2kqf.execute-api.ap-southeast-2.amazonaws.com/staging';

  // Keep WebSocket upgrades on the existing TLS listener; API Gateway REST
  // proxy does not provide a WebSocket API.
  const API_WSS = 'wss://16.179.241.53';

  function rewriteUrl(value) {
    const raw = value instanceof URL ? value.href : String(value);
    if (raw.startsWith(OLD_HTTP)) return API_HTTPS + raw.slice(OLD_HTTP.length);
    if (raw.startsWith(OLD_WS)) return API_WSS + raw.slice(OLD_WS.length);
    return raw;
  }

  // Flutter's dart:html HTTP client uses XMLHttpRequest in web builds.
  const originalOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    return originalOpen.call(this, method, rewriteUrl(url), ...rest);
  };

  // Also cover fetch-based API clients or third-party packages.
  if (typeof window.fetch === 'function') {
    const originalFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      if (typeof Request !== 'undefined' && input instanceof Request) {
        const updated = rewriteUrl(input.url);
        return originalFetch(updated === input.url ? input : new Request(updated, input), init);
      }
      return originalFetch(rewriteUrl(input), init);
    };
  }

  // Preserve live updates if the frontend uses WebSockets.
  if (typeof window.WebSocket === 'function') {
    const OriginalWebSocket = window.WebSocket;
    const WrappedWebSocket = function (url, protocols) {
      return protocols === undefined
        ? new OriginalWebSocket(rewriteUrl(url))
        : new OriginalWebSocket(rewriteUrl(url), protocols);
    };
    WrappedWebSocket.prototype = OriginalWebSocket.prototype;
    Object.setPrototypeOf(WrappedWebSocket, OriginalWebSocket);
    window.WebSocket = WrappedWebSocket;
  }
})();
