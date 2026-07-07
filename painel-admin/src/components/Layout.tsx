import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { limparToken } from '../api';
import Bigode from './Bigode';

export default function Layout() {
  const navigate = useNavigate();

  function sair() {
    limparToken();
    navigate('/login', { replace: true });
  }

  const linkClass = ({ isActive }: { isActive: boolean }) => (isActive ? 'ativo' : '');

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="sidebar__brand">
          <span className="sidebar__logo"><Bigode /></span>
          <div>
            <h2>Resolve Rádio</h2>
            <span>Painel administrativo</span>
          </div>
        </div>
        <nav>
          <NavLink to="/" end className={linkClass}>Monitoramento</NavLink>
          <NavLink to="/musicas" className={linkClass}>Músicas</NavLink>
          <NavLink to="/propagandas" className={linkClass}>Propagandas</NavLink>
          <NavLink to="/lojas" className={linkClass}>Lojas</NavLink>
          <NavLink to="/config" className={linkClass}>Configurações</NavLink>
        </nav>
        <button className="sair" onClick={sair}>Sair</button>
      </aside>
      <main className="conteudo">
        <Outlet />
      </main>
    </div>
  );
}
