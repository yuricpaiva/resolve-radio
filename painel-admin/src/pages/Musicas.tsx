import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import Bigode from '../components/Bigode';

type Grupo = { id: number; nome: string };
type Musica = {
  id: number;
  titulo: string;
  artista: string | null;
  arquivo: string;
  ativa: boolean;
  grupo: Grupo | null;
};

function urlAudio(arquivo: string) {
  if (/^https?:\/\//i.test(arquivo)) return arquivo;
  return `/audios/musicas/${arquivo}`;
}

export default function Musicas() {
  const [itens, setItens] = useState<Musica[]>([]);
  const [grupos, setGrupos] = useState<Grupo[]>([]);
  const [titulo, setTitulo] = useState('');
  const [artista, setArtista] = useState('');
  const [grupoId, setGrupoId] = useState('');
  const [arquivos, setArquivos] = useState<File[]>([]);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [busca, setBusca] = useState('');
  const [tocandoId, setTocandoId] = useState<number | null>(null);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [editTitulo, setEditTitulo] = useState('');
  const [editArtista, setEditArtista] = useState('');
  const audioRef = useRef<HTMLAudioElement | null>(null);

  async function carregar() {
    try {
      const [m, g] = await Promise.all([api<Musica[]>('/admin/musicas'), api<Grupo[]>('/admin/grupos')]);
      setItens(m);
      setGrupos(g);
    } catch (e: any) {
      setErro(e.message);
    }
  }

  useEffect(() => { carregar(); }, []);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro('');
    if (arquivos.length === 0) { setErro('Selecione um ou mais arquivos de áudio.'); return; }
    setSalvando(true);
    try {
      for (const arq of arquivos) {
        const nomeBase = arq.name.replace(/\.[^.]+$/, '');
        const fd = new FormData();
        fd.append('titulo', arquivos.length === 1 && titulo ? titulo : nomeBase);
        if (arquivos.length === 1 && artista) fd.append('artista', artista);
        if (grupoId) fd.append('grupoId', grupoId);
        fd.append('audio', arq);
        await api('/admin/musicas', { method: 'POST', body: fd, isFormData: true });
      }
      setTitulo(''); setArtista(''); setGrupoId(''); setArquivos([]);
      const inp = document.getElementById('arq-musica') as HTMLInputElement;
      if (inp) inp.value = '';
      setMostrarForm(false);
      carregar();
    } catch (e: any) {
      setErro(e.message);
    } finally {
      setSalvando(false);
    }
  }

  async function excluir(id: number) {
    if (!confirm('Excluir esta música?')) return;
    if (tocandoId === id) pararPreview();
    await api(`/admin/musicas/${id}`, { method: 'DELETE' });
    carregar();
  }

  async function alternarAtiva(m: Musica) {
    await api(`/admin/musicas/${m.id}`, { method: 'PUT', body: { ativa: !m.ativa } });
    carregar();
  }

  function iniciarEdicao(m: Musica) {
    setEditId(m.id);
    setEditTitulo(m.titulo);
    setEditArtista(m.artista || '');
  }

  function cancelarEdicao() {
    setEditId(null);
    setEditTitulo('');
    setEditArtista('');
  }

  async function salvarEdicao(m: Musica) {
    const titulo = editTitulo.trim();
    if (!titulo) { setErro('O nome não pode ficar vazio.'); return; }
    await api(`/admin/musicas/${m.id}`, {
      method: 'PUT',
      body: { titulo, artista: editArtista.trim() },
    });
    cancelarEdicao();
    carregar();
  }

  function pararPreview() {
    if (audioRef.current) { audioRef.current.pause(); }
    setTocandoId(null);
  }

  function togglePreview(m: Musica) {
    const a = audioRef.current;
    if (!a) return;
    if (tocandoId === m.id) { pararPreview(); return; }
    a.src = urlAudio(m.arquivo);
    a.play().then(() => setTocandoId(m.id)).catch(() => setErro('Não foi possível pré-ouvir este arquivo.'));
  }

  const filtradas = itens.filter((m) => {
    const q = busca.trim().toLowerCase();
    if (!q) return true;
    return m.titulo.toLowerCase().includes(q) || (m.artista || '').toLowerCase().includes(q);
  });
  const ativas = itens.filter((m) => m.ativa).length;

  return (
    <div>
      <audio ref={audioRef} onEnded={() => setTocandoId(null)} hidden />

      <div className="page-head">
        <div>
          <h1>Biblioteca de músicas</h1>
          <p className="page-sub">{itens.length} faixa(s) · {ativas} ativa(s)</p>
        </div>
        <button className="btn" onClick={() => setMostrarForm((v) => !v)}>
          {mostrarForm ? 'Fechar' : '+ Adicionar músicas'}
        </button>
      </div>

      {erro && <div className="erro">{erro}</div>}

      {mostrarForm && (
        <div className="card">
          <h3 style={{ marginBottom: 16 }}>Novas músicas</h3>
          <form onSubmit={enviar}>
            <label>Arquivos de áudio (pode selecionar vários)</label>
            <input
              id="arq-musica"
              type="file"
              accept="audio/*,.mpeg,.mp3"
              multiple
              onChange={(e) => setArquivos(Array.from(e.target.files || []))}
            />
            {arquivos.length > 1 && (
              <p className="page-sub" style={{ marginTop: -8, marginBottom: 14 }}>
                {arquivos.length} arquivos selecionados — o título de cada faixa será o nome do arquivo.
              </p>
            )}
            {arquivos.length <= 1 && (
              <>
                <label>Título (opcional — usa o nome do arquivo se vazio)</label>
                <input value={titulo} onChange={(e) => setTitulo(e.target.value)} />
                <label>Artista (opcional)</label>
                <input value={artista} onChange={(e) => setArtista(e.target.value)} />
              </>
            )}
            <label>Grupo (opcional — vazio = todas as lojas)</label>
            <select value={grupoId} onChange={(e) => setGrupoId(e.target.value)}>
              <option value="">Todas as lojas</option>
              {grupos.map((g) => <option key={g.id} value={g.id}>{g.nome}</option>)}
            </select>
            <button className="btn" disabled={salvando}>
              {salvando ? 'Enviando…' : arquivos.length > 1 ? `Enviar ${arquivos.length} músicas` : 'Adicionar música'}
            </button>
          </form>
        </div>
      )}

      <div className="card musiclist">
        <div className="musiclist__toolbar">
          <input
            className="musiclist__search"
            placeholder="🔎 Buscar por título ou artista…"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>

        <div className="tracklist">
          <div className="tracklist__head">
            <span className="col-idx">#</span>
            <span>Título</span>
            <span className="col-grupo">Grupo</span>
            <span className="col-status">Status</span>
            <span className="col-acoes"></span>
          </div>

          {filtradas.map((m, i) => (
            <div key={m.id} className={`track ${tocandoId === m.id ? 'track--playing' : ''}`}>
              <div className="track__idx">
                <span className="track__num">{i + 1}</span>
                <button className="track__play" onClick={() => togglePreview(m)} title="Pré-ouvir">
                  {tocandoId === m.id ? '❚❚' : '▶'}
                </button>
              </div>
              <div className="track__main">
                <div className="track__cover">
                  {tocandoId === m.id ? (
                    <span className="track__bars"><i /><i /><i /></span>
                  ) : (
                    <Bigode cor="#F6F1E6" />
                  )}
                </div>
                <div className="track__info">
                  {editId === m.id ? (
                    <div className="track__edit">
                      <input
                        className="track__edit-input"
                        value={editTitulo}
                        onChange={(e) => setEditTitulo(e.target.value)}
                        placeholder="Nome da música"
                        autoFocus
                        onKeyDown={(e) => { if (e.key === 'Enter') salvarEdicao(m); if (e.key === 'Escape') cancelarEdicao(); }}
                      />
                      <input
                        className="track__edit-input"
                        value={editArtista}
                        onChange={(e) => setEditArtista(e.target.value)}
                        placeholder="Artista (opcional)"
                        onKeyDown={(e) => { if (e.key === 'Enter') salvarEdicao(m); if (e.key === 'Escape') cancelarEdicao(); }}
                      />
                    </div>
                  ) : (
                    <>
                      <span className="track__title">{m.titulo}</span>
                      <span className="track__artist">{m.artista || 'Resolve Rádio'}</span>
                    </>
                  )}
                </div>
              </div>
              <span className="col-grupo track__grupo">{m.grupo?.nome || 'Todas'}</span>
              <span className="col-status">
                <span className={`tag ${m.ativa ? 'verde' : 'vermelho'}`}>{m.ativa ? 'Ativa' : 'Inativa'}</span>
              </span>
              <div className="col-acoes track__acoes">
                {editId === m.id ? (
                  <>
                    <button className="btn btn-sm" onClick={() => salvarEdicao(m)}>Salvar</button>
                    <button className="btn btn-ghost btn-sm" onClick={cancelarEdicao}>Cancelar</button>
                  </>
                ) : (
                  <>
                    <button className="btn btn-ghost btn-sm" onClick={() => iniciarEdicao(m)}>Editar</button>
                    <button className="btn btn-sec btn-sm" onClick={() => alternarAtiva(m)}>{m.ativa ? 'Desativar' : 'Ativar'}</button>
                    <button className="btn btn-ghost btn-sm" onClick={() => excluir(m.id)}>Excluir</button>
                  </>
                )}
              </div>
            </div>
          ))}

          {filtradas.length === 0 && (
            <div className="track-vazio">
              {itens.length === 0 ? 'Nenhuma música cadastrada ainda.' : 'Nenhuma faixa encontrada para a busca.'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
