import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api, type AuthResponse } from "../../lib/api";

export function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const info = (location.state as { message?: string } | null)?.message;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api.post<AuthResponse>("/auth/signin", {
        email,
        password,
      });
      if (res.accessToken) localStorage.setItem("accessToken", res.accessToken);
      if (res.user)
        localStorage.setItem("currentUser", JSON.stringify(res.user));
      navigate("/", { replace: true });
    } catch (err) {
      setError((err as Error).message || "Falha no login.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <p className="shell-pill">Acesso</p>
        <h2>Entrar</h2>
        <p className="auth-subtitle">Acesse sua conta para continuar.</p>
        {info && (
          <p className="form-success" role="status">
            {info}
          </p>
        )}
        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="email">E-mail</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="password">Senha</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="btn-primary auth-submit"
          >
            {loading ? "Entrando..." : "Entrar"}
          </button>
        </form>
        <p className="auth-links">
          <Link to="/forgot-password">Esqueci minha senha</Link>
        </p>
        <p className="auth-links">
          Não tem conta? <Link to="/signup">Criar conta</Link>
        </p>
      </div>
    </div>
  );
}
