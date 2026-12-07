// Leitor mínimo de robots.txt (RFC 9309): grupos por User-agent, Allow/Disallow
// com * e $, vence a regra mais longa (empate: Allow), Crawl-delay.

export function parseRobots(text) {
  const groups = []; // { agents: [..], rules: [{ allow, pattern }], crawlDelay }
  let current = null;
  let lastWasAgent = false;

  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const i = line.indexOf(":");
    if (i < 0) continue;
    const key = line.slice(0, i).trim().toLowerCase();
    const value = line.slice(i + 1).trim();

    if (key === "user-agent") {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [], crawlDelay: null };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!current) continue;
    if (key === "allow" || key === "disallow") {
      if (value) current.rules.push({ allow: key === "allow", pattern: value });
    } else if (key === "crawl-delay") {
      const n = Number(value);
      if (Number.isFinite(n) && n >= 0) current.crawlDelay = n;
    }
  }
  return { groups };
}

const toRegex = (pattern) => {
  const anchored = pattern.endsWith("$");
  const body = (anchored ? pattern.slice(0, -1) : pattern)
    .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, ".*");
  return new RegExp("^" + body + (anchored ? "$" : ""));
};

/** Regras que valem para o robô: grupo de nome mais específico que combina, senão "*". */
function groupFor(robots, agentToken) {
  const token = agentToken.toLowerCase();
  let best = null;
  let bestLen = -1;
  for (const g of robots.groups) {
    for (const a of g.agents) {
      if (a !== "*" && token.includes(a) && a.length > bestLen) {
        best = [g];
        bestLen = a.length;
      } else if (a !== "*" && token.includes(a) && a.length === bestLen) {
        best.push(g);
      }
    }
  }
  if (best) return best;
  return robots.groups.filter((g) => g.agents.includes("*"));
}

/** `pathAndQuery` = caminho + ?consulta, como em "/mangas?p=2". */
export function isAllowed(robots, agentToken, pathAndQuery) {
  let verdict = { allow: true, length: -1 };
  for (const g of groupFor(robots, agentToken)) {
    for (const rule of g.rules) {
      if (!toRegex(rule.pattern).test(pathAndQuery)) continue;
      const length = rule.pattern.length;
      if (length > verdict.length || (length === verdict.length && rule.allow)) {
        verdict = { allow: rule.allow, length };
      }
    }
  }
  return verdict.allow;
}

export function crawlDelay(robots, agentToken) {
  const delays = groupFor(robots, agentToken).map((g) => g.crawlDelay).filter((d) => d != null);
  return delays.length ? Math.max(...delays) : null;
}
