import { Component, type ErrorInfo, type ReactNode } from "react";
import { Alert, Button } from "./ui";

type Props = { children: ReactNode };
type State = { error: Error | null };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <main className="mx-auto my-9 max-w-[1160px] px-6">
          <Alert>Не удалось отобразить страницу.</Alert>
          <Button tone="light" onClick={() => this.setState({ error: null })}>
            Повторить
          </Button>
        </main>
      );
    }
    return this.props.children;
  }
}
