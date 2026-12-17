import { useState } from "react";
import { Link } from "react-router-dom";
import { api, type AuthResponse } from "../../lib/api";

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await api.post<AuthResponse>("/auth/forgot-password", {
        email,
      });
      setSuccess(
        res.message || "Se o e-mail estiver cadastrado, um link foi enviado.",
      );
    } catch (err) {
      setError((err as Error).message || "Erro ao solicitar recuperação.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <p className="shell-pill">Acesso</p>
        <h2>Recuperar senha</h2>
        <p className="auth-subtitle">
          Informe seu e-mail para receber o link de redefinição.
        </p>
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
            {loading ? "Enviando..." : "Enviar link"}
          </button>
        </form>
        <p className="auth-links">
          <Link to="/signin">Voltar para entrar</Link>
        </p>
      </div>
    </div>
  );
}
