// =========================================================
// Configuração de upload de áudios (multer).
// Grava em /app/audios/{musicas|propagandas}, que é o volume
// compartilhado e servido pelo Nginx em /audios.
// =========================================================
const path = require('path');
const fs = require('fs');
const multer = require('multer');

const BASE = process.env.PASTA_AUDIOS || path.join(__dirname, '..', 'audios');

function garantirPasta(sub) {
  const destino = path.join(BASE, sub);
  fs.mkdirSync(destino, { recursive: true });
  return destino;
}

function criarUpload(sub) {
  const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, garantirPasta(sub)),
    filename: (req, file, cb) => {
      // Nome seguro e único: timestamp + original saneado.
      const ext = path.extname(file.originalname).toLowerCase();
      const base = path
        .basename(file.originalname, ext)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9-_]/g, '-')
        .slice(0, 60);
      cb(null, `${Date.now()}-${base}${ext}`);
    },
  });

  return multer({
    storage,
    limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB por arquivo
    fileFilter: (req, file, cb) => {
      // Aceita também 'video/mpeg' e octet-stream: arquivos .mpeg do
      // acervo são, na prática, MP3 (o navegador rotula .mpeg como vídeo).
      const permitidos = [
        'audio/mpeg', 'audio/mp3', 'audio/ogg', 'audio/wav', 'audio/x-wav',
        'video/mpeg', 'application/octet-stream',
      ];
      if (permitidos.includes(file.mimetype)) return cb(null, true);
      cb(new Error('Formato de áudio não suportado'));
    },
  });
}

module.exports = { criarUpload, BASE };
