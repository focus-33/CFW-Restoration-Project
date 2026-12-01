'use strict';
// Shared download helper (embedded into the Main-process bootstrap and the Renderer helper by
// scripts/patch-app-asar.mjs). Supports direct downloads and HTTP proxies (absolute-URI for http,
// CONNECT tunnel for https), redirects, timeouts and a size limit.
const http = require('http');
const https = require('https');
const net = require('net');
const tls = require('tls');
const { URL } = require('url');

// Parses Electron's resolveProxy() output, e.g. "PROXY 127.0.0.1:7890; DIRECT".
function parseProxyList(text) {
  const result = [];
  for (const part of String(text || '').split(';')) {
    const m = /^\s*(PROXY|HTTPS)\s+([^:\s]+):(\d+)\s*$/i.exec(part);
    if (m) result.push({ host: m[2], port: Number(m[3]) });
  }
  return result;
}

// Parses "http://host:port" style proxy URLs (environment variables).
function parseProxyUrl(value) {
  if (!value) return null;
  try {
    const u = new URL(/^[a-z]+:\/\//i.test(value) ? value : 'http://' + value);
    if (!/^https?:$/.test(u.protocol) || !u.hostname || !u.port) return null;
    return { host: u.hostname, port: Number(u.port) };
  } catch (e) {
    return null;
  }
}

function probe(host, port, timeoutMs) {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port: Number(port) });
    const finish = (ok) => { socket.destroy(); resolve(ok); };
    socket.setTimeout(timeoutMs || 800, () => finish(false));
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
  });
}

function fetchBuffer(urlStr, options) {
  const opts = Object.assign({ proxy: null, timeoutMs: 30000, maxBytes: 64 * 1024 * 1024, redirects: 5, headers: {} }, options);
  return new Promise((resolve, reject) => {
    const target = new URL(urlStr);
    const isHttps = target.protocol === 'https:';
    const headers = Object.assign({ 'User-Agent': 'clash-for-windows', Accept: '*/*' }, opts.headers);
    let settled = false;
    const finish = (fn, value) => { if (!settled) { settled = true; fn(value); } };
    const fail = (error) => finish(reject, error);

    function onResponse(res) {
      const status = res.statusCode || 0;
      if (status >= 300 && status < 400 && res.headers.location) {
        res.resume();
        if (opts.redirects <= 0) return fail(new Error('too many redirects'));
        const next = new URL(res.headers.location, urlStr).toString();
        return finish(resolve, fetchBuffer(next, Object.assign({}, opts, { redirects: opts.redirects - 1 })));
      }
      if (status !== 200) {
        res.resume();
        return fail(new Error('HTTP ' + status));
      }
      const chunks = [];
      let size = 0;
      res.on('data', (chunk) => {
        size += chunk.length;
        if (size > opts.maxBytes) { res.destroy(new Error('response too large')); return; }
        chunks.push(chunk);
      });
      res.on('end', () => finish(resolve, Buffer.concat(chunks)));
      res.on('error', fail);
      res.on('aborted', () => fail(new Error('connection aborted')));
    }

    function arm(req) {
      req.setTimeout(opts.timeoutMs, () => req.destroy(new Error('timeout')));
      req.on('error', fail);
      return req;
    }

    if (!opts.proxy) {
      arm((isHttps ? https : http).get(urlStr, { headers }, onResponse));
    } else if (!isHttps) {
      arm(http.request({ host: opts.proxy.host, port: opts.proxy.port, method: 'GET', path: urlStr, headers: Object.assign({ Host: target.host }, headers) }, onResponse)).end();
    } else {
      const hostPort = target.hostname + ':' + (target.port || 443);
      const connectReq = arm(http.request({ host: opts.proxy.host, port: opts.proxy.port, method: 'CONNECT', path: hostPort, headers: { Host: hostPort } }));
      connectReq.on('connect', (res, socket) => {
        if (res.statusCode !== 200) {
          socket.destroy();
          return fail(new Error('proxy CONNECT failed: HTTP ' + res.statusCode));
        }
        const secure = tls.connect({ socket, servername: target.hostname });
        arm(https.get({ host: target.hostname, port: target.port || 443, path: target.pathname + target.search, headers, agent: false, createConnection: () => secure }, onResponse));
      });
      connectReq.end();
    }
  });
}

module.exports = { fetchBuffer, probe, parseProxyList, parseProxyUrl };
