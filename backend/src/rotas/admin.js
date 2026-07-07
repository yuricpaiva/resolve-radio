// =========================================================
// Rotas do painel administrativo (todas exigem token de ADMIN).
// CRUD de músicas, propagandas, config, lojas, grupos + monitoramento.
// =========================================================
const express = require('express');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const prisma = require('../prisma');
const { exigirAdmin } = require('../auth');
const { criarUpload, BASE } = require('../upload');

const router = express.Router();

// Todas as rotas abaixo exigem admin.
router.use(exigirAdmin);

const uploadMusica = criarUpload('musicas');
const uploadPropaganda = criarUpload('propagandas');

// Remove o arquivo físico de um áudio (silencioso se não existir).
function removerArquivo(sub, arquivo) {
  if (!arquivo || /^https?:\/\//i.test(arquivo)) return;
  const caminho = path.join(BASE, sub, path.basename(arquivo));
  fs.unlink(caminho, () => {});
}

// Normaliza os horários vindos do corpo (JSON string ou array).
function parseHorarios(bruto, tipo) {
  let lista = bruto;
  if (typeof bruto === 'string') {
    try { lista = JSON.parse(bruto); } catch (e) { lista = []; }
  }
  if (!Array.isArray(lista)) return [];
  return lista
    .filter((h) => h && h.inicio && h.fim)
    .map((h) => ({
      tipo,
      inicio: String(h.inicio),
      fim: String(h.fim),
      dias: Array.isArray(h.dias) ? h.dias.map((d) => parseInt(d, 10)).filter((d) => d >= 0 && d <= 6) : [],
    }));
}

/* ===================== MÚSICAS ===================== */

router.get('/musicas', async (req, res) => {
  const itens = await prisma.musica.findMany({
    include: { horarios: true, grupo: true },
    orderBy: { criadaEm: 'desc' },
  });
  res.json(itens);
});

router.post('/musicas', uploadMusica.single('audio'), async (req, res) => {
  try {
    const { titulo, artista, grupoId, ativa } = req.body || {};
    if (!titulo) return res.status(400).json({ erro: 'Título é obrigatório' });

    // Aceita upload de arquivo OU um campo "arquivo" (URL externa).
    const arquivo = req.file ? req.file.filename : (req.body.arquivo || null);
    if (!arquivo) return res.status(400).json({ erro: 'Envie um arquivo de áudio ou uma URL' });

    const horarios = parseHorarios(req.body.horarios, 'MUSICA');

    const criada = await prisma.musica.create({
      data: {
        titulo,
        artista: artista || null,
        arquivo,
        ativa: ativa === undefined ? true : ativa === 'true' || ativa === true,
        grupoId: grupoId ? parseInt(grupoId, 10) : null,
        horarios: { create: horarios },
      },
      include: { horarios: true },
    });
    res.status(201).json(criada);
  } catch (e) {
    res.status(500).json({ erro: 'Falha ao criar música' });
  }
});

router.put('/musicas/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { titulo, artista, ativa, grupoId } = req.body || {};
    const dados = {};
    if (titulo !== undefined) dados.titulo = titulo;
    if (artista !== undefined) dados.artista = artista || null;
    if (ativa !== undefined) dados.ativa = ativa === true || ativa === 'true';
    if (grupoId !== undefined) dados.grupoId = grupoId ? parseInt(grupoId, 10) : null;

    // Substitui os horários, se enviados.
    if (req.body.horarios !== undefined) {
      const horarios = parseHorarios(req.body.horarios, 'MUSICA');
      await prisma.horario.deleteMany({ where: { musicaId: id } });
      dados.horarios = { create: horarios };
    }

    const atualizada = await prisma.musica.update({
      where: { id },
      data: dados,
      include: { horarios: true },
    });
    res.json(atualizada);
  } catch (e) {
    res.status(500).json({ erro: 'Falha ao atualizar música' });
  }
});

router.delete('/musicas/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const musica = await prisma.musica.findUnique({ where: { id } });
    if (musica) {
      await prisma.musica.delete({ where: { id } });
      removerArquivo('musicas', musica.arquivo);
    }
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ erro: 'Falha ao excluir música' });
  }
});

/* ===================== PROPAGANDAS ===================== */

router.get('/propagandas', async (req, res) => {
  const itens = await prisma.propaganda.findMany({
    include: { horarios: true, grupo: true },
    orderBy: { criadaEm: 'desc' },
  });
  res.json(itens);
});

router.post('/propagandas', uploadPropaganda.single('audio'), async (req, res) => {
  try {
    const { titulo, grupoId, ativa } = req.body || {};
    if (!titulo) return res.status(400).json({ erro: 'Título é obrigatório' });

    const arquivo = req.file ? req.file.filename : (req.body.arquivo || null);
    if (!arquivo) return res.status(400).json({ erro: 'Envie um arquivo de áudio ou uma URL' });

    const horarios = parseHorarios(req.body.horarios, 'PROPAGANDA');

    const criada = await prisma.propaganda.create({
      data: {
        titulo,
        arquivo,
        ativa: ativa === undefined ? true : ativa === 'true' || ativa === true,
        grupoId: grupoId ? parseInt(grupoId, 10) : null,
        horarios: { create: horarios },
      },
      include: { horarios: true },
    });
    res.status(201).json(criada);
  } catch (e) {
    res.status(500).json({ erro: 'Falha ao criar propaganda' });
  }
});

router.put('/propagandas/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { titulo, ativa, grupoId } = req.body || {};
    const dados = {};
    if (titulo !== undefined) dados.titulo = titulo;
    if (ativa !== undefined) dados.ativa = ativa === true || ativa === 'true';
    if (grupoId !== undefined) dados.grupoId = grupoId ? parseInt(grupoId, 10) : null;

    if (req.body.horarios !== undefined) {
      const horarios = parseHorarios(req.body.horarios, 'PROPAGANDA');
      await prisma.horario.deleteMany({ where: { propagandaId: id } });
      dados.horarios = { create: horarios };
    }

    const atualizada = await prisma.propaganda.update({
      where: { id },
      data: dados,
      include: { horarios: true },
    });
    res.json(atualizada);
  } catch (e) {
    res.status(500).json({ erro: 'Falha ao atualizar propaganda' });
  }
});

router.delete('/propagandas/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const prop = await prisma.propaganda.findUnique({ where: { id } });
    if (prop) {
      await prisma.propaganda.delete({ where: { id } });
      removerArquivo('propagandas', prop.arquivo);
    }
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ erro: 'Falha ao excluir propaganda' });
  }
});

/* ===================== CONFIGURAÇÃO GLOBAL ===================== */

router.get('/config', async (req, res) => {
  const config = await prisma.config.findUnique({ where: { id: 1 } });
  res.json(config || {});
});

router.put('/config', async (req, res) => {
  try {
    const {
      musicasPorPropaganda, minutosPorPropaganda, volumeInicial,
      embaralharMusicas, embaralharPropagandas, funcionamento,
    } = req.body || {};

    const dados = {};
    if (musicasPorPropaganda !== undefined) dados.musicasPorPropaganda = parseInt(musicasPorPropaganda, 10);
    if (minutosPorPropaganda !== undefined) dados.minutosPorPropaganda = parseInt(minutosPorPropaganda, 10);
    if (volumeInicial !== undefined) dados.volumeInicial = parseFloat(volumeInicial);
    if (embaralharMusicas !== undefined) dados.embaralharMusicas = Boolean(embaralharMusicas);
    if (embaralharPropagandas !== undefined) dados.embaralharPropagandas = Boolean(embaralharPropagandas);
    if (funcionamento !== undefined) dados.funcionamento = funcionamento;

    const config = await prisma.config.upsert({
      where: { id: 1 },
      update: dados,
      create: { id: 1, ...dados },
    });
    res.json(config);
  } catch (e) {
    res.status(500).json({ erro: 'Falha ao salvar configuração' });
  }
});

/* ===================== GRUPOS DE LOJAS ===================== */

router.get('/grupos', async (req, res) => {
  const grupos = await prisma.grupoLoja.findMany({
    include: { _count: { select: { lojas: true } } },
    orderBy: { nome: 'asc' },
  });
  res.json(grupos);
});

router.post('/grupos', async (req, res) => {
  const { nome } = req.body || {};
  if (!nome) return res.status(400).json({ erro: 'Nome é obrigatório' });
  const grupo = await prisma.grupoLoja.create({ data: { nome } });
  res.status(201).json(grupo);
});

router.delete('/grupos/:id', async (req, res) => {
  const id = parseInt(req.params.id, 10);
  await prisma.grupoLoja.delete({ where: { id } });
  res.json({ ok: true });
});

/* ===================== LOJAS ===================== */

router.get('/lojas', async (req, res) => {
  const lojas = await prisma.loja.findMany({
    include: { grupo: true, status: true },
    orderBy: { codigo: 'asc' },
  });
  // Nunca devolve o hash da senha.
  res.json(lojas.map(({ senhaHash, ...resto }) => resto));
});

router.post('/lojas', async (req, res) => {
  try {
    const { codigo, nome, senha, grupoId } = req.body || {};
    if (!codigo || !nome || !senha) {
      return res.status(400).json({ erro: 'Informe código, nome e senha' });
    }
    const senhaHash = await bcrypt.hash(String(senha), 10);
    const loja = await prisma.loja.create({
      data: {
        codigo: String(codigo).trim(),
        nome,
        senhaHash,
        grupoId: grupoId ? parseInt(grupoId, 10) : null,
      },
    });
    const { senhaHash: _omitir, ...resto } = loja;
    res.status(201).json(resto);
  } catch (e) {
    if (e.code === 'P2002') return res.status(409).json({ erro: 'Já existe uma loja com esse código' });
    res.status(500).json({ erro: 'Falha ao criar loja' });
  }
});

router.put('/lojas/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { nome, ativa, grupoId, senha } = req.body || {};
    const dados = {};
    if (nome !== undefined) dados.nome = nome;
    if (ativa !== undefined) dados.ativa = ativa === true || ativa === 'true';
    if (grupoId !== undefined) dados.grupoId = grupoId ? parseInt(grupoId, 10) : null;
    if (senha) dados.senhaHash = await bcrypt.hash(String(senha), 10);

    const loja = await prisma.loja.update({ where: { id }, data: dados });
    const { senhaHash, ...resto } = loja;
    res.json(resto);
  } catch (e) {
    res.status(500).json({ erro: 'Falha ao atualizar loja' });
  }
});

router.delete('/lojas/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    await prisma.loja.delete({ where: { id } });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ erro: 'Falha ao excluir loja' });
  }
});

/* ===================== MONITORAMENTO ===================== */

router.get('/monitoramento', async (req, res) => {
  const offlineApos = (parseInt(process.env.OFFLINE_APOS_MINUTOS, 10) || 3) * 60000;
  const agora = Date.now();

  const lojas = await prisma.loja.findMany({
    include: { grupo: true, status: true },
    orderBy: { codigo: 'asc' },
  });

  const resultado = lojas.map((loja) => {
    const st = loja.status;
    const ultima = st && st.ultimaConexao ? new Date(st.ultimaConexao).getTime() : null;
    const online = ultima ? agora - ultima <= offlineApos : false;

    let situacao = 'offline';
    if (online && st && st.tocando) situacao = 'tocando';
    else if (online) situacao = 'parado';

    return {
      id: loja.id,
      codigo: loja.codigo,
      nome: loja.nome,
      ativa: loja.ativa,
      grupo: loja.grupo ? loja.grupo.nome : null,
      situacao, // 'tocando' | 'parado' | 'offline'
      tocando: st ? st.tocando : false,
      faixaAtual: st ? st.faixaAtual : null,
      volume: st && st.volume !== null && st.volume !== undefined ? st.volume : null,
      ultimaConexao: st ? st.ultimaConexao : null,
      versaoPlayer: st ? st.versaoPlayer : null,
      ip: st ? st.ip : null,
      // Comandos remotos aguardando o próximo heartbeat da loja.
      cmdVolumePendente: st && st.cmdVolume !== null && st.cmdVolume !== undefined ? st.cmdVolume : null,
      cmdPropPendente: st ? Boolean(st.cmdTocarProp) : false,
    };
  });

  const resumo = {
    total: resultado.length,
    tocando: resultado.filter((l) => l.situacao === 'tocando').length,
    parado: resultado.filter((l) => l.situacao === 'parado').length,
    offline: resultado.filter((l) => l.situacao === 'offline').length,
  };

  res.json({ resumo, lojas: resultado });
});

/* ===================== COMANDOS REMOTOS ===================== */

// Garante que exista uma linha de status para receber o comando.
async function definirComando(lojaId, data) {
  return prisma.statusLoja.upsert({
    where: { lojaId },
    update: data,
    create: { lojaId, ...data },
  });
}

// Define o volume alvo da loja (aplicado no próximo heartbeat, ~10s).
router.post('/lojas/:id/volume', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { volume } = req.body || {};
    const v = Math.max(0, Math.min(100, Math.round(Number(volume))));
    if (Number.isNaN(v)) return res.status(400).json({ erro: 'Volume inválido' });
    await definirComando(id, { cmdVolume: v });
    res.json({ ok: true, cmdVolume: v });
  } catch (e) {
    res.status(500).json({ erro: 'Falha ao enviar comando de volume' });
  }
});

// Pede para a loja tocar 1 propaganda agora (no meio da música).
// body: { propagandaId? } — se informado, toca essa propaganda específica;
// caso contrário, a loja escolhe a próxima da fila.
router.post('/lojas/:id/propaganda', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { propagandaId } = req.body || {};
    let propId = null;
    if (propagandaId !== undefined && propagandaId !== null && propagandaId !== '') {
      propId = parseInt(propagandaId, 10);
      const prop = await prisma.propaganda.findUnique({ where: { id: propId } });
      if (!prop) return res.status(404).json({ erro: 'Propaganda não encontrada' });
    }
    await definirComando(id, { cmdTocarProp: true, cmdPropId: propId });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ erro: 'Falha ao enviar comando de propaganda' });
  }
});

module.exports = router;
