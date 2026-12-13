import React from 'react';
import ErrorPage from '../pages/ErrorPage';

/**
 * Catches unexpected React component errors so the app never crashes to a blank screen.
 */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected application error.',
    };
  }

  componentDidCatch(error) {
    // Log only the non-sensitive error message
    console.error('UI ErrorBoundary caught:', error?.message);
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      return <ErrorPage message={this.state.errorMessage} onReset={this.handleReset} />;
    }
    return this.props.children;
  }
}
