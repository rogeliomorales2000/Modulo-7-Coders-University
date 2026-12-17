import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api, type AuthResponse } from "../../lib/api";

export function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api.post<AuthResponse>("/auth/reset-password", {
        token,
        password,
      });
      navigate("/signin", {
        replace: true,
        state: { message: res.message || "Senha redefinida. Faça login." },
      });
    } catch (err) {
      setError((err as Error).message || "Erro ao redefinir senha.");
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <p className="shell-pill">Acesso</p>
          <h2>Link inválido</h2>
          <p className="form-error">Token de redefinição ausente.</p>
          <p className="auth-links">
            <Link to="/forgot-password">Solicitar novo link</Link>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <p className="shell-pill">Acesso</p>
        <h2>Definir nova senha</h2>
        <p className="auth-subtitle">Crie uma nova senha para sua conta.</p>
        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="password">Nova senha</label>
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
          <button
            type="submit"
            disabled={loading}
            className="btn-primary auth-submit"
          >
            {loading ? "Salvando..." : "Redefinir senha"}
          </button>
        </form>
        <p className="auth-links">
          <Link to="/signin">Voltar para entrar</Link>
        </p>
      </div>
    </div>
  );
}
