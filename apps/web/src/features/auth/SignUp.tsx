import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, type AuthResponse } from "../../lib/api";

export function SignUp() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await api.post<AuthResponse>("/auth/signup", {
        name,
        email,
        password,
      });
      setSuccess(
        res.message || "Conta criada. Verifique seu e-mail para confirmar.",
      );
      setTimeout(() => navigate("/signin"), 1200);
    } catch (err) {
      setError((err as Error).message || "Erro ao criar conta.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <p className="shell-pill">Público</p>
        <h2>Criar conta</h2>
        <p className="auth-subtitle">Comece seu onboarding no FitNutri AI.</p>
        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="name">Nome</label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Seu nome"
            />
          </div>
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
              minLength={8}
            />
            <small>Mínimo de 8 caracteres.</small>
          </div>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {success && (
            <p className="form-success" role="status">
              {success}
            </p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="btn-primary auth-submit"
          >
            {loading ? "Criando conta..." : "Criar conta"}
          </button>
        </form>
        <p className="auth-links">
          Já tem conta? <Link to="/signin">Entrar</Link>
        </p>
      </div>
    </div>
  );
}
