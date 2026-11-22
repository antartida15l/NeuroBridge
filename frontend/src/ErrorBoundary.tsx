import { Component, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  /** Al cambiar esta clave (por ejemplo, de pestaña) el error se descarta y se vuelve a intentar. */
  clave?: string;
}

/** Si una pantalla falla al dibujarse, se muestra un aviso en lugar de dejar la página en blanco. */
export default class ErrorBoundary extends Component<Props, { error: Error | null; clave?: string }> {
  state: { error: Error | null; clave?: string } = { error: null, clave: this.props.clave };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  static getDerivedStateFromProps(props: Props, estado: { error: Error | null; clave?: string }) {
    return props.clave !== estado.clave ? { error: null, clave: props.clave } : null;
  }

  componentDidCatch(error: Error) {
    console.error("Pantalla con error:", error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="tarjeta" role="alert" data-testid="pantalla-con-error">
        <h2 style={{ marginTop: 0 }}>Algo salió mal en esta pantalla</h2>
        <p>No se perdió nada de lo guardado. Puedes volver a intentarlo o cambiar de pestaña.</p>
        <button className="boton" onClick={() => this.setState({ error: null })}>Volver a intentar</button>
      </div>
    );
  }
}