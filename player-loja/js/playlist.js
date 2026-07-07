/* =========================================================
   Resolve Rádio — Playlists (fonte LOCAL / fallback)
   ---------------------------------------------------------
   Em produção, a programação vem do servidor central
   (CONFIG.remoto.ativo = true → /api/programacao).

   As listas abaixo servem APENAS de fallback para testes
   locais sem servidor. Deixe-as vazias em produção.

   Formato de cada faixa:
     { titulo: 'Nome', artista: 'Artista', arquivo: 'musica-01.mp3' }
   O caminho final é CONFIG.pastaMusicas + arquivo.
   "arquivo" também aceita URL/caminho completo (http... ou /...).

   ---- Campo opcional "horarios" (grade de horários) ----
     horarios: [
       { inicio: '08:00', fim: '12:00', dias: [1,2,3,4,5] },
       { inicio: '14:00', fim: '18:00' }
     ]
   dias: 0=domingo, 1=segunda ... 6=sábado (omitir = todos os dias).
   ========================================================= */

/* ------------------------- MÚSICAS ------------------------- */
const MUSICAS = [];

/* ----------------------- PROPAGANDAS ----------------------- */
const PROPAGANDAS = [];
