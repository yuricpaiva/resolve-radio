// =========================================================
// Autenticação — geração e verificação de tokens JWT.
// Dois escopos independentes: LOJA e ADMIN (segredos distintos).
// =========================================================
const jwt = require('jsonwebtoken');

const SEGREDO_LOJA = process.env.JWT_SECRET || 'dev-loja';
const SEGREDO_ADMIN = process.env.JWT_SECRET_ADMIN || 'dev-admin';

const EXPIRACAO_LOJA = '30d';   // loja fica logada por bastante tempo (quiosque)
const EXPIRACAO_ADMIN = '12h';  // sessão administrativa mais curta

function gerarTokenLoja(loja) {
  return jwt.sign(
    { escopo: 'loja', id: loja.id, codigo: loja.codigo },
    SEGREDO_LOJA,
    { expiresIn: EXPIRACAO_LOJA }
  );
}

function gerarTokenAdmin(usuario) {
  return jwt.sign(
    { escopo: 'admin', id: usuario.id, papel: usuario.papel },
    SEGREDO_ADMIN,
    { expiresIn: EXPIRACAO_ADMIN }
  );
}

// Extrai o token do header Authorization: Bearer <token>.
function extrairToken(req) {
  const cabecalho = req.headers.authorization || '';
  const partes = cabecalho.split(' ');
  return partes.length === 2 && partes[0] === 'Bearer' ? partes[1] : null;
}

// Middleware: exige token válido de LOJA.
function exigirLoja(req, res, next) {
  const token = extrairToken(req);
  if (!token) return res.status(401).json({ erro: 'Token ausente' });
  try {
    const dados = jwt.verify(token, SEGREDO_LOJA);
    if (dados.escopo !== 'loja') throw new Error('escopo inválido');
    req.loja = dados;
    next();
  } catch (e) {
    return res.status(401).json({ erro: 'Token inválido ou expirado' });
  }
}

// Middleware: exige token válido de ADMIN.
function exigirAdmin(req, res, next) {
  const token = extrairToken(req);
  if (!token) return res.status(401).json({ erro: 'Token ausente' });
  try {
    const dados = jwt.verify(token, SEGREDO_ADMIN);
    if (dados.escopo !== 'admin') throw new Error('escopo inválido');
    req.admin = dados;
    next();
  } catch (e) {
    return res.status(401).json({ erro: 'Token inválido ou expirado' });
  }
}

module.exports = {
  gerarTokenLoja,
  gerarTokenAdmin,
  exigirLoja,
  exigirAdmin,
};
