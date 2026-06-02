const crypto = require("crypto");
const { getStore } = require("@netlify/blobs");

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "Agolanofla@gmail.com";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "William2009@";
const SESSION_SECRET = process.env.SESSION_SECRET || "proxy-oficial-session-secret-change-in-netlify";
const DB_STORE_NAME = "proxy-oficial-db";
const DB_KEY = "store";

function json(statusCode, body, extraHeaders = {}) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders
    },
    body: JSON.stringify(body)
  };
}

function text(statusCode, body, extraHeaders = {}) {
  return {
    statusCode,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders
    },
    body
  };
}

function id() {
  return crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(16).toString("hex");
}

function safe(value, fallback = "") {
  return String(value ?? fallback).slice(0, 5000);
}

function hashPassword(password, salt) {
  return crypto.pbkdf2Sync(String(password), salt, 120000, 64, "sha512").toString("hex");
}

function createPasswordRecord(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  return { salt, hash: hashPassword(password, salt) };
}

function verifyPassword(password, record) {
  if (!record || !record.salt || !record.hash) return false;
  const expected = Buffer.from(record.hash, "hex");
  const actual = Buffer.from(hashPassword(password, record.salt), "hex");
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

function base64url(input) {
  return Buffer.from(input).toString("base64url");
}

function sign(payload) {
  return crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
}

function createToken(email) {
  const payload = base64url(JSON.stringify({ email, exp: Date.now() + 1000 * 60 * 60 * 24 }));
  return `${payload}.${sign(payload)}`;
}

function readToken(token) {
  if (!token || !token.includes(".")) return null;
  const [payload, signature] = token.split(".");
  const expected = sign(payload);
  if (signature.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!data.exp || Date.now() > data.exp) return null;
    return data;
  } catch (_) {
    return null;
  }
}

function parseCookies(header = "") {
  const out = {};
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (!key) continue;
    out[key] = decodeURIComponent(rest.join("="));
  }
  return out;
}

function getPath(event) {
  const raw = event.path || "/";
  let path = raw.replace(/^\/\.netlify\/functions\/api/, "");
  path = path.replace(/^\/api/, "");
  if (!path || path === "/") return "/";
  return path;
}

function getJsonBody(event) {
  if (!event.body) return {};
  const raw = event.isBase64Encoded ? Buffer.from(event.body, "base64").toString("utf8") : event.body;
  return JSON.parse(raw || "{}");
}

function defaultDb() {
  const now = new Date().toISOString();
  return {
    version: Date.now(),
    admin: {
      email: ADMIN_EMAIL,
      password: createPasswordRecord(ADMIN_PASSWORD)
    },
    site: {
      storeName: "PROXY",
      subtitle: "OFICIAL iOS",
      badge: "Loja online ativa — iOS & Android",
      heroDescription: "Compra planos proxy para iOS e Android com entrega rápida pelo WhatsApp. Escolhe o plano, envia o comprovativo e recebe as instruções de ativação.",
      whatsapp: "244900000000",
      instagram: "@proxyoficial",
      payments: "Transferência / Multicaixa Express",
      contactText: "Atendimento por WhatsApp. Escolhe um plano e fala connosco para confirmar disponibilidade e pagamento.",
      notice: "Aviso: vende apenas serviços autorizados e respeita as regras das plataformas utilizadas.",
      footer: "© Proxy Oficial. Todos os direitos reservados.",
      logoUrl: "/assets/logo.jpeg"
    },
    products: [
      {
        id: id(),
        name: "Proxy iOS Diário",
        platform: "iOS",
        price: 2500,
        duration: "1 dia",
        status: "active",
        featured: false,
        description: "Plano rápido para testar no iPhone/iPad com suporte de ativação.",
        features: ["Entrega pelo WhatsApp", "Suporte de instalação", "Validade de 24 horas"],
        videoUrl: "",
        updatedAt: now
      },
      {
        id: id(),
        name: "Proxy iOS Semanal",
        platform: "iOS",
        price: 10000,
        duration: "7 dias",
        status: "active",
        featured: true,
        description: "O plano mais escolhido para iOS, com melhor equilíbrio entre preço e duração.",
        features: ["Ativação orientada", "Suporte durante a validade", "Preço especial semanal"],
        videoUrl: "",
        updatedAt: now
      },
      {
        id: id(),
        name: "Proxy Android Semanal",
        platform: "Android",
        price: 8000,
        duration: "7 dias",
        status: "active",
        featured: false,
        description: "Plano para dispositivos Android com entrega rápida após confirmação.",
        features: ["Configuração simples", "Suporte por mensagem", "Validade de 7 dias"],
        videoUrl: "",
        updatedAt: now
      },
      {
        id: id(),
        name: "Proxy Android Mensal",
        platform: "Android",
        price: 25000,
        duration: "30 dias",
        status: "active",
        featured: true,
        description: "Plano mensal para Android indicado para clientes que querem mais tempo.",
        features: ["30 dias de acesso", "Assistência técnica", "Melhor custo mensal"],
        videoUrl: "",
        updatedAt: now
      },
      {
        id: id(),
        name: "Combo iOS + Android",
        platform: "iOS & Android",
        price: 35000,
        duration: "30 dias",
        status: "active",
        featured: false,
        description: "Pacote completo para quem precisa de suporte em duas plataformas.",
        features: ["Serve iOS e Android", "Prioridade no atendimento", "Plano completo mensal"],
        videoUrl: "",
        updatedAt: now
      }
    ]
  };
}

async function blobStore() {
  return getStore(DB_STORE_NAME);
}

async function readDb() {
  const store = await blobStore();
  const db = await store.get(DB_KEY, { type: "json" });
  if (db && db.site && Array.isArray(db.products)) return db;
  const fresh = defaultDb();
  await store.setJSON(DB_KEY, fresh);
  return fresh;
}

async function writeDb(db) {
  db.version = Date.now();
  const store = await blobStore();
  await store.setJSON(DB_KEY, db);
  return db;
}

function publicDb(db) {
  return {
    version: db.version,
    site: db.site,
    products: db.products.filter(p => p.status !== "hidden")
  };
}

function normalizeSite(input, current = {}) {
  return {
    storeName: safe(input.storeName ?? current.storeName, "PROXY").trim() || "PROXY",
    subtitle: safe(input.subtitle ?? current.subtitle, "OFICIAL iOS").trim() || "OFICIAL iOS",
    badge: safe(input.badge ?? current.badge, "Loja online ativa — iOS & Android").trim(),
    heroDescription: safe(input.heroDescription ?? current.heroDescription, "").trim(),
    whatsapp: safe(input.whatsapp ?? current.whatsapp, "").replace(/\D/g, "").slice(0, 20),
    instagram: safe(input.instagram ?? current.instagram, "").trim(),
    payments: safe(input.payments ?? current.payments, "").trim(),
    contactText: safe(input.contactText ?? current.contactText, "").trim(),
    notice: safe(input.notice ?? current.notice, "").trim(),
    footer: safe(input.footer ?? current.footer, "").trim(),
    logoUrl: safe(input.logoUrl ?? current.logoUrl, "/assets/logo.jpeg").trim() || "/assets/logo.jpeg"
  };
}

function normalizeProduct(input, existing = {}) {
  return {
    id: existing.id || input.id || id(),
    name: safe(input.name, "Produto sem nome").trim() || "Produto sem nome",
    platform: ["iOS", "Android", "iOS & Android"].includes(input.platform) ? input.platform : "iOS",
    price: Math.max(0, Math.round(Number(input.price || 0))),
    duration: safe(input.duration, "Sem duração").trim() || "Sem duração",
    status: ["active", "soldout", "hidden"].includes(input.status) ? input.status : "active",
    featured: Boolean(input.featured),
    description: safe(input.description, "").trim(),
    features: Array.isArray(input.features)
      ? input.features.map(x => safe(x).trim()).filter(Boolean).slice(0, 20)
      : safe(input.features, "").split("\n").map(x => x.trim()).filter(Boolean).slice(0, 20),
    videoUrl: safe(input.videoUrl, "").trim(),
    updatedAt: new Date().toISOString()
  };
}

function requireAdmin(event) {
  const cookies = parseCookies(event.headers.cookie || event.headers.Cookie || "");
  const session = readToken(cookies.po_session);
  return session;
}

exports.handler = async (event) => {
  try {
    const method = event.httpMethod;
    const path = getPath(event);

    if (method === "GET" && path === "/store") {
      const db = await readDb();
      return json(200, publicDb(db));
    }

    if (method === "GET" && path === "/me") {
      const session = requireAdmin(event);
      return json(200, { logged: Boolean(session), email: session ? session.email : null });
    }

    if (method === "POST" && path === "/login") {
      const body = getJsonBody(event);
      const db = await readDb();
      const emailOk = safe(body.email).trim().toLowerCase() === safe(db.admin.email).trim().toLowerCase();
      const passwordOk = verifyPassword(safe(body.password), db.admin.password);
      if (!emailOk || !passwordOk) return json(401, { error: "Login incorreto" });
      const token = createToken(db.admin.email);
      return json(200, { ok: true, email: db.admin.email }, {
        "Set-Cookie": `po_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=86400`
      });
    }

    if (method === "POST" && path === "/logout") {
      return json(200, { ok: true }, {
        "Set-Cookie": "po_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0"
      });
    }

    if (!requireAdmin(event)) {
      if (path.startsWith("/admin")) return json(401, { error: "Não autorizado" });
    }

    if (method === "GET" && path === "/admin/all") {
      const db = await readDb();
      return json(200, db);
    }

    if (method === "PUT" && path === "/admin/site") {
      const body = getJsonBody(event);
      const db = await readDb();
      db.site = normalizeSite(body.site || body, db.site);
      if (body.adminEmail) db.admin.email = safe(body.adminEmail).trim() || db.admin.email;
      if (body.adminPassword) db.admin.password = createPasswordRecord(safe(body.adminPassword));
      await writeDb(db);
      return json(200, { ok: true, site: db.site, adminEmail: db.admin.email, version: db.version });
    }

    if (method === "POST" && path === "/admin/products") {
      const body = getJsonBody(event);
      const db = await readDb();
      const product = normalizeProduct(body);
      db.products.unshift(product);
      await writeDb(db);
      return json(201, { ok: true, product, version: db.version });
    }

    const productMatch = path.match(/^\/admin\/products\/([^/]+)$/);
    if (productMatch && method === "PUT") {
      const productId = decodeURIComponent(productMatch[1]);
      const body = getJsonBody(event);
      const db = await readDb();
      const index = db.products.findIndex(p => p.id === productId);
      if (index < 0) return json(404, { error: "Produto não encontrado" });
      db.products[index] = normalizeProduct(body, db.products[index]);
      await writeDb(db);
      return json(200, { ok: true, product: db.products[index], version: db.version });
    }

    if (productMatch && method === "DELETE") {
      const productId = decodeURIComponent(productMatch[1]);
      const db = await readDb();
      const before = db.products.length;
      db.products = db.products.filter(p => p.id !== productId);
      if (db.products.length === before) return json(404, { error: "Produto não encontrado" });
      await writeDb(db);
      return json(200, { ok: true, version: db.version });
    }

    return json(404, { error: "Rota não encontrada", path });
  } catch (error) {
    console.error(error);
    return text(500, "Erro interno: " + error.message);
  }
};
