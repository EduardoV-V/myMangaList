// Cliente HTTP educado: respeita robots.txt (inclusive em redirecionamentos),
// espera entre pedidos (o maior entre o nosso mínimo e o Crawl-delay do site),
// se identifica e recua quando o site pede (429/503).

import { crawlDelay, isAllowed, parseRobots } from "./robots.mjs";

export const AGENT_TOKEN = "MyMangaListBot";
export const USER_AGENT = `${AGENT_TOKEN}/1.0 (+https://eduardov-v.github.io/myMangaList/)`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class PoliteClient {
  constructor({ minDelayMs = 5000, timeoutMs = 30000 } = {}) {
    this.minDelayMs = minDelayMs;
    this.timeoutMs = timeoutMs;
    this.hosts = new Map(); // host -> { robots, allowAll, denyAll, last }
  }

  async #host(url) {
    const { origin, host } = new URL(url);
    if (this.hosts.has(host)) return this.hosts.get(host);
    const state = { robots: null, allowAll: false, denyAll: false, denyReason: "", last: 0 };
    this.hosts.set(host, state);
    let failure = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await this.#robotsResponse(`${origin}/robots.txt`, state);
        failure = null;
        if (res.status === 404 || res.status === 410) state.allowAll = true;
        else if (res.ok) state.robots = parseRobots(await res.text());
        else {
          // Erro do servidor etc.: por prudência, não coleta.
          state.denyAll = true;
          state.denyReason = `robots.txt respondeu HTTP ${res.status}`;
        }
        break;
      } catch (error) {
        failure = error; // falha de rede pontual (ex.: "fetch failed"): tenta de novo
        await sleep(5000);
      }
    }
    if (failure) {
      state.denyAll = true;
      state.denyReason = `não foi possível ler o robots.txt (${failure.message})`;
    }
    return state;
  }

  // O robots.txt pode estar em outro endereço (ex.: site.com -> www.site.com): segue até 5 redirecionamentos.
  async #robotsResponse(url, state) {
    for (let i = 0; i <= 5; i++) {
      const res = await this.#raw(url, state);
      const next = res.headers.get("location");
      if (res.status >= 300 && res.status < 400 && next) {
        url = new URL(next, url).href;
        continue;
      }
      return res;
    }
    throw new Error("redirecionamentos demais");
  }

  async #raw(url, state) {
    const wait = state.last + this.#delay(state) - Date.now();
    if (wait > 0) await sleep(wait);
    state.last = Date.now();
    return fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(this.timeoutMs),
      headers: { "user-agent": USER_AGENT, accept: "text/html,application/xml,application/json;q=0.9,*/*;q=0.5" },
    });
  }

  #delay(state) {
    const site = state.robots ? crawlDelay(state.robots, AGENT_TOKEN) : null;
    return Math.max(this.minDelayMs, (site ?? 0) * 1000);
  }

  async allowed(url) {
    const state = await this.#host(url);
    if (state.denyAll) return false;
    if (state.allowAll) return true;
    const u = new URL(url);
    return isAllowed(state.robots, AGENT_TOKEN, u.pathname + u.search);
  }

  /** Busca uma página; lança erro se o robots.txt proíbe ou se o site recusar. */
  async get(url, redirects = 5) {
    const state = await this.#host(url);
    if (state.denyAll) throw new Error(`Coleta suspensa em ${new URL(url).host}: ${state.denyReason}`);
    if (!(await this.allowed(url))) throw new Error(`Bloqueado pelo robots.txt: ${url}`);
    let res = await this.#raw(url, state);
    if (res.status === 429 || res.status === 503) {
      const retry = Math.min(Number(res.headers.get("retry-after")) || 30, 120);
      await sleep(retry * 1000);
      res = await this.#raw(url, state);
    }
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      if (redirects <= 0) throw new Error(`Redirecionamentos demais: ${url}`);
      return this.get(new URL(res.headers.get("location"), url).href, redirects - 1);
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${url}`);
    return { url, status: res.status, text: await res.text() };
  }
}
