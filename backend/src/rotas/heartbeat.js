// =========================================================
// Rota de heartbeat: cada loja "bate ponto" periodicamente para
// o monitoramento saber quem está online e tocando.
// =========================================================
const express = require('express');
const prisma = require('../prisma');
const { exigirLoja } = require('../auth');

const router = express.Router();

// POST /api/heartbeat  (token de loja)
// body: { tocando: bool, faixaAtual: string, versaoPlayer: string, volume: number(0-100) }
router.post('/', exigirLoja, async (req, res) => {
  const { tocando, faixaAtual, versaoPlayer, volume } = req.body || {};
  const ip =
    (req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
    req.socket.remoteAddress ||
    null;

  let volumeNum = null;
  if (volume !== undefined && volume !== null && !Number.isNaN(Number(volume))) {
    volumeNum = Math.max(0, Math.min(100, Math.round(Number(volume))));
  }

  try {
    const dados = {
      ultimaConexao: new Date(),
      tocando: Boolean(tocando),
      faixaAtual: faixaAtual ? String(faixaAtual).slice(0, 255) : null,
      volume: volumeNum,
      versaoPlayer: versaoPlayer ? String(versaoPlayer).slice(0, 50) : null,
      ip,
    };

    const status = await prisma.statusLoja.upsert({
      where: { lojaId: req.loja.id },
      update: dados,
      create: { lojaId: req.loja.id, ...dados },
    });

    // Comandos remotos pendentes (definidos pelo painel admin).
    const comandos = {
      volume: status.cmdVolume,
      tocarPropaganda: Boolean(status.cmdTocarProp),
      propaganda: null, // { titulo, url } quando uma propaganda específica é pedida
    };

    // Se há uma propaganda específica, resolve o arquivo/URL na hora
    // (assim toca mesmo que a loja ainda não tenha sincronizado a lista).
    if (status.cmdPropId) {
      const prop = await prisma.propaganda.findUnique({ where: { id: status.cmdPropId } });
      if (prop) {
        const url = /^https?:\/\//i.test(prop.arquivo)
          ? prop.arquivo
          : '/audios/propagandas/' + prop.arquivo;
        comandos.propaganda = { titulo: prop.titulo, url };
      }
    }

    // Consome os comandos (aplicação única) se houver algum.
    if (status.cmdVolume !== null || status.cmdTocarProp || status.cmdPropId) {
      await prisma.statusLoja.update({
        where: { lojaId: req.loja.id },
        data: { cmdVolume: null, cmdTocarProp: false, cmdPropId: null },
      });
    }

    return res.json({ ok: true, comandos });
  } catch (e) {
    return res.status(500).json({ erro: 'Falha ao registrar heartbeat' });
  }
});

module.exports = router;
