"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";

interface ModelErrorBoundaryProps {
  children: ReactNode;
  /** What to show in place of the model when something inside it throws while rendering. */
  fallback: ReactNode;
  onError?: (error: Error, info: ErrorInfo) => void;
}

/**
 * A safety net for the model subtree only. A failed download never gets here (it is data, see
 * `useVehicleAssets`); this catches an unexpected exception while rendering a loaded model and
 * swaps in the fallback instead of taking the page down.
 */
export class ModelErrorBoundary extends Component<ModelErrorBoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    this.props.onError?.(error, info);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
