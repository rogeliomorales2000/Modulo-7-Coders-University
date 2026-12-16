import logo from './assets/logo.jpeg'
import './App.css'

const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3002'

function App() {
  return (
    <div className="app">
      <header className="app-header">
        <div className="brand">
          <img src={logo} className="brand-logo" alt="Logo FitNutri AI" />
          <div>
            <p className="brand-name">FitNutri AI</p>
            <p className="brand-tag">Nutrição + treino com acompanhamento inteligente</p>
          </div>
        </div>
        <span className="env-badge">Base setup</span>
      </header>

      <main className="app-main">
        <section className="hero-card" aria-labelledby="hero-title">
          <p className="hero-kicker">Hello World • Monorepo ativo</p>
          <h1 id="hero-title" className="hero-title">
            Plataforma pronta para evoluir
          </h1>
          <p className="hero-subtitle">
            Estrutura inicial com frontend (React + Vite + Tailwind) e backend (Bun/Nest-ready)
            configurados no mesmo monorepo.
          </p>
        </section>

        <section className="shell-grid" aria-label="Áreas da aplicação">
          <article className="shell-card">
            <div className="shell-card-header">
              <span className="shell-pill">Público</span>
            </div>
            <h2>Public App Shell</h2>
            <p>
              Área pública para apresentação do produto, onboarding e acesso inicial.
            </p>
            <ul>
              <li>Landing / descoberta</li>
              <li>Entrada para login e cadastro</li>
              <li>Base para rotas públicas</li>
            </ul>
          </article>

          <article className="shell-card">
            <div className="shell-card-header">
              <span className="shell-pill shell-pill-muted">Autenticado</span>
            </div>
            <h2>Auth App Shell</h2>
            <p>
              Área autenticada para evolução dos domínios (anamnese, planos, execução e progresso).
            </p>
            <ul>
              <li>Shell protegido (placeholder)</li>
              <li>Navegação interna futura</li>
              <li>Integração com API: <code>{API_BASE_URL}</code></li>
            </ul>
          </article>
        </section>

        <section className="status-card" aria-label="Status da base">
          <div>
            <h3>Status da base</h3>
            <p>API hello world disponível e UI renderizando com a identidade FitNutri.</p>
          </div>
          <div className="status-meta">
            <span>Web: <strong>ok</strong></span>
            <span>API: <strong>{API_BASE_URL}</strong></span>
          </div>
        </section>
      </main>

      <footer className="app-footer">
        <p>FitNutri AI • Setup base do projeto</p>
      </footer>
    </div>
  )
}

export default App
