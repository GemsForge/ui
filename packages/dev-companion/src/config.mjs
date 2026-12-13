// Pure validation for `gemsforge.dev.json` (GemsForge/ui#80). No `node:` imports: the hosted entry for
// Cloudflare Pages Functions uses this module too, and must never carry process or file-system code.

/** Thrown for any invalid dev config. The message is safe to print and names the offending field. */
export class DevConfigError extends Error {
  /** @param {string} message */
  constructor(message) {
    super(message);
    this.name = 'DevConfigError';
  }
}

const ID = /^[a-z0-9][a-z0-9-]{0,23}$/;
const ENV_NAME = /^[A-Z][A-Z0-9_]{0,63}$/;
const PREFIX = /^\/__[a-z0-9_-]{1,40}$/;
const GIT_REF = /^(?!.*\.\.)(?!\/)[A-Za-z0-9._/-]{1,60}$/;
const URL_PATH = /^\/(?!\/)[A-Za-z0-9._~\/-]{0,200}$/;
const ENVIRONMENT = /^[A-Za-z][A-Za-z0-9_-]{0,23}$/;

/** Default values every app gets unless its config says otherwise. */
export const DEFAULTS = Object.freeze({
  environment: 'DEV',
  controlPort: 58408,
  routePrefix: '/__gf_dev',
  gitRemote: 'origin',
  gitCompare: Object.freeze(['staging', 'master']),
  tokenField: 'token',
  localFile: '.gemsforge/dev-clients.local.json',
  hostedSecret: 'GF_DEV_TEST_CLIENTS_JSON',
  emailDomains: Object.freeze(['example.test', 'example.com']),
  hostedEnvVar: 'GF_DEV_ENV',
  hostedAllow: Object.freeze(['FIT', 'STAGING']),
  hostedFlagVar: 'GF_DEV_TOOLBAR_ENABLED',
  hostedHealthPath: '/health',
});

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

function onlyKeys(value, allowed, where) {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) throw new DevConfigError(`${where} has an unknown field "${key}".`);
  }
}

function string(value, where, pattern, fallback) {
  if (value === undefined && fallback !== undefined) return fallback;
  if (typeof value !== 'string' || (pattern && !pattern.test(value))) throw new DevConfigError(`${where} is missing or not valid.`);
  return value;
}

function port(value, where, fallback) {
  if (value === undefined && fallback !== undefined) return fallback;
  if (!Number.isInteger(value) || value < 1 || value > 65535) throw new DevConfigError(`${where} must be a port number from 1 to 65535.`);
  return value;
}

function stringList(value, where, pattern, fallback) {
  if (value === undefined) return [...fallback];
  if (!Array.isArray(value) || value.length > 10) throw new DevConfigError(`${where} must be a list of at most 10 values.`);
  return value.map((item, index) => string(item, `${where}[${index}]`, pattern));
}

/** A relative path inside the app's repository: no absolute paths, no `..`, no backslashes. */
function relativePath(value, where, fallback) {
  const path = string(value, where, /^[A-Za-z0-9._@][A-Za-z0-9._@\/-]{0,200}$/, fallback);
  if (path.split('/').some((part) => part === '..' || part === '')) throw new DevConfigError(`${where} must stay inside the repository.`);
  return path;
}

function service(raw, index) {
  const where = `services[${index}]`;
  if (!isObject(raw)) throw new DevConfigError(`${where} must be an object.`);
  onlyKeys(raw, ['id', 'label', 'command', 'cwd', 'env', 'port', 'health', 'origin'], where);
  if (!Array.isArray(raw.command) || raw.command.length === 0 || raw.command.length > 40
    || raw.command.some((part) => typeof part !== 'string' || part.length === 0 || part.length > 300 || /[\0\r\n]/.test(part))) {
    throw new DevConfigError(`${where}.command must be a list of program and arguments, for example ["npm", "run", "dev"].`);
  }
  const env = {};
  if (raw.env !== undefined) {
    if (!isObject(raw.env)) throw new DevConfigError(`${where}.env must be an object of NAME: value.`);
    for (const [name, value] of Object.entries(raw.env)) {
      if (!ENV_NAME.test(name) || typeof value !== 'string' || /[\0\r\n]/.test(value)) throw new DevConfigError(`${where}.env.${name} is not valid.`);
      if (name.startsWith('GF_DEV_')) throw new DevConfigError(`${where}.env.${name}: GF_DEV_ names are reserved for the companion.`);
      env[name] = value;
    }
  }
  if (raw.origin !== undefined && typeof raw.origin !== 'boolean') throw new DevConfigError(`${where}.origin must be true or false.`);
  if (raw.health !== undefined && raw.port === undefined) throw new DevConfigError(`${where}.health needs a port.`);
  return Object.freeze({
    id: string(raw.id, `${where}.id`, ID),
    label: string(raw.label, `${where}.label`, /^[^\0<>]{1,40}$/),
    command: Object.freeze([...raw.command]),
    cwd: raw.cwd === undefined ? '.' : relativePath(raw.cwd, `${where}.cwd`),
    env: Object.freeze(env),
    port: raw.port === undefined ? null : port(raw.port, `${where}.port`),
    health: raw.health === undefined ? null : string(raw.health, `${where}.health`, URL_PATH),
    origin: raw.origin === true,
  });
}

/**
 * Validates a parsed `gemsforge.dev.json` and returns a frozen, fully defaulted config.
 * Fails closed: unknown fields, unsafe paths and bad ports throw {@link DevConfigError}.
 * @param {unknown} raw The parsed JSON.
 * @returns {import('./config.d.ts').DevConfig}
 */
export function validateDevConfig(raw) {
  if (!isObject(raw)) throw new DevConfigError('gemsforge.dev.json must contain one JSON object.');
  onlyKeys(raw, ['$schema', 'app', 'environment', 'controlPort', 'routePrefix', 'services', 'git', 'testClients', 'hosted'], 'gemsforge.dev.json');
  if (!Array.isArray(raw.services) || raw.services.length < 1 || raw.services.length > 8) {
    throw new DevConfigError('services must list from 1 to 8 services.');
  }
  const services = raw.services.map(service);
  if (new Set(services.map((s) => s.id)).size !== services.length) throw new DevConfigError('services ids must be unique.');
  if (services.filter((s) => s.origin).length > 1) throw new DevConfigError('Only one service can be the page origin ("origin": true).');
  const ports = services.map((s) => s.port).filter((p) => p !== null);
  if (new Set(ports).size !== ports.length) throw new DevConfigError('services ports must be unique.');

  let git = null;
  if (raw.git !== false) {
    const g = raw.git === undefined ? {} : raw.git;
    if (!isObject(g)) throw new DevConfigError('git must be an object, or false to turn git status off.');
    onlyKeys(g, ['remote', 'compare'], 'git');
    git = Object.freeze({
      remote: string(g.remote, 'git.remote', /^[A-Za-z0-9._-]{1,40}$/, DEFAULTS.gitRemote),
      compare: Object.freeze(stringList(g.compare, 'git.compare', GIT_REF, DEFAULTS.gitCompare)),
    });
  }

  let testClients = null;
  if (raw.testClients !== undefined) {
    const t = raw.testClients;
    if (!isObject(t)) throw new DevConfigError('testClients must be an object.');
    onlyKeys(t, ['service', 'loginPath', 'tokenField', 'localFile', 'hostedSecret', 'count', 'emailDomains'], 'testClients');
    const loginService = t.service === undefined
      ? (services.find((s) => !s.origin && s.port !== null) ?? null)
      : services.find((s) => s.id === t.service) ?? null;
    if (!loginService || loginService.port === null) throw new DevConfigError('testClients.service must name a service with a port.');
    if (t.count !== undefined && (!Number.isInteger(t.count) || t.count < 1 || t.count > 10)) throw new DevConfigError('testClients.count must be from 1 to 10.');
    testClients = Object.freeze({
      service: loginService.id,
      loginPath: string(t.loginPath, 'testClients.loginPath', URL_PATH),
      tokenField: string(t.tokenField, 'testClients.tokenField', /^[A-Za-z_][A-Za-z0-9_]{0,40}$/, DEFAULTS.tokenField),
      localFile: relativePath(t.localFile, 'testClients.localFile', DEFAULTS.localFile),
      hostedSecret: string(t.hostedSecret, 'testClients.hostedSecret', ENV_NAME, DEFAULTS.hostedSecret),
      count: t.count ?? null,
      emailDomains: Object.freeze(stringList(t.emailDomains, 'testClients.emailDomains', /^[a-z0-9.-]{3,60}$/, DEFAULTS.emailDomains)),
    });
  }

  const h = raw.hosted === undefined ? {} : raw.hosted;
  if (!isObject(h)) throw new DevConfigError('hosted must be an object.');
  onlyKeys(h, ['envVar', 'allow', 'flagVar', 'healthPath'], 'hosted');
  const allow = stringList(h.allow, 'hosted.allow', ENVIRONMENT, DEFAULTS.hostedAllow);
  if (allow.some((name) => /^prod/i.test(name))) throw new DevConfigError('hosted.allow can never include a production environment.');

  return Object.freeze({
    app: string(raw.app, 'app', /^[^\0<>]{1,60}$/),
    environment: string(raw.environment, 'environment', ENVIRONMENT, DEFAULTS.environment),
    controlPort: port(raw.controlPort, 'controlPort', DEFAULTS.controlPort),
    routePrefix: string(raw.routePrefix, 'routePrefix', PREFIX, DEFAULTS.routePrefix),
    services: Object.freeze(services),
    git,
    testClients,
    hosted: Object.freeze({
      envVar: string(h.envVar, 'hosted.envVar', ENV_NAME, DEFAULTS.hostedEnvVar),
      allow: Object.freeze(allow),
      flagVar: string(h.flagVar, 'hosted.flagVar', ENV_NAME, DEFAULTS.hostedFlagVar),
      healthPath: string(h.healthPath, 'hosted.healthPath', URL_PATH, DEFAULTS.hostedHealthPath),
    }),
  });
}

/**
 * Validates synthetic test accounts. Only fictional accounts at reserved example domains pass, and
 * labels must say "test" or "synthetic" so nobody mistakes them for a real person.
 * @param {unknown} raw Parsed `{ "clients": [...] }` from the local file or the hosted secret.
 * @param {{ count: number | null, emailDomains: readonly string[] }} rules From `config.testClients`.
 * @returns {{ id: string, label: string, email: string, password: string }[]}
 */
export function validateTestClients(raw, rules) {
  if (!isObject(raw) || !Array.isArray(raw.clients)) throw new DevConfigError('Test clients must be { "clients": [...] }.');
  const { clients } = raw;
  if (clients.length < 1 || clients.length > 10 || (rules.count !== null && clients.length !== rules.count)) {
    throw new DevConfigError(rules.count === null ? 'List from 1 to 10 test clients.' : `List exactly ${rules.count} test clients.`);
  }
  const domains = rules.emailDomains.map((d) => d.toLowerCase());
  const parsed = clients.map((client, index) => {
    if (!isObject(client)) throw new DevConfigError(`Test client ${index + 1} must be an object.`);
    onlyKeys(client, ['id', 'label', 'email', 'password'], `Test client ${index + 1}`);
    const { id, label, email, password } = client;
    const domain = typeof email === 'string' ? email.toLowerCase().split('@')[1] : undefined;
    if (typeof id !== 'string' || !/^[a-z0-9-]{1,40}$/i.test(id)
      || typeof label !== 'string' || label.length > 60 || !/\b(test|synthetic)\b/i.test(label)
      || typeof email !== 'string' || email.split('@').length !== 2 || !domains.includes(domain)
      || typeof password !== 'string' || password.length < 8) {
      throw new DevConfigError(`Test client ${index + 1} is not valid: use a fictional "Test" or "Synthetic" label, an address at ${domains.join(' or ')}, and a password of 8 or more characters.`);
    }
    return { id, label, email, password };
  });
  if (new Set(parsed.map((c) => c.id)).size !== parsed.length) throw new DevConfigError('Test client ids must be unique.');
  return parsed;
}

/** The only fields of a test client that may reach a browser. */
export const publicClient = ({ id, label }) => ({ id, label });
