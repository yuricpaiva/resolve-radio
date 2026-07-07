// =========================================================
// Rotas de autenticação: login de LOJA e de ADMIN.
// =========================================================
const express = require('express');
const bcrypt = require('bcryptjs');
const prisma = require('../prisma');
const { gerarTokenLoja, gerarTokenAdmin } = require('../auth');

const router = express.Router();

// POST /api/auth/loja/login  { codigo, senha }
router.post('/loja/login', async (req, res) => {
  const { codigo, senha } = req.body || {};
  if (!codigo || !senha) {
    return res.status(400).json({ erro: 'Informe código e senha' });
  }

  try {
    const loja = await prisma.loja.findUnique({ where: { codigo: String(codigo).trim() } });
    if (!loja || !loja.ativa) {
      return res.status(401).json({ erro: 'Loja não encontrada ou inativa' });
    }

    const ok = await bcrypt.compare(String(senha), loja.senhaHash);
    if (!ok) return res.status(401).json({ erro: 'Credenciais inválidas' });

    const token = gerarTokenLoja(loja);
    return res.json({ token, loja: { id: loja.id, codigo: loja.codigo, nome: loja.nome } });
  } catch (e) {
    return res.status(500).json({ erro: 'Falha no login' });
  }
});

// POST /api/auth/admin/login  { email, senha }
router.post('/admin/login', async (req, res) => {
  const { email, senha } = req.body || {};
  if (!email || !senha) {
    return res.status(400).json({ erro: 'Informe e-mail e senha' });
  }

  try {
    const usuario = await prisma.usuarioAdmin.findUnique({
      where: { email: String(email).trim().toLowerCase() },
    });
    if (!usuario || !usuario.ativo) {
      return res.status(401).json({ erro: 'Usuário não encontrado ou inativo' });
    }

    const ok = await bcrypt.compare(String(senha), usuario.senhaHash);
    if (!ok) return res.status(401).json({ erro: 'Credenciais inválidas' });

    const token = gerarTokenAdmin(usuario);
    return res.json({
      token,
      usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email, papel: usuario.papel },
    });
  } catch (e) {
    return res.status(500).json({ erro: 'Falha no login' });
  }
});

module.exports = router;
