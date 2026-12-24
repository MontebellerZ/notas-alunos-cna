import { useState } from "react";
import styles from "./styles.module.scss";
import UsuarioService from "../../../services/usuario.service";
import { toast } from "react-toastify";
import { useNavigate } from "react-router";
import Button from "../../Shared/Button";
import CredenciaisStorage from "../../../stores/store/credenciais.store";
import TokenStorage from "../../../stores/store/token.store";
import UsuarioStorage from "../../../stores/store/usuario.store";
import { FiEye, FiEyeOff } from "react-icons/fi";

function Login() {
  const navigate = useNavigate();

  const credenciaisSalvas = CredenciaisStorage.get();
  const emailSalvo = typeof credenciaisSalvas?.email === "string" ? credenciaisSalvas.email : "";
  if (emailSalvo) {
    CredenciaisStorage.save({ email: emailSalvo });
  } else if (credenciaisSalvas) {
    CredenciaisStorage.delete();
  }

  const [email, setEmail] = useState(emailSalvo);
  const [senha, setSenha] = useState("");
  const [manter, setManter] = useState(!!emailSalvo);
  const [isLoading, setIsLoading] = useState(false);
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [senhaManual, setSenhaManual] = useState(true);

  const SENHA_PLACEHOLDER = "______";

  const submitLogin = async (event?: React.SubmitEvent<HTMLFormElement>) => {
    event?.preventDefault();

    if (!email || !senha) {
      toast.warn("Email e senha obrigatórios");
      return;
    }

    setIsLoading(true);

    UsuarioService.Login(email.trim(), senha)
      .then(({ token, usuario }) => {
        toast.success(`Login realizado com sucesso!`);
        TokenStorage.save(token);
        UsuarioStorage.save(usuario);
        if (manter) CredenciaisStorage.save({ email });
        else CredenciaisStorage.delete();
        navigate("/main");
      })
      .catch((err) => toast.error(err.toString()))
      .finally(() => setIsLoading(false));
  };

  return (
    <div className={styles.login}>
      <div className={styles.card}>
        <h1 className={styles.title}>Acessar sistema</h1>

        <p className={styles.subtitle}>Faça login para continuar</p>

        <form className={styles.form} onSubmit={submitLogin}>
          <label htmlFor="email" className={styles.label}>
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="professor@cna.com.br"
            className={styles.input}
            disabled={isLoading}
          />

          <label htmlFor="senha" className={styles.label}>
            Senha
          </label>
          <div className={styles.inputWrapper}>
            <input
              id="senha"
              type={mostrarSenha ? "text" : "password"}
              autoComplete="current-password"
              value={senhaManual ? senha : SENHA_PLACEHOLDER}
              onKeyDown={(event) => {
                if (!senhaManual) {
                  event.preventDefault();
                  setSenha("");
                  setSenhaManual(true);
                }
              }}
              onChange={(event) => setSenha(event.target.value)}
              placeholder="Digite sua senha"
              className={styles.input}
              disabled={isLoading}
            />
            {senhaManual && (
              <button
                type="button"
                className={styles.eyeButton}
                onClick={() => setMostrarSenha((v) => !v)}
                tabIndex={-1}
                aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
              >
                {mostrarSenha ? <FiEyeOff size={18} /> : <FiEye size={18} />}
              </button>
            )}
          </div>

          <label htmlFor="manterConectado" className={styles.labelCheckbox}>
            <input
              id="manterConectado"
              type="checkbox"
              checked={manter}
              onChange={(event) => setManter(event.target.checked)}
              disabled={isLoading}
            />
            Manter conectado?
          </label>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            disabled={isLoading}
          >
            {isLoading ? "Entrando..." : "Entrar"}
          </Button>
        </form>
      </div>
    </div>
  );
}

export default Login;
