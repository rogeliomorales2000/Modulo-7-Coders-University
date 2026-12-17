import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api, type AuthResponse } from "../../lib/api";

export function ConfirmEmail() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const [status, setStatus] = useState<"loading" | "ok" | "error">(
    token ? "loading" : "error",
  );
  const [message, setMessage] = useState(
    token ? "Confirmando seu e-mail..." : "Token de confirmação ausente.",
  );
  const navigate = useNavigate();

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await api.get<AuthResponse>(
          `/auth/confirm?token=${encodeURIComponent(token)}`,
        );
        if (cancelled) return;
        if (res.accessToken)
          localStorage.setItem("accessToken", res.accessToken);
        if (res.user)
          localStorage.setItem("currentUser", JSON.stringify(res.user));
        setStatus("ok");
        setMessage("E-mail confirmado! Entrando na sua conta...");
        setTimeout(() => window.location.assign("/"), 900);
      } catch (err) {
        if (cancelled) return;
        setStatus("error");
        setMessage((err as Error).message || "Falha ao confirmar e-mail.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token, navigate]);

  return (
    <div className="auth-page">
      <div className="auth-card">
        <p className="shell-pill">Confirmação</p>
        <h2>
          {status === "ok"
            ? "Conta ativada"
            : status === "error"
              ? "Não foi possível confirmar"
              : "Confirmando e-mail"}
        </h2>
        <p
          className={status === "error" ? "form-error" : "form-success"}
          role="status"
        >
          {message}
        </p>
        {status === "error" && (
          <p className="auth-links">
            <Link to="/signin">Ir para entrar</Link> ·{" "}
            <Link to="/signup">Criar conta</Link>
          </p>
        )}
      </div>
    </div>
  );
}
