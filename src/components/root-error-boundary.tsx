import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "@/components/ui/button.tsx";
import {
  ErrorState,
  ErrorStateContent,
  ErrorStateDescription,
  ErrorStateHeader,
  ErrorStateMedia,
  ErrorStateTitle,
} from "@/components/ui/error-state.tsx";

type Props = { children: ReactNode };
type State = { error: Error | null };

export default class RootErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("App error", error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-6">
        <ErrorState className="max-w-lg">
          <ErrorStateHeader>
            <ErrorStateMedia variant="icon" />
            <ErrorStateTitle>Something went wrong</ErrorStateTitle>
            <ErrorStateDescription>
              Please try again. If it keeps happening, contact your admin.
            </ErrorStateDescription>
          </ErrorStateHeader>
          <ErrorStateContent>
            <Button onClick={() => this.setState({ error: null })}>Retry</Button>
          </ErrorStateContent>
        </ErrorState>
      </div>
    );
  }
}
