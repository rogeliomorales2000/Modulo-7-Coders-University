import { useEffect, useState } from "react";
import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
import logo from "./assets/logo.jpeg";
import "./App.css";
import { SignIn } from "./features/auth/SignIn";
import { SignUp } from "./features/auth/SignUp";
import { ForgotPassword } from "./features/auth/ForgotPassword";
import { ConfirmEmail } from "./features/auth/ConfirmEmail";
import { ResetPassword } from "./features/auth/ResetPassword";
import { api } from "./lib/api";

const API_BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3002";

type SessionState = {
  loading: boolean;
  user: { id: string; email: string; name?: string } | null;
};

function useSession(): SessionState & { signOut: () => void } {
  const [state, setState] = useState<SessionState>(() => {
    const token = localStorage.getItem("accessToken");
    return { loading: !!token, user: null };
  });
  useEffect(() => {
    const token = localStorage.getItem("accessToken");
    if (!token) return;
    let cancelled = false;
    api
      .get<{ user: { id: string; email: string; name?: string } }>("/auth/me")
      .then((res) => {
        if (!cancelled) setState({ loading: false, user: res.user });
      })
      .catch(() => {
        localStorage.removeItem("accessToken");
        localStorage.removeItem("currentUser");
        if (!cancelled) setState({ loading: false, user: null });
      });
    return () => {
      cancelled = true;
    };
  }, []);
  const signOut = () => {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("currentUser");
    window.location.assign("/signin");
  };
  return { ...state, signOut };
}

function Shell({
  children,
  user,
  onSignOut,
}: {
  children: React.ReactNode;
  user: { email: string; name?: string } | null;
  onSignOut: () => void;
}) {
  return (
    <div className="app">
      <header className="app-header">
        <Link
          className="brand"
          to="/"
          style={{ textDecoration: "none", color: "inherit" }}
        >
          <img src={logo} className="brand-logo" alt="Logo FitNutri AI" />
          <div>
            <p className="brand-name">FitNutri AI</p>
            <p className="brand-tag">
              Nutrição + treino com acompanhamento inteligente
            </p>
          </div>
        </Link>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          {user ? (
            <>
              <span className="env-badge">{user.name || user.email}</span>
              <button className="btn-secondary" onClick={onSignOut}>
                Sair
              </button>
            </>
          ) : (
            <>
              <Link className="btn-secondary" to="/signin">
                Entrar
              </Link>
              <Link className="btn-primary" to="/signup">
                Criar conta
              </Link>
            </>
          )}
        </div>
      </header>
      <main className="app-main">{children}</main>
      <footer className="app-footer">
        <p>FitNutri AI • Setup base do projeto</p>
      </footer>
    </div>
  );
}

function Home({ user }: { user: { email: string; name?: string } | null }) {
  return (
    <>
      <section className="hero-card" aria-labelledby="hero-title">
        <p className="hero-kicker">Hello World • Monorepo ativo</p>
        <h1 id="hero-title" className="hero-title">
          {user
            ? `Bem-vindo, ${user.name || user.email}`
            : "Plataforma pronta para evoluir"}
        </h1>
        <p className="hero-subtitle">
          {user
            ? "Sua conta está ativa. Este é o app shell autenticado (base)."
            : "Estrutura inicial com frontend (React + Vite + Tailwind) e backend (Bun/NestJS) configurados no mesmo monorepo."}
        </p>
      </section>

      <section className="shell-grid" aria-label="Áreas da aplicação">
        <article className="shell-card">
          <div className="shell-card-header">
            <span className="shell-pill">Público</span>
          </div>
          <h2>Public App Shell</h2>
          <p>
            Área pública para apresentação do produto, onboarding e acesso
            inicial.
          </p>
          <ul>
            <li>Landing / descoberta</li>
            <li>
              <Link to="/signup">Criar conta</Link> ·{" "}
              <Link to="/signin">Entrar</Link>
            </li>
            <li>
              <Link to="/forgot-password">Recuperar senha</Link>
            </li>
          </ul>
        </article>

        <article className="shell-card">
          <div className="shell-card-header">
            <span className="shell-pill shell-pill-muted">Autenticado</span>
          </div>
          <h2>Auth App Shell</h2>
          <p>
            Área autenticada para evolução dos domínios (anamnese, planos,
            execução e progresso).
          </p>
          <ul>
            <li>{user ? "Sessão ativa" : "Faça login para acessar"}</li>
            <li>Navegação interna futura</li>
            <li>
              Integração com API: <code>{API_BASE_URL}</code>
            </li>
          </ul>
        </article>
      </section>

      <section className="status-card" aria-label="Status da base">
        <div>
          <h3>Status da base</h3>
          <p>
            API hello world + auth (sign-up/sign-in/forgot/confirm) e UI com
            identidade FitNutri.
          </p>
        </div>
        <div className="status-meta">
          <span>
            Web: <strong>ok</strong>
          </span>
          <span>
            API: <strong>{API_BASE_URL}</strong>
          </span>
        </div>
      </section>
    </>
  );
}

function App() {
  const { user, loading, signOut } = useSession();
  if (loading) {
    return (
      <div className="app">
        <main className="app-main">
          <p>Carregando...</p>
        </main>
      </div>
    );
  }
  return (
    <BrowserRouter>
      <Shell user={user} onSignOut={signOut}>
        <Routes>
          <Route path="/" element={<Home user={user} />} />
          <Route
            path="/signup"
            element={user ? <Navigate to="/" replace /> : <SignUp />}
          />
          <Route
            path="/signin"
            element={user ? <Navigate to="/" replace /> : <SignIn />}
          />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/confirm-email" element={<ConfirmEmail />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Shell>
    </BrowserRouter>
  );
}

export default App;
