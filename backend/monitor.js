// Mostra o status de monitoramento de cada loja (mesma lógica do Dashboard).
const prisma = require('/app/src/prisma');

(async () => {
  const offlineApos = (parseInt(process.env.OFFLINE_APOS_MINUTOS, 10) || 3) * 60000;
  const agora = Date.now();

  const lojas = await prisma.loja.findMany({
    include: { status: true, grupo: true },
    orderBy: { codigo: 'asc' },
  });

  if (lojas.length === 0) {
    console.log('(nenhuma loja cadastrada)');
  }

  for (const l of lojas) {
    const st = l.status;
    const ultima = st && st.ultimaConexao ? new Date(st.ultimaConexao).getTime() : null;
    const online = ultima ? (agora - ultima <= offlineApos) : false;
    let situacao = 'offline';
    if (online && st && st.tocando) situacao = 'tocando';
    else if (online) situacao = 'parado';

    console.log(
      `${l.codigo} | ${l.nome} | situacao=${situacao} | tocando=${st ? st.tocando : false}` +
      ` | faixa=${st && st.faixaAtual ? st.faixaAtual : '-'}` +
      ` | ultimaConexao=${st && st.ultimaConexao ? st.ultimaConexao : '-'}` +
      ` | ip=${st && st.ip ? st.ip : '-'}`
    );
  }

  await prisma.$disconnect();
  process.exit(0);
})().catch(async (e) => {
  console.error('ERRO:', e.message);
  try { await prisma.$disconnect(); } catch (_) {}
  process.exit(1);
});
