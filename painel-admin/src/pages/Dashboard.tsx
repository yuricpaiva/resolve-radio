import { useEffect, useRef, useState } from 'react';
import { api } from '../api';

type LojaStatus = {
  id: number;
  codigo: string;
  nome: string;
  grupo: string | null;
  situacao: 'tocando' | 'parado' | 'offline';
  faixaAtual: string | null;
  volume: number | null;
  ultimaConexao: string | null;
  cmdVolumePendente: number | null;
  cmdPropPendente: boolean;
};

type Monitoramento = {
  resumo: { total: number; tocando: number; parado: number; offline: number };
  lojas: LojaStatus[];
};

type Propaganda = { id: number; titulo: string; ativa: boolean };

const TAG: Record<string, string> = { tocando: 'verde', parado: 'amarelo', offline: 'vermelho' };
const ROTULO: Record<string, string> = { tocando: 'Tocando', parado: 'Parado', offline: 'Offline' };

export default function Dashboard() {
  const [dados, setDados] = useState<Monitoramento | null>(null);
  const [erro, setErro] = useState('');
  const [msg, setMsg] = useState('');
  // Volume "de trabalho" do slider por loja (não é sobrescrito pelo refresh).
  const [volLocal, setVolLocal] = useState<Record<number, number>>({});
  const editando = useRef<Set<number>>(new Set());
  const [propagandas, setPropagandas] = useState<Propaganda[]>([]);
  const [lojaAlvo, setLojaAlvo] = useState<LojaStatus | null>(null);

  async function carregar() {
    try {
      const d = await api<Monitoramento>('/admin/monitoramento');
      setDados(d);
      // Sincroniza o slider com o volume reportado, exceto o que está sendo mexido.
      setVolLocal((prev) => {
        const novo = { ...prev };
        for (const l of d.lojas) {
          if (!editando.current.has(l.id) && l.volume !== null && novo[l.id] === undefined) {
            novo[l.id] = l.volume;
          }
        }
        return novo;
      });
    } catch (e: any) {
      setErro(e.message);
    }
  }

  async function carregarPropagandas() {
    try {
      setPropagandas(await api<Propaganda[]>('/admin/propagandas'));
    } catch (e) { /* silencioso */ }
  }

  useEffect(() => {
    carregar();
    carregarPropagandas();
    const t = setInterval(carregar, 5000);
    return () => clearInterval(t);
  }, []);

  function aviso(texto: string) {
    setMsg(texto);
    window.setTimeout(() => setMsg(''), 2500);
  }

  async function enviarVolume(l: LojaStatus, v: number) {
    try {
      await api(`/admin/lojas/${l.id}/volume`, { method: 'POST', body: { volume: v } });
      aviso(`Volume ${v}% enviado para ${l.codigo} (aplica em ~10s)`);
    } catch (e: any) {
      aviso('Falha ao enviar volume');
    } finally {
      editando.current.delete(l.id);
    }
  }

  async function enviarPropaganda(l: LojaStatus, propagandaId: number, titulo: string) {
    try {
      await api(`/admin/lojas/${l.id}/propaganda`, { method: 'POST', body: { propagandaId } });
      aviso(`"${titulo}" será tocada em ${l.codigo} (entra em ~10s)`);
      setLojaAlvo(null);
      carregar();
    } catch (e: any) {
      aviso('Falha ao solicitar propaganda');
    }
  }

  function quando(iso: string | null) {
    if (!iso) return '—';
    const d = new Date(iso);
    const diff = Math.round((Date.now() - d.getTime()) / 1000);
    if (diff < 60) return 'agora mesmo';
    if (diff < 3600) return `há ${Math.floor(diff / 60)} min`;
    return d.toLocaleString('pt-BR');
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Monitoramento das lojas</h1>
          <p className="page-sub">Status em tempo real — atualiza automaticamente a cada 5s</p>
        </div>
        <span className="pulse-live"><i /> Ao vivo</span>
      </div>

      {erro && <div className="erro">{erro}</div>}
      {msg && <div className="toast-ok">{msg}</div>}

      {dados && (
        <>
          <div className="grid-cards">
            <div className="metric"><div className="n">{dados.resumo.total}</div><div className="l">Total de lojas</div></div>
            <div className="metric metric--verde"><div className="n">{dados.resumo.tocando}</div><div className="l">Tocando</div></div>
            <div className="metric metric--amarelo"><div className="n">{dados.resumo.parado}</div><div className="l">Online parado</div></div>
            <div className="metric metric--vermelho"><div className="n">{dados.resumo.offline}</div><div className="l">Offline</div></div>
          </div>

          <div className="lojas-grid">
            {dados.lojas.map((l) => {
              const vol = volLocal[l.id] ?? l.volume ?? 80;
              return (
                <div key={l.id} className={`loja-card loja-card--${l.situacao}`}>
                  <div className="loja-card__top">
                    <div className="loja-card__id">
                      <span className={`dot dot--${TAG[l.situacao]}`} />
                      <div>
                        <strong>{l.codigo}</strong>
                        <span className="loja-card__nome">{l.nome}</span>
                      </div>
                    </div>
                    <span className={`tag ${TAG[l.situacao]}`}>{ROTULO[l.situacao]}</span>
                  </div>

                  <div className="loja-card__faixa">
                    <span className="loja-card__label">Tocando agora</span>
                    <span className="loja-card__track" title={l.faixaAtual || ''}>
                      {l.faixaAtual || '—'}
                    </span>
                  </div>

                  <div className="loja-card__vol">
                    <div className="loja-card__vol-head">
                      <span className="loja-card__label">Volume</span>
                      <span className="loja-card__volnum">{vol}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={vol}
                      disabled={l.situacao === 'offline'}
                      onChange={(e) => {
                        editando.current.add(l.id);
                        setVolLocal((p) => ({ ...p, [l.id]: Number(e.target.value) }));
                      }}
                      onMouseUp={(e) => enviarVolume(l, Number((e.target as HTMLInputElement).value))}
                      onTouchEnd={(e) => enviarVolume(l, Number((e.target as HTMLInputElement).value))}
                    />
                    {l.cmdVolumePendente !== null && (
                      <span className="loja-card__pend">↻ ajustando p/ {l.cmdVolumePendente}%…</span>
                    )}
                  </div>

                  <div className="loja-card__acoes">
                    <button
                      className="btn-prop"
                      disabled={l.situacao !== 'tocando' || l.cmdPropPendente}
                      title={
                        l.situacao === 'offline'
                          ? 'Loja offline'
                          : l.situacao === 'parado'
                          ? 'A loja precisa estar TOCANDO para receber a propaganda (dê play no player da loja).'
                          : ''
                      }
                      onClick={() => setLojaAlvo(l)}
                    >
                      {l.cmdPropPendente
                        ? '↻ propaganda a caminho…'
                        : l.situacao === 'parado'
                        ? '⏸ Loja pausada — dê play'
                        : l.situacao === 'offline'
                        ? '📢 Inserir propaganda'
                        : '📢 Inserir propaganda'}
                    </button>
                    <span className="loja-card__conn">{quando(l.ultimaConexao)}</span>
                  </div>
                </div>
              );
            })}
            {dados.lojas.length === 0 && (
              <div className="vazio">Nenhuma loja cadastrada ainda.</div>
            )}
          </div>
        </>
      )}

      {lojaAlvo && (
        <div className="modal-bg" onClick={() => setLojaAlvo(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal__head">
              <div>
                <h3>Inserir propaganda</h3>
                <p className="page-sub">
                  Escolha qual propaganda tocar agora em <strong>{lojaAlvo.codigo}</strong> — {lojaAlvo.nome}
                </p>
              </div>
              <button className="modal__x" onClick={() => setLojaAlvo(null)}>✕</button>
            </div>

            <div className="modal__list">
              {propagandas.filter((p) => p.ativa).length === 0 && (
                <div className="vazio">Nenhuma propaganda ativa cadastrada. Cadastre uma na aba “Propagandas”.</div>
              )}
              {propagandas.filter((p) => p.ativa).map((p) => (
                <div key={p.id} className="modal__item">
                  <div className="modal__item-info">
                    <span className="modal__item-ico">📢</span>
                    <span className="modal__item-title">{p.titulo}</span>
                  </div>
                  <button className="btn btn-sm" onClick={() => enviarPropaganda(lojaAlvo, p.id, p.titulo)}>
                    ▶ Tocar nesta loja
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
