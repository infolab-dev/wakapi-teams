import { Component, type ErrorInfo, type ReactNode } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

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
        <main className="mx-auto my-9 max-w-[1160px] space-y-3 px-6">
          <Alert variant="destructive">
            <AlertDescription>Не удалось отобразить страницу.</AlertDescription>
          </Alert>
          <Button
            variant="outline"
            onClick={() => this.setState({ error: null })}
          >
            Повторить
          </Button>
        </main>
      );
    }
    return this.props.children;
  }
}
